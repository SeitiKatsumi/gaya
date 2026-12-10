import {NextResponse} from 'next/server';
import {z} from 'zod';
import {currentUser} from '@/lib/auth';
import {audit,db} from '@/lib/db';
import {appUrl,publicOrigin} from '@/lib/http';
import {uid} from '@/lib/utils';
import {validDate} from '@/lib/calendar';
import {ensureVisitTemplate,visitTemplateId} from '@/lib/received-reports';

export async function POST(req:Request){
  const user=await currentUser();if(!user)return NextResponse.json({error:'Entre novamente.'},{status:401});
  const origin=req.headers.get('origin');if(origin&&origin!==publicOrigin(req))return NextResponse.json({error:'Origem inválida.'},{status:403});
  const form=Object.fromEntries(await req.formData());
  const parsed=z.object({unit_id:z.string().min(1),visit_date:z.string().refine(validDate)}).safeParse(form);
  if(!parsed.success)return NextResponse.redirect(appUrl(req,'/relatorios/novo?erro=campos'),303);
  const unit=db.prepare("SELECT u.id,u.company_id,u.code,u.responsible_id FROM units u JOIN companies c ON c.id=u.company_id JOIN users r ON r.id=u.responsible_id WHERE u.id=? AND u.active=1 AND c.active=1 AND r.active=1 AND r.role='INSPECTOR' AND r.company_id=u.company_id").get(parsed.data.unit_id) as {id:string;company_id:string;code:string;responsible_id:string}|undefined;
  if(!unit||user.role!=='SUPER_ADMIN'&&unit.company_id!==user.company_id||user.role==='INSPECTOR'&&unit.responsible_id!==user.id)return NextResponse.json({error:'Unidade ou responsável técnico indisponível.'},{status:403});
  ensureVisitTemplate();
  const date=parsed.data.visit_date,technician=user.role==='INSPECTOR';
  db.exec('BEGIN IMMEDIATE');
  try{
    const existing=db.prepare(`SELECT id,inspector_id,status FROM inspections WHERE company_id=? AND unit_id=? AND template_id=? AND planned_start=? AND status<>'CANCELLED'
      ORDER BY (inspector_id=?) DESC,(received_at IS NOT NULL) DESC,progress DESC,created_at,id LIMIT 1`).get(unit.company_id,unit.id,visitTemplateId,date,unit.responsible_id) as {id:string;inspector_id:string;status:string}|undefined;
    if(existing&&technician&&existing.inspector_id!==user.id){
      db.exec('ROLLBACK');
      return NextResponse.json({error:'A coordenação já possui um relatório desta visita com outro responsável.'},{status:409});
    }
    const id=existing?.id||uid('ins');
    if(!existing){
      const items=db.prepare('SELECT * FROM template_items WHERE template_id=? ORDER BY sort_order').all(visitTemplateId);
      const code=`RT-${unit.code}-${date}-${id.slice(-8)}`;
      db.prepare("INSERT INTO inspections(id,company_id,unit_id,template_id,control_code,title,status,supervisor_id,inspector_id,planned_start,planned_end,template_snapshot) VALUES(?,?,?,?,?,?,'IN_PROGRESS',?,?,?,?,?)").run(id,unit.company_id,unit.id,visitTemplateId,code,`Relatório de ${unit.code}`,technician?null:user.id,unit.responsible_id,date,date,JSON.stringify({templateId:visitTemplateId,version:3,items}));
      audit(user.id,unit.company_id,'VISIT_REPORT_CREATED','inspection',id,id,undefined,{code});
    }
    if(technician&&(!existing||['SCHEDULED','IN_PROGRESS','CHANGES_REQUESTED'].includes(existing.status)))db.prepare('UPDATE inspections SET filling_started_at=CURRENT_TIMESTAMP WHERE id=? AND filling_started_at IS NULL').run(id);
    db.exec('COMMIT');
    return NextResponse.redirect(appUrl(req,`/relatorios/${id}`),303);
  }catch(error){db.exec('ROLLBACK');throw error;}
}
