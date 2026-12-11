import type {FilledItem} from './received-reports.ts';
import type {WeeklyLayout} from './weekly-pdf-layout.ts';
import {safePdfText} from './pdf-text.ts';
import {positionCategories} from './visit-entries.ts';

export type WeeklyPhoto={id?:string;item_id:string;name:string;data:Buffer};
type Figure={label:string;photo?:WeeklyPhoto};
const left=44,width=507,bottom=760;
const green='#28644B',muted='#526971',line='#D1DFD9',soft='#EFF5F1';

function figures(layout:WeeklyLayout,images:Figure[],comment:string,hasAudio=false){
  const {doc}=layout;
  const note=comment.trim();
  const noteHeight=note?Math.min(310,44+doc.font('Helvetica').fontSize(11).heightOfString(safePdfText(note),{width:width-24,lineGap:3})):0;
  for(let index=0;index<images.length;){
    const remaining=images.length-index;
    const count=Math.min(2,remaining);
    // Two stacked photographs keep both product and position label readable at print size.
    const reserve=count===remaining?noteHeight+(hasAudio?58:0):0;
    layout.ensure(count*124+reserve);
    const height=Math.min(count===1?400:244,Math.floor((bottom-doc.y-reserve)/count)-30);
    for(const {label,photo} of images.slice(index,index+count)){
      const y=doc.y;
      doc.font('Helvetica-Bold').fontSize(9).fillColor(muted).text(safePdfText(label),left,y,{width,lineBreak:false});
      const top=y+15;
      doc.roundedRect(left,top,width,height,5).lineWidth(.65).fillAndStroke('#F6F8F7',line);
      try{
        if(!photo)throw new Error('Arquivo ausente');
        const data='data:image/'+(photo.data[0]===0x89?'png':'jpeg')+';base64,'+photo.data.toString('base64');
        doc.image(data,left+5,top+5,{fit:[width-10,height-10],align:'center',valign:'center'});
      }catch{
        doc.font('Helvetica').fontSize(10).fillColor(muted).text('Imagem indisponível',left,top+height/2-6,{width,align:'center'});
      }
      doc.x=left;doc.y=top+height+15;
    }
    index+=count;
  }
  if(note)layout.field('Observações',note);
  if(hasAudio)layout.field('Áudio','Disponível no relatório digital');
}

export function renderWeeklyPhotos(layout:WeeklyLayout,photos:WeeklyPhoto[],comment=''){
  figures(layout,photos.map((photo,i)=>({label:`Foto ${i+1}`,photo})),comment);
}

export function renderWeeklyEvidence(layout:WeeklyLayout,item:FilledItem,photos:WeeklyPhoto[]){
  const {doc}=layout;
  const own=photos.filter(photo=>photo.item_id===item.id);
  const position=item.response_type==='POSITION';
  if(position||item.response_type==='OBSERVATION'){
    const entries=item.details.entries||[],attachments=new Map(own.map(photo=>[photo.id,photo]));
    const categories=position?[...positionCategories,...new Set(entries.map(e=>e.category).filter(c=>!positionCategories.some(known=>known===c)))]:[''];
    for(const category of categories){
      entries.filter(entry=>!position||entry.category===category).forEach((entry,index)=>{
        layout.page(position?'Verificação de posições':'Observações gerais');
        layout.title(`${position?'Posição':'Observação'} ${index+1}`,category||undefined);
        const photos=entry.photos.map((id,i)=>({label:position?'Foto do problema':`Foto ${i+1}`,photo:attachments.get(id)}));
        if(entry.labelPhoto)photos.push({label:'Foto da etiqueta da posição',photo:attachments.get(entry.labelPhoto)});
        figures(layout,photos,entry.comment||'',Boolean(entry.audio));
      });
    }
    return;
  }

  layout.page('Verificações setoriais');
  layout.title(item.title,item.section||item.area);
  if(item.answer){
    layout.ensure(40);
    const answer=safePdfText(item.answer),y=doc.y;
    doc.font('Helvetica').fontSize(10).fillColor(muted).text('Resposta',left,y+5,{lineBreak:false});
    const badgeWidth=doc.font('Helvetica-Bold').widthOfString(answer)+22;
    doc.roundedRect(left+54,y,badgeWidth,22,5).fill(soft);
    doc.fillColor(green).text(answer,left+65,y+5,{lineBreak:false});
    doc.x=left;doc.y=y+40;
  }
  renderWeeklyPhotos(layout,own,item.comment||'');
}
