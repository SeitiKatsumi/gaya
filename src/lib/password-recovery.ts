import {createHash, randomBytes} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {audit, db} from './db.ts';

const lifetimeMs = 30 * 60_000;
const cooldownMs = 2 * 60_000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const eligible = "u.active=1 AND u.deleted_at IS NULL AND (u.role='SUPER_ADMIN' OR c.active=1)";

export async function requestRecovery(email: string, origin: string, send: (to: string, url: URL) => Promise<void>) {
  const user = db.prepare(`SELECT u.id,u.email,u.session_version FROM users u LEFT JOIN companies c ON c.id=u.company_id
    WHERE lower(u.email)=? AND ${eligible}`).get(email.trim().toLowerCase()) as {id:string;email:string;session_version:number}|undefined;
  if (!user || user.email.endsWith('.invalid')) return;
  const now = Date.now();
  const token = randomBytes(32).toString('base64url');
  const hash = digest(token);
  const issued = db.prepare(`INSERT INTO password_reset_tokens (user_id,token_hash,requested_at,expires_at,email,session_version)
    VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,requested_at=excluded.requested_at,
    expires_at=excluded.expires_at,email=excluded.email,session_version=excluded.session_version
    WHERE password_reset_tokens.requested_at <= ?`).run(user.id,hash,now,now+lifetimeMs,user.email,user.session_version,now-cooldownMs);
  if (!issued.changes) return;
  const url = new URL('/redefinir-senha',origin);
  url.hash = token;
  try {
    await send(user.email,url);
  } catch (error) {
    db.prepare('DELETE FROM password_reset_tokens WHERE token_hash=?').run(hash);
    throw error;
  }
}

export function resetPassword(token: string, password: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || password.length<8 || Buffer.byteLength(password)>72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return false;
  db.exec('BEGIN IMMEDIATE');
  try {
    const user = db.prepare(`SELECT u.id,u.company_id FROM password_reset_tokens r JOIN users u ON u.id=r.user_id
      LEFT JOIN companies c ON c.id=u.company_id WHERE r.token_hash=? AND r.expires_at>? AND r.email=u.email
      AND r.session_version=u.session_version AND ${eligible}`).get(digest(token),Date.now()) as {id:string;company_id:string|null}|undefined;
    if (user) {
      db.prepare('UPDATE users SET password_hash=?,session_version=session_version+1 WHERE id=?').run(bcrypt.hashSync(password,10),user.id);
      db.prepare('DELETE FROM password_reset_tokens WHERE user_id=?').run(user.id);
      audit(user.id,user.company_id,'PASSWORD_RESET','user',user.id);
    }
    db.exec('COMMIT');
    return Boolean(user);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
