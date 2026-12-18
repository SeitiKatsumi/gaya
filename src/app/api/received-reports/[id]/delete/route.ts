import {NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {appUrl,publicOrigin} from '@/lib/http';
import {deleteVisitReport} from '@/lib/delete-visit-report';

export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();
  if(!user)return NextResponse.json({error:'Entre novamente.'},{status:401});
  if(user.role==='SUPERVISOR'||(req.headers.has('origin')&&req.headers.get('origin')!==publicOrigin(req)))return NextResponse.json({error:'Sem permissão.'},{status:403});
  const {id}=await params;
  if((await req.formData()).get('confirmar')!==id)return NextResponse.json({error:'Confirme a exclusão do relatório.'},{status:400});
  const result=deleteVisitReport(user,id);
  if(result==='unavailable')return NextResponse.json({error:'Relatório indisponível para exclusão.'},{status:404});
  return NextResponse.redirect(appUrl(req,result==='referenced'?'/relatorios?exclusao=referenciado':'/relatorios?exclusao=ok'),303);
}
