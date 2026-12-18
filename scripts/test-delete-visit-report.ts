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
  for(const [id,status] of [['draft','IN_PROGRESS'],['source','APPROVED'],['approved','APPROVED']])add.run(id,visitTemplateId,id,status);
  const file=path.join(folder,'photo.jpg');
  fs.writeFileSync(file,'evidence');
  db.prepare("INSERT INTO evidences(id,inspection_id,user_id,kind,original_name,path,hash) VALUES('photo','draft','usr-inspector','PHOTO','photo.jpg',?,'test')").run(file);
  db.exec("UPDATE inspections SET planned_start='2026-12-02' WHERE id='source'");
  db.exec("UPDATE inspections SET planned_start='2026-12-16' WHERE id='approved'");
  const addResponse=db.prepare("INSERT INTO responses(id,inspection_id,item_id,user_id,details_json) VALUES(?,?,?,'usr-inspector',?)");
  const actionDetails={nonconformities:'Teste de verificação retroativa',corrective:'Repor etiquetas'};
  addResponse.run('plan','source','gaya-v1-ACTION',JSON.stringify(actionDetails));
  const checked={id:'plan',answer:'Sim',comment:'Conferido no local',effectiveness:'Eficaz',photos:['foto-do-dia-16']};
  addResponse.run('check','approved','gaya-v1-PAST',JSON.stringify({checks:[checked]}));
  addResponse.run('check-old','approved','gaya-v1-PAST',JSON.stringify({checks:[{...checked,answer:'Não'}]}));
  db.exec("UPDATE responses SET is_current=0 WHERE id='check-old'");
  assert.equal(deleteVisitReport(rt,'approved'),'unavailable');
  assert.equal(deleteVisitReport({...rt,id:'other'},'draft'),'unavailable');
  assert.equal(deleteVisitReport({...rt,company_id:'other'},'draft'),'unavailable');
  assert.equal(deleteVisitReport({...rt,role:'SUPERVISOR'},'draft'),'unavailable');
  assert.equal(deleteVisitReport(admin,'source'),'deleted');
  assert.equal(db.prepare("SELECT id FROM inspections WHERE id='source'").get(),undefined);
  const department=db.prepare("SELECT section FROM template_items WHERE id='gaya-v1-ACTION'").get()?.section;
  for(const id of ['check','check-old']){
    const json=db.prepare('SELECT details_json FROM responses WHERE id=?').get(id)?.details_json;
    const {source,...result}=JSON.parse(String(json)).checks[0];
    assert.deepEqual(result,{...checked,answer:id==='check'?'Sim':'Não'});
    assert.deepEqual(source,{id:'plan',control_code:'source',unit_id:'u1',date:'2026-12-02',department,details:actionDetails});
  }
  const {priorPlans}=await import('../src/lib/received-reports.ts');
  assert.deepEqual(priorPlans({id:'unrelated',unit_id:'u1',planned_start:'2026-12-18'}),[]);
  const {buildReportPdf,reportInspection}=await import('../src/lib/report-export.ts');
  const pdf=await buildReportPdf(reportInspection('approved')!);
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.ok(fs.existsSync(file));
  assert.equal(deleteVisitReport(admin,'approved'),'deleted');
  assert.equal(deleteVisitReport(rt,'draft'),'deleted');
  assert.ok(!fs.existsSync(file));
  assert.equal(db.prepare("SELECT id FROM responses WHERE id='plan'").get(),undefined);
  assert.equal(db.prepare("SELECT id FROM inspections WHERE id='draft'").get(),undefined);
  assert.ok(db.prepare("SELECT id FROM inspections WHERE id='ins1'").get());
  assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_logs WHERE action='VISIT_REPORT_DELETED'").get()?.n,3);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  console.log('Exclusão validada em banco temporário.');
}finally{
  db.close();
  fs.rmSync(folder,{recursive:true,force:true});
}
