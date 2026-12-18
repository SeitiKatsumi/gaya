import fs from 'node:fs';
import path from 'node:path';
import {safePdfText} from './pdf-text.ts';

export type WeeklyLayout={
  doc:PDFKit.PDFDocument;
  page:(section:string)=>void;
  title:(title:string,kicker?:string)=>void;
  field:(label:string,text:string)=>void;
  ensure:(space:number)=>void;
};

export const weeklyInk='#173B4D',weeklyGreen='#28644B',weeklyMuted='#526971';
export function brandImage(name:'gaya-ambiental'|'gaya-globo'){
  return 'data:image/jpeg;base64,'+fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(),'public',name+'.jpg')).toString('base64');
}

export function weeklyLayout(doc:PDFKit.PDFDocument):WeeklyLayout&{sections:string[]}{
  let section='';
  const sections=[''];
  doc.on('pageAdded',()=>{sections.push(section);});
  const page=(next:string)=>{section=next;doc.addPage();};
  const ensure=(space:number)=>{if(doc.y+space>760)page(section);};
  function title(value:string,kicker?:string){
    if(kicker){
      doc.font('Helvetica-Bold').fontSize(9).fillColor(weeklyGreen)
        .text(safePdfText(kicker.toLocaleUpperCase('pt-BR')),44,doc.y,{width:507,characterSpacing:.55});
      doc.y+=7;
    }
    doc.font('Helvetica-Bold').fontSize(23).fillColor(weeklyInk)
      .text(safePdfText(value),44,doc.y,{width:507,lineGap:1});
    doc.y+=17;
  }
  function field(label:string,value:string){
    const text=safePdfText(value.trim()||'Não informado');
    doc.font('Helvetica').fontSize(11);
    ensure(Math.min(112,34+doc.heightOfString(text,{width:507,lineGap:3})));
    doc.font('Helvetica-Bold').fontSize(9).fillColor(weeklyGreen)
      .text(safePdfText(label),44,doc.y,{width:507});
    doc.y+=5;
    doc.font('Helvetica').fontSize(11).fillColor(weeklyInk).text(text,44,doc.y,{width:507,lineGap:3});
    doc.y+=15;
  }
  return {doc,page,title,field,ensure,sections};
}

export function weeklyPageFurniture(doc:PDFKit.PDFDocument,code:string,sections:string[]){
  const logo=brandImage('gaya-ambiental');
  const pages=doc.bufferedPageRange();
  for(let i=0;i<pages.count;i++){
    doc.switchToPage(pages.start+i);
    const cover=i===0,color=cover?'#FFFFFF':weeklyMuted;
    if(cover)doc.rect(-1,781,doc.page.width+2,doc.page.height-780).fill('#244F43');
    else{
      doc.image(logo,44,24,{fit:[91,36]});
      doc.font('Helvetica-Bold').fontSize(9).fillColor(weeklyGreen)
        .text(safePdfText(sections[i].toLocaleUpperCase('pt-BR')),166,38,{width:385,align:'right',lineBreak:false});
      doc.moveTo(44,67).lineTo(551,67).strokeColor('#CBDBD3').lineWidth(.7).stroke();
      doc.moveTo(44,782).lineTo(551,782).strokeColor('#D1DFD9').lineWidth(.6).stroke();
    }
    doc.fillColor(color).font('Helvetica').fontSize(8.5)
      .text(safePdfText(code),44,794,{lineBreak:false});
    const n=`Página ${i+1} de ${pages.count}`;
    doc.text(n,551-doc.widthOfString(n),794,{lineBreak:false});
  }
}
