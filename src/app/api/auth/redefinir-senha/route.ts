import {NextResponse} from 'next/server';
import {resetPassword} from '@/lib/password-recovery';
import {appUrl,publicOrigin} from '@/lib/http';

export async function POST(req:Request) {
  const origin=req.headers.get('origin');
  if(origin && origin!==publicOrigin(req))return NextResponse.json({error:'Origem inválida.'},{status:403});
  const form=await req.formData();
  const success=resetPassword(String(form.get('token')||''),String(form.get('password')||''));
  return NextResponse.redirect(appUrl(req,success?'/login?senha=atualizada':'/recuperar-senha?erro=link'),303);
}
