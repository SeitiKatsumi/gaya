import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';

export function backup(database:string,storage:string,archive:string) {
  fs.mkdirSync(path.dirname(archive),{recursive:true});
  const temp=fs.mkdtempSync(path.join(path.dirname(archive),'gaya-backup-'));
  const snapshot=path.join(temp,'gaya.sqlite');
  const partial=path.join(temp,'archive.tar.gz');
  try {
    const source=new DatabaseSync(database,{readOnly:true});
    try {
      source.exec('PRAGMA busy_timeout=10000');
      source.prepare('VACUUM INTO ?').run(snapshot);
    } finally { source.close(); }
    const copy=new DatabaseSync(snapshot,{readOnly:true});
    try {
      if(copy.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok')throw new Error('A cópia do SQLite falhou na verificação de integridade.');
    } finally { copy.close(); }
    const args=['-czf',partial,'-C',temp,'gaya.sqlite'];
    if(fs.existsSync(storage)) {
      // O formato do arquivo mantém storage/ mesmo com outro nome no volume.
      fs.cpSync(storage,path.join(temp,'storage'),{recursive:true});
      args.push('storage');
    }
    execFileSync('tar',args,{stdio:'inherit'});
    fs.renameSync(partial,archive);
    console.log(`Backup criado: ${archive}`);
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
}

if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const database=path.resolve(process.env.DATABASE_URL?.replace(/^file:/,'')||'data/gaya.sqlite');
  const storage=path.resolve(process.env.STORAGE_PATH||'storage');
  const folder=path.resolve(process.env.BACKUP_PATH||'backups');
  backup(database,storage,path.join(folder,`gaya-${new Date().toISOString().replace(/[:.]/g,'-')}.tar.gz`));
}
