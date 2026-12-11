import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {NextResponse} from 'next/server';
import {currentUser} from '@/lib/auth';
import {appUrl} from '@/lib/http';

export async function GET(req:Request){
  const user=await currentUser();
  if(!user)return NextResponse.redirect(appUrl(req,'/login'));
  if(user.role!=='SUPER_ADMIN')return NextResponse.json({error:'Sem permissão'},{status:403});

  const pdf=await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(),'report-examples','Gaya-relatorio-semanal-exemplo.pdf'));
  return new Response(new Uint8Array(pdf),{headers:{
    'Content-Type':'application/pdf',
    'Content-Disposition':'inline; filename="Gaya-relatorio-semanal-exemplo.pdf"',
    'Cache-Control':'private, no-store',
  }});
}
