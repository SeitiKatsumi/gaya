import PDFDocument from 'pdfkit/js/pdfkit.standalone.js';
import {safePdfText} from './pdf-text.ts';
import type {ReportInspection} from './report.ts';
import {statusLabel,visitStartLabel} from './utils.ts';
import type {FilledItem,PriorPlan,ResponseDetails} from './received-reports.ts';
import {weeklyLayout,weeklyPageFurniture,brandImage,weeklyInk,weeklyGreen,weeklyMuted,type WeeklyLayout} from './weekly-pdf-layout.ts';
import {renderWeeklyDocuments} from './weekly-documents-pdf.ts';
import {renderWeeklyEvidence,renderWeeklyPhotos,type WeeklyPhoto} from './weekly-evidence-pdf.ts';

type Visit=ReportInspection&{unit_code:string;host_names?:string|null;filling_started_at?:string|null;received_at:string|null;send_due_date:string|null};

const dateLabel=(value:string|null)=>value?value.slice(0,10).split('-').reverse().join('/'):'Não informada';

function cover(doc:PDFKit.PDFDocument,visit:Visit){
  doc.addPage();
  const {width,height}=doc.page;
  doc.image(brandImage('gaya-globo'),0,height-194,{width,height:194});
  doc.image(brandImage('gaya-ambiental'),44,36,{fit:[118,49]});
  doc.font('Helvetica-Bold').fontSize(9).fillColor(weeklyGreen)
    .text('RESPONSABILIDADE TÉCNICA',44,115,{characterSpacing:1.2,width:507});
  doc.rect(44,139,3,67).fill(weeklyGreen);
  doc.font('Helvetica-Bold').fontSize(34).fillColor(weeklyInk)
    .text('Relatório de\nVisita Técnica',61,135,{lineGap:-2,width:450});
  const unit=visit.unit_name===visit.unit_code?visit.unit_code:`${visit.unit_name} (${visit.unit_code})`;
  let y=236;
  function pair(a:string,v:string,b?:string,w?:string){
    let next=y;
    for(const [i,[label,value]] of (b?[[a,v],[b,w||'Não informado']]:[[a,v]]).entries()){
      const x=44+i*270,colWidth=b?(i?237:250):507;
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(weeklyGreen).text(label.toLocaleUpperCase('pt-BR'),x,y,{width:colWidth,characterSpacing:.45});
      doc.font('Helvetica').fontSize(12).fillColor(weeklyInk).text(safePdfText(value||'Não informado'),x,doc.y+4,{width:colWidth,lineGap:2});
      next=Math.max(next,doc.y);
    }
    y=next+17;
  }
  pair('Unidade',unit,'Data da visita',dateLabel(visit.planned_start));
  pair('Empresa',visit.company_name,'Código do relatório',visit.control_code);
  pair('Responsável técnico',visit.inspector_name||'Não informado','Quem recebeu a visita',visit.host_names||'Não informado');
  pair('Endereço da unidade',visit.address||'Não informado');
  doc.moveTo(44,y+2).lineTo(551,y+2).strokeColor('#D1DFD9').lineWidth(.7).stroke();
  const lifecycle=[statusLabel(visit.status)];
  if(visit.filling_started_at)lifecycle.push('Início do preenchimento (Brasília): '+visitStartLabel(visit.filling_started_at));
  if(visit.received_at)lifecycle.push('Recebido em '+visitStartLabel(visit.received_at));
  if(visit.send_due_date)lifecycle.push('Prazo de envio: '+dateLabel(visit.send_due_date));
  doc.font('Helvetica').fontSize(9).fillColor(weeklyMuted).text(safePdfText(lifecycle.join('   ·   ')),44,y+13,{width:507,lineGap:3});
}

function planFields(layout:WeeklyLayout,details:ResponseDetails){
  for(const [key,label] of [
    ['nonconformities','Não conformidades'],['immediate','Medidas imediatas'],['corrective','Ações corretivas'],
    ['preventive','Ações preventivas'],['responsible','Responsáveis'],
  ] as const)layout.field(label,details[key]||'Não informado');
}

export async function createVisitReport(visit:Visit,items:FilledItem[],plans:PriorPlan[],photos:WeeklyPhoto[]){
  const doc=new PDFDocument({size:'A4',autoFirstPage:false,bufferPages:true,margins:{top:86,left:44,right:44,bottom:82},
    info:{Title:safePdfText(`Relatório de Visita Técnica · ${visit.unit_code} · ${visit.control_code}`),Author:'Gaya Ambiental',Subject:'Responsabilidade técnica · Relatório semanal'}});
  const chunks:Buffer[]=[];
  const finished=new Promise<Buffer>((resolve,reject)=>{doc.on('data',(chunk:Buffer)=>chunks.push(chunk));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);});
  cover(doc,visit);
  const layout=weeklyLayout(doc);
  renderWeeklyDocuments(layout,items.filter(item=>item.response_type==='DOCUMENT'));
  for(const item of items.filter(item=>!['DOCUMENT','ACTION_PLAN','PLAN_REVIEW','POSITION','OBSERVATION'].includes(item.response_type)))renderWeeklyEvidence(layout,item,photos);
  for(const type of ['POSITION','OBSERVATION']){
    for(const item of items.filter(item=>item.response_type===type))renderWeeklyEvidence(layout,item,photos);
  }
  for(const item of items.filter(item=>item.response_type==='ACTION_PLAN')){
    layout.page('Planos de ação');
    layout.title(item.section||item.area,'Plano de ação');
    planFields(layout,item.details);
    renderWeeklyPhotos(layout,photos.filter(photo=>photo.item_id===item.id),item.comment||'');
  }
  for(const item of items.filter(item=>item.response_type==='PLAN_REVIEW')){
    for(const check of item.details.checks||[]){
      const plan=plans.find(plan=>plan.id===check.id);
      layout.page('Verificação de planos anteriores');
      layout.title(plan?.department||'Plano anterior','Verificação de plano de ação');
      layout.field('Relatório de origem',plan?`${plan.control_code}  ·  ${dateLabel(plan.date)}`:'Não identificado');
      if(plan)planFields(layout,plan.details);
      layout.field('Plano concluído?',check.answer);
      layout.field('Eficácia das correções',check.effectiveness||'Não avaliada');
      const related=photos.filter(photo=>photo.item_id===item.id&&photo.id&&check.photos?.includes(photo.id));
      renderWeeklyPhotos(layout,related,check.comment);
    }
  }
  weeklyPageFurniture(doc,visit.control_code,layout.sections);
  doc.end();
  return finished;
}
