import {NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {db} from '@/lib/db';
import {appUrl,publicOrigin} from '@/lib/http';

export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();
  if(!user)return NextResponse.redirect(appUrl(req,'/login'),303);
  if(user.role!=='INSPECTOR'||(req.headers.get('origin')&&req.headers.get('origin')!==publicOrigin(req)))return new Response(null,{status:403});
  const {id}=await params;
  const report=db.prepare('SELECT id FROM inspections WHERE id=? AND inspector_id=? AND company_id=?').get(id,user.id,user.company_id);
  if(!report)return new Response(null,{status:404});
  db.prepare("UPDATE inspections SET filling_started_at=CURRENT_TIMESTAMP WHERE id=? AND filling_started_at IS NULL AND status IN ('SCHEDULED','IN_PROGRESS','CHANGES_REQUESTED')").run(id);
  return NextResponse.redirect(appUrl(req,`/relatorios/${id}`),303);
}
