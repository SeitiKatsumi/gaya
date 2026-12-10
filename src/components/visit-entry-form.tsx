'use client';

import {useRef,useState,type FormEvent} from 'react';
import {EvidenceInputs,MediaCapture,PhotoPicker} from './evidence-inputs';
import {positionCategories,type VisitEntry} from '@/lib/visit-entries';
import type {InspectionTemplateItem} from '@/lib/inspection-template';

type Props={
  inspectionId:string;
  item:InspectionTemplateItem;
  revision:number;
  entries:VisitEntry[];
  editable:boolean;
  wizard:boolean;
};

function EntryEditor({inspectionId,item,category,entry,revision,wizard}:Pick<Props,'inspectionId'|'item'|'revision'|'wizard'>&{category:string;entry?:VisitEntry}){
  const [comment,setComment]=useState(entry?.comment||'');
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const newId=useRef('');
  const position=item.response_type==='POSITION';
  const formId=`form-${item.id}-${entry?.id||'new'}`;

  async function save(event:FormEvent<HTMLFormElement>){
    if(event.defaultPrevented)return;
    event.preventDefault();
    if(saving)return;
    const data=new FormData(event.currentTarget);
    if(!newId.current)newId.current=crypto.randomUUID();
    data.set('entry_id',entry?.id||newId.current);
    setSaving(true);setError('');
    try{
      const result=await fetch(event.currentTarget.action,{method:'POST',body:data});
      if(!result.ok){
        const reason=await result.json().catch(()=>({}));
        throw new Error(reason.error||'Não foi possível salvar o registro.');
      }
      const url=new URL(result.url);
      if(url.searchParams.has('erro'))throw new Error(url.searchParams.get('erro')==='tamanho'?'O arquivo excede o tamanho permitido.':'Confira os arquivos. Use fotos JPEG ou PNG.');
      window.location.assign(url.href);
    }catch(cause){setError(cause instanceof Error?cause.message:'Falha ao salvar.');setSaving(false);}
  }

  const transcribed=(text:string)=>setComment(previous=>[previous,text].filter(Boolean).join('\n').slice(0,2000));
  return <form id={formId} method="post" action={`/api/inspections/${inspectionId}/responses`} encType="multipart/form-data" onSubmit={save}>
    <input type="hidden" name="item_id" value={item.id}/><input type="hidden" name="answer" value="Não se aplica"/>
    <input type="hidden" name="report_view" value="1"/><input type="hidden" name="report_wizard" value={wizard?'1':'0'}/>
    <input type="hidden" name="category" value={category}/><input type="hidden" name="edit_entry" value={entry?'1':'0'}/><input type="hidden" name="revision" value={revision}/>
    {position?<><PhotoPicker name="photo" label="Foto do problema" formId={formId} multiple={false}/>
      <PhotoPicker name="position_label" label="Foto da etiqueta da posição" formId={formId} multiple={false}/>
      <MediaCapture kind="audio" label="Áudio" formId={formId} onTranscript={transcribed}/></>:<EvidenceInputs compact formId={formId} onTranscript={transcribed}/>}
    <div className="field"><label htmlFor={formId+'-comment'}>{position?'Comentário por áudio ou texto':'Observação'}</label><textarea id={formId+'-comment'} name="comment" value={comment} onChange={event=>setComment(event.target.value)} maxLength={2000} rows={3}/></div>
    {error&&<p role="alert" className="error">{error}</p>}<button className="btn btn-primary" disabled={saving}>{saving?'Salvando…':entry?'Salvar alteração':'Salvar registro'}</button>
  </form>;
}

export function VisitEntryForm(props:Props){
  const {item,entries,editable,revision}=props;
  const position=item.response_type==='POSITION';
  const [category,setCategory]=useState(entries.at(-1)?.category||positionCategories[0]);
  const [adding,setAdding]=useState(!entries.length);
  const categories=position?(editable?[category]:positionCategories.filter(name=>entries.some(entry=>entry.category===name))):[''];
  return <article id={item.id} className="card report-question-card">
    {position&&editable&&<div className="field"><label htmlFor={item.id+'-category'}>Categoria de produtos</label><select id={item.id+'-category'} value={category} onChange={event=>{setCategory(event.target.value);setAdding(false);}}>{positionCategories.map(value=><option key={value}>{value}</option>)}</select></div>}
    {categories.map(group=><section key={group}>
      {group&&!editable&&<h3>{group}</h3>}
      {entries.filter(entry=>entry.category===group).map((entry,index)=><div key={entry.id} className="past-plan">
        <h4>{position?'Posição':'Observação'} {index+1}</h4>
        {entry.comment&&<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{entry.comment}</p>}
        <div className="report-evidences">{entry.photos.map((id,i)=><a key={id} target="_blank" rel="noreferrer" href={`/api/evidences/${id}`}>{position?'Foto do problema':`Foto ${i+1}`}</a>)}
          {entry.labelPhoto&&<a target="_blank" rel="noreferrer" href={`/api/evidences/${entry.labelPhoto}`}>Foto da etiqueta</a>}
          {entry.audio&&<a target="_blank" rel="noreferrer" href={`/api/evidences/${entry.audio}`}>Ouvir áudio</a>}</div>
        {editable&&<details><summary>Editar registro</summary><EntryEditor {...props} category={group} entry={entry}/></details>}
      </div>)}
      {editable&&(adding?<EntryEditor {...props} key={`new-${group}-${revision}`} category={group}/>:<button type="button" className="btn btn-soft" onClick={()=>setAdding(true)}>{position?'Adicionar posição':'Adicionar observação'}</button>)}
    </section>)}
    {revision>0&&<a className="report-history" href={`/inspecoes/${props.inspectionId}/itens/${item.id}`}>Histórico · {revision}</a>}
  </article>;
}
