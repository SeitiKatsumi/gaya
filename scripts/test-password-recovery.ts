import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {db} from '../src/lib/db.ts';
import {requestRecovery,resetPassword} from '../src/lib/password-recovery.ts';

const id='qa-'+randomUUID(),email=id+'@example.test';
const origin='https://gaya.example.test',password='NovaSenhaDeTeste123!';
const delivered: URL[]=[];
const record=async (to:string,url:URL)=>{assert.equal(to,email);delivered.push(url);};
const latestToken=()=>delivered[delivered.length-1].hash.slice(1);
const tokenRow=()=>db.prepare('SELECT * FROM password_reset_tokens WHERE user_id=?').get(id);
try {
  db.prepare("INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,'SUPER_ADMIN')").run(id,id,email,bcrypt.hashSync('Inicial123!',4));
  await requestRecovery('missing@example.test',origin,record);
  assert.equal(delivered.length,0);
  await requestRecovery(email,origin,record);
  await requestRecovery(email,origin,record);
  assert.equal(delivered.length,1);
  assert.equal(delivered[0].origin,origin);
  assert.equal(delivered[0].pathname,'/redefinir-senha');
  assert.equal(delivered[0].search,'');
  assert.equal(String(tokenRow()!.token_hash).length,64);
  assert.ok(!JSON.stringify(tokenRow()).includes(latestToken()));

  db.prepare('UPDATE users SET email=? WHERE id=?').run(id+'@changed.test',id);
  assert.equal(resetPassword(latestToken(),password),false);
  db.prepare('UPDATE users SET email=? WHERE id=?').run(email,id);
  assert.equal(resetPassword(latestToken(),'fraca'),false);
  assert.equal(resetPassword(latestToken(),password),true);
  assert.equal(resetPassword(latestToken(),password),false);
  const row=db.prepare('SELECT session_version,password_hash FROM users WHERE id=?').get(id)!;
  assert.equal(row.session_version,1);
  assert.ok(bcrypt.compareSync(password,String(row.password_hash)));
  assert.equal(tokenRow(),undefined);

  await requestRecovery(email,origin,record);
  db.prepare('UPDATE password_reset_tokens SET expires_at=0 WHERE user_id=?').run(id);
  assert.equal(resetPassword(latestToken(),password),false);
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id=?').run(id);
  await requestRecovery(email,origin,record);
  db.prepare('UPDATE users SET session_version=session_version+1 WHERE id=?').run(id);
  assert.equal(resetPassword(latestToken(),password),false);

  db.prepare('DELETE FROM password_reset_tokens WHERE user_id=?').run(id);
  await assert.rejects(requestRecovery(email,origin,async()=>{throw new Error('transporte indisponível');}));
  assert.equal(tokenRow(),undefined);
  await requestRecovery(email,origin,record);
  db.prepare('UPDATE users SET active=0 WHERE id=?').run(id);
  assert.equal(resetPassword(latestToken(),password),false);
  const count=delivered.length;
  await requestRecovery(email,origin,record);
  assert.equal(delivered.length,count);
  console.log('Recuperação de senha validada: conta elegível, limite de envio, hash, expiração, uso único, troca de senha e revogação das sessões.');
} finally {
  db.prepare('DELETE FROM audit_logs WHERE user_id=?').run(id);
  db.prepare('DELETE FROM password_reset_tokens WHERE user_id=?').run(id);
  db.prepare('DELETE FROM users WHERE id=?').run(id);
}
