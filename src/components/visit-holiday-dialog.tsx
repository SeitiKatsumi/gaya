'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {dayLabel,type CalendarCompany,type Holiday} from '@/lib/calendar';

type Props={
  holiday?:Holiday;date:string;companies:CalendarCompany[];canEdit:boolean;showCompany:boolean;
  onClose:()=>void;onSaved:(message:string)=>void;
};
export function HolidayDialog({holiday,date,companies,canEdit,showCompany,onClose,onSaved}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[removing,setRemoving]=useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/visits/holidays',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        ...fields,company_id:holiday?.company_id||fields.company_id||companies[0]?.id,
        id:holiday?.id,intent:removing?'remove':holiday?'update':'create'
      })});
      const result=await response.json();
      if(!response.ok){setError(result.error||'Não foi possível salvar o feriado.');return;}
      onSaved(removing?'Feriado removido.':'Feriado salvo.');
    }catch{setError('Falha de conexão. Tente novamente.');}finally{setBusy(false);}
  }
  return <dialog className="visit-dialog" ref={dialog} aria-labelledby="holiday-title" onCancel={event=>{if(busy)event.preventDefault();else onClose();}}>
    <h2 id="holiday-title">{holiday?'Feriado':'Adicionar feriado'}</h2>
    {canEdit?<form onSubmit={save}>
      <fieldset disabled={busy}>
        {showCompany&&<div className="field"><label htmlFor="holiday-company">Empresa</label><select id="holiday-company" name="company_id" defaultValue={holiday?.company_id||companies[0]?.id} disabled={!!holiday} required>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
        <div className="field"><label htmlFor="holiday-date">Data do feriado</label><input id="holiday-date" type="date" name="holiday_date" required defaultValue={holiday?.holiday_date||date}/></div>
        <div className="field"><label htmlFor="holiday-description">Descrição do feriado</label><input id="holiday-description" name="description" maxLength={300} required defaultValue={holiday?.description}/></div>
      </fieldset>
      {error&&<p className="error" role="alert">{error}</p>}
      {removing?<><p>Remover este feriado do calendário?</p><div className="visit-dialog-actions"><button type="button" className="btn btn-ghost" disabled={busy} onClick={()=>setRemoving(false)}>Manter</button><button formNoValidate className="btn btn-danger" disabled={busy}>Confirmar remoção</button></div></>:<div className="visit-dialog-actions">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Fechar</button>
        {holiday&&<button type="button" className="btn btn-danger" disabled={busy} onClick={()=>setRemoving(true)}>Remover feriado</button>}
        <button className="btn btn-primary" disabled={busy}>Salvar feriado</button>
      </div>}
    </form>:<><p>{dayLabel(holiday!.holiday_date)}</p><p>{holiday!.description}</p><button className="btn btn-ghost" onClick={onClose}>Fechar</button></>}
  </dialog>;
}
