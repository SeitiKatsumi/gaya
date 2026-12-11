import {NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {audit,db} from '@/lib/db';
import {appUrl,publicOrigin} from '@/lib/http';
import {visitTemplateId} from '@/lib/received-reports';

export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();
  if(!user)return NextResponse.json({error:'Entre novamente.'},{status:401});
  const origin=req.headers.get('origin');
  if(origin&&origin!==publicOrigin(req))return NextResponse.json({error:'Origem inválida.'},{status:403});
  const {id}=await params;
  const input=(await req.formData()).get('host_names');
  if(typeof input!=='string'||input.trim().length>300)return NextResponse.json({error:'Informe os anfitriões em até 300 caracteres.'},{status:400});
  const hosts=input.trim()||null;
  db.exec('BEGIN IMMEDIATE');
  try{
    const report=db.prepare('SELECT company_id,inspector_id,status,host_names FROM inspections WHERE id=? AND template_id=?').get(id,visitTemplateId);
    const technician=user.role==='INSPECTOR';
    if(!report||user.role!=='SUPER_ADMIN'&&report.company_id!==user.company_id||technician&&report.inspector_id!==user.id){
      db.exec('ROLLBACK');return NextResponse.json({error:'Relatório indisponível.'},{status:403});
    }
    if(!(technician?['SCHEDULED','IN_PROGRESS','CHANGES_REQUESTED']:['IN_REVIEW']).includes(String(report.status))){
      db.exec('ROLLBACK');return NextResponse.json({error:'Este relatório está bloqueado para edição.'},{status:409});
    }
    if(report.host_names!==hosts){
      db.prepare('UPDATE inspections SET host_names=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(hosts,id);
      audit(user.id,String(report.company_id),'VISIT_HOSTS_UPDATED','inspection',id,id,{host_names:report.host_names},{host_names:hosts});
    }
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  return NextResponse.redirect(appUrl(req,`/relatorios/${id}?anfitrioes=salvos`),303);
}
