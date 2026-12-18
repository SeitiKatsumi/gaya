import fs from 'node:fs';
import path from 'node:path';
import {audit,db} from './db.ts';
import {parseDetails,storageSection,visitTemplateId,type PriorPlan} from './received-reports.ts';
import {inspectionTemplateItems} from './inspection-template.ts';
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
    // Keep the source as it was checked, including checks in older answer revisions.
    const references=db.prepare(`SELECT later.id response_id,checkRow.key check_index,origin.id,origin.item_id,origin.details_json,
      source.control_code,source.unit_id,source.planned_start date,source.template_snapshot,source.template_id
      FROM responses origin JOIN inspections source ON source.id=origin.inspection_id
      JOIN responses later ON later.inspection_id<>origin.inspection_id
      JOIN inspections viewer ON viewer.id=later.inspection_id AND viewer.unit_id=source.unit_id AND viewer.company_id=source.company_id
      JOIN json_each(later.details_json,'$.checks') checkRow ON json_extract(checkRow.value,'$.id')=origin.id
      WHERE origin.inspection_id=?`).all(id) as {
        response_id:string;check_index:number;id:string;item_id:string;details_json:string|null;
        control_code:string;unit_id:string;date:string;template_snapshot:string|null;template_id:string;
      }[];
    const update=db.prepare('UPDATE responses SET details_json=json_set(details_json,?,json(?)) WHERE id=?');
    for(const row of references){
      const item=inspectionTemplateItems(row.template_snapshot,row.template_id).find(item=>item.id===row.item_id);
      const source:PriorPlan={id:row.id,control_code:row.control_code,date:row.date,unit_id:row.unit_id,
        department:item?.section||storageSection,details:parseDetails(row.details_json)};
      update.run(`$.checks[${row.check_index}].source`,JSON.stringify(source),row.response_id);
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
