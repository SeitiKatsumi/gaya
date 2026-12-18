import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const folder=fs.mkdtempSync(path.join(os.tmpdir(),'gaya-delete-report-'));
process.env.DATABASE_URL='file:'+path.join(folder,'test.sqlite');
process.env.STORAGE_PATH=folder;
const {db}=await import('../src/lib/db.ts');
const {ensureVisitTemplate,visitTemplateId}=await import('../src/lib/received-reports.ts');
const {deleteVisitReport}=await import('../src/lib/delete-visit-report.ts');
try{
  ensureVisitTemplate();
  const rt={id:'usr-inspector',role:'INSPECTOR' as const,company_id:'c1'};
  const admin={id:'usr-admin',role:'SUPER_ADMIN' as const,company_id:null};
  const add=db.prepare("INSERT INTO inspections(id,company_id,unit_id,template_id,control_code,title,status,inspector_id) VALUES(?,'c1','u1',?,?,'Teste',?,'usr-inspector')");
  for(const [id,status] of [['draft','IN_PROGRESS'],['approved','APPROVED']])add.run(id,visitTemplateId,id,status);
  const file=path.join(folder,'photo.jpg');
  fs.writeFileSync(file,'evidence');
  db.prepare("INSERT INTO evidences(id,inspection_id,user_id,kind,original_name,path,hash) VALUES('photo','draft','usr-inspector','PHOTO','photo.jpg',?,'test')").run(file);
  db.exec("INSERT INTO responses(id,inspection_id,item_id,user_id) VALUES('plan','draft','i1','usr-inspector')");
  db.prepare("INSERT INTO responses(id,inspection_id,item_id,user_id,details_json) VALUES('check','approved','i1','usr-inspector',?)").run(JSON.stringify({checks:[{id:'plan'}]}));
  assert.equal(deleteVisitReport(rt,'approved'),'unavailable');
  assert.equal(deleteVisitReport({...rt,id:'other'},'draft'),'unavailable');
  assert.equal(deleteVisitReport({...rt,company_id:'other'},'draft'),'unavailable');
  assert.equal(deleteVisitReport({...rt,role:'SUPERVISOR'},'draft'),'unavailable');
  assert.equal(deleteVisitReport(admin,'draft'),'referenced');
  assert.ok(fs.existsSync(file));
  assert.equal(deleteVisitReport(admin,'approved'),'deleted');
  assert.equal(deleteVisitReport(rt,'draft'),'deleted');
  assert.ok(!fs.existsSync(file));
  assert.equal(db.prepare("SELECT id FROM responses WHERE id='plan'").get(),undefined);
  assert.equal(db.prepare("SELECT id FROM inspections WHERE id='draft'").get(),undefined);
  assert.ok(db.prepare("SELECT id FROM inspections WHERE id='ins1'").get());
  assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_logs WHERE action='VISIT_REPORT_DELETED'").get()?.n,2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  console.log('Exclusão validada em banco temporário.');
}finally{
  db.close();
  fs.rmSync(folder,{recursive:true,force:true});
}
