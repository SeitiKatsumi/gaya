import fs from 'node:fs';
import path from 'node:path';
import {audit,db} from './db.ts';
import {visitTemplateId} from './received-reports.ts';
import type {SessionUser} from './auth.ts';

type Report={company_id:string;inspector_id:string|null;template_id:string;status:string;received_at:string|null};
type Actor=Pick<SessionUser,'id'|'role'|'company_id'>;

export function mayDeleteVisitReport(user:Actor,report:Report){
  if(report.template_id!==visitTemplateId)return false;
  if(user.role==='SUPER_ADMIN')return true;
  return user.role==='INSPECTOR'&&user.company_id===report.company_id&&user.id===report.inspector_id&&
    !report.received_at&&['SCHEDULED','IN_PROGRESS'].includes(report.status);
}

export function deleteVisitReport(user:Actor,id:string){
  let files:{path:string}[]=[];
  db.exec('BEGIN IMMEDIATE');
  try{
    const report=db.prepare('SELECT company_id,inspector_id,template_id,status,received_at,control_code FROM inspections WHERE id=?').get(id) as (Report&{control_code:string})|undefined;
    if(!report||!mayDeleteVisitReport(user,report)){
      db.exec('ROLLBACK');
      return 'unavailable';
    }
    // A subsequent visit can cite a response from this report as the source of a plan.
    const dependent=db.prepare(`SELECT 1 FROM responses later, json_each(later.details_json,'$.checks') plan
      JOIN responses origin ON origin.id=json_extract(plan.value,'$.id')
      WHERE origin.inspection_id=? AND later.inspection_id<>? LIMIT 1`).get(id,id);
    if(dependent){
      db.exec('ROLLBACK');
      return 'referenced';
    }
    files=db.prepare(`SELECT path FROM evidences WHERE inspection_id=? UNION SELECT path FROM reports WHERE inspection_id=?
      EXCEPT SELECT path FROM evidences WHERE inspection_id<>? EXCEPT SELECT path FROM reports WHERE inspection_id<>?`).all(id,id,id,id) as {path:string}[];
    for(const table of ['report_section_reviews','evidences','responses','inspection_sessions','nonconformities','reports']){
      db.prepare(`DELETE FROM ${table} WHERE inspection_id=?`).run(id);
    }
    db.prepare('DELETE FROM inspections WHERE id=?').run(id);
    audit(user.id,report.company_id,'VISIT_REPORT_DELETED','inspection',id,id,{code:report.control_code,status:report.status});
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}

  const root=path.resolve(process.env.STORAGE_PATH||'storage');
  for(const file of files){
    const full=path.resolve(file.path);
    if(!full.startsWith(root+path.sep))continue;
    try{
      if(fs.existsSync(full)&&fs.realpathSync(full).startsWith(fs.realpathSync(root)+path.sep))fs.unlinkSync(full);
    }catch(error){console.error('report_file_cleanup_failed',{id,code:(error as NodeJS.ErrnoException).code});}
  }
  return 'deleted';
}
