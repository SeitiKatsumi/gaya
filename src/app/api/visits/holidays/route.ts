import {NextResponse} from 'next/server';
import {z} from 'zod';
import {currentUser} from '@/lib/auth';
import {validDate} from '@/lib/calendar';
import {audit,db} from '@/lib/db';
import {publicOrigin} from '@/lib/http';
import {uid} from '@/lib/utils';

const fields=z.object({
  company_id:z.string().min(1),
  holiday_date:z.string().refine(validDate),
  description:z.string().trim().min(1).max(300)
});
const mutation=z.discriminatedUnion('intent',[
  fields.extend({intent:z.literal('create')}),
  fields.extend({intent:z.literal('update'),id:z.string().min(1)}),
  z.object({intent:z.literal('remove'),id:z.string().min(1)})
]);
export async function POST(req:Request){
  const user=await currentUser();
  if(!user)return NextResponse.json({error:'Entre novamente.'},{status:401});
  if(user.role==='INSPECTOR'||(req.headers.has('origin')&&req.headers.get('origin')!==publicOrigin(req)))return NextResponse.json({error:'Sem permissão.'},{status:403});
  const parsed=mutation.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:'Informe a empresa, a data e a descrição do feriado.'},{status:400});
  const data=parsed.data;
  db.exec('BEGIN IMMEDIATE');
  try{
    const previous=data.intent==='create'?undefined:db.prepare('SELECT * FROM calendar_holidays WHERE id=?').get(data.id);
    if(data.intent!=='create'&&(!previous||(user.role!=='SUPER_ADMIN'&&previous.company_id!==user.company_id))){
      db.exec('ROLLBACK');return NextResponse.json({error:'Feriado não encontrado.'},{status:404});
    }
    const id=data.intent==='create'?uid('feriado'):data.id;
    if(data.intent==='remove'){
      db.prepare('DELETE FROM calendar_holidays WHERE id=?').run(id);
      audit(user.id,String(previous!.company_id),'HOLIDAY_REMOVED','calendar_holiday',id,undefined,previous);
    }else{
      const company=db.prepare('SELECT id FROM companies WHERE id=? AND active=1').get(data.company_id);
      if(!company||(user.role!=='SUPER_ADMIN'&&data.company_id!==user.company_id)||(previous&&previous.company_id!==data.company_id)){
        db.exec('ROLLBACK');return NextResponse.json({error:'Empresa indisponível.'},{status:403});
      }
      const duplicate=db.prepare('SELECT id FROM calendar_holidays WHERE company_id=? AND holiday_date=? AND id<>?').get(data.company_id,data.holiday_date,id);
      if(duplicate){db.exec('ROLLBACK');return NextResponse.json({error:'Já existe um feriado nessa data para a empresa.'},{status:409});}
      if(data.intent==='create')db.prepare('INSERT INTO calendar_holidays(id,company_id,holiday_date,description) VALUES(?,?,?,?)').run(id,data.company_id,data.holiday_date,data.description);
      else db.prepare('UPDATE calendar_holidays SET holiday_date=?,description=? WHERE id=?').run(data.holiday_date,data.description,id);
      audit(user.id,data.company_id,data.intent==='create'?'HOLIDAY_CREATED':'HOLIDAY_UPDATED','calendar_holiday',id,undefined,previous,data);
    }
    db.exec('COMMIT');return NextResponse.json({ok:true,id});
  }catch(error){db.exec('ROLLBACK');throw error;}
}
