import {after,NextResponse} from 'next/server';
import {z} from 'zod';
import {appUrl,publicOrigin} from '@/lib/http';
import {requestRecovery} from '@/lib/password-recovery';
import {recoveryMailConfig,sendRecoveryEmail} from '@/lib/recovery-mail';

export async function POST(req:Request) {
  const origin=req.headers.get('origin');
  if(origin && origin!==publicOrigin(req))return NextResponse.json({error:'Origem inválida.'},{status:403});
  const config=recoveryMailConfig();
  if(!config)return NextResponse.redirect(appUrl(req,'/recuperar-senha?indisponivel=1'),303);
  const email=z.email().max(254).safeParse((await req.formData()).get('email'));
  if(email.success)after(async()=>{
    try {
      await requestRecovery(email.data,config.origin,(to,url)=>sendRecoveryEmail(config,to,url));
    } catch {
      console.error('Falha no envio de recuperação de senha. Verifique o serviço de e-mail.');
    }
  });
  return NextResponse.redirect(appUrl(req,'/recuperar-senha?solicitada=1'),303);
}
