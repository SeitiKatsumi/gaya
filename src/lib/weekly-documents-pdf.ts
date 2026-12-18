import type {FilledItem} from './received-reports.ts';
import {safePdfText} from './pdf-text.ts';
import type {WeeklyLayout} from './weekly-pdf-layout.ts';

const left=44, width=507, bottom=760, padding=5, lineHeight=10.8;
const columns=[
  {title:'DOCUMENTO',width:135},
  {title:'PRESENTE E VIGENTE?',width:65},
  {title:'VIGENTE EM PASTA?',width:76},
  {title:'VENCIMENTO',width:65},
  {title:'PERIODICIDADE',width:87},
  {title:'N.º DE EXEMPLARES PARA MANTER EM PASTA',width:79},
];
const ink='#173B4D', muted='#526971', green='#28644B', rule='#D1DFD9';

// Each cell is measured in its own font. An unusually long cell can continue on the next page.
function linesFor(doc:PDFKit.PDFDocument,value:string,available:number){
  const lines:string[]=[];
  for(const paragraph of safePdfText(value).split(/\r?\n/)){
    let line='';
    for(const word of paragraph.trim().split(/\s+/)){
      const next=line?line+' '+word:word;
      if(doc.widthOfString(next)<=available){line=next;continue;}
      if(line){lines.push(line);line='';}
      for(const char of word){
        if(line&&doc.widthOfString(line+char)>available){lines.push(line);line='';}
        line+=char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function renderWeeklyDocuments(layout:WeeklyLayout,items:FilledItem[]){
  if(!items.length)return;
  const {doc}=layout;
  const section='Verificação da Documentação Regulatória';
  const categoryHeight=23,headerHeight=46;
  let category='';
  function heading(){
    const top=doc.y;
    doc.rect(left,top,width,headerHeight).fill(ink);
    doc.font('Helvetica-Bold').fontSize(7.7).fillColor('#FFFFFF');
    let x=left;
    for(const column of columns){
      const inner=column.width-2*padding;
      const height=doc.heightOfString(column.title,{width:inner});
      doc.text(column.title,x+padding,top+(headerHeight-height)/2,{width:inner,align:'center'});
      x+=column.width;
    }
    doc.y=top+headerHeight;
  }
  function categoryBand(){
    const top=doc.y;
    doc.rect(left,top,width,categoryHeight).fill('#E9F2ED');
    doc.rect(left,top,3,categoryHeight).fill(green);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(green)
      .text(safePdfText(category.toLocaleUpperCase('pt-BR')),left+8,top+6,{width:width-16,lineBreak:false});
    doc.y=top+categoryHeight;
  }
  function newPage(){
    layout.page('Documentação regulatória');
    layout.title(section);
    heading();
    categoryBand();
  }
  let pageStarted=false;
  for(const item of items){
    const expiry=item.details.expiry?.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
    const values=[item.title,item.answer||'Sem resposta',item.details.location,expiry,item.document_periodicity,item.document_copies];
    const documentLines=values.map((value,i)=>{
      doc.font(i<2?'Helvetica-Bold':'Helvetica').fontSize(8.3);
      return linesFor(doc,value||'—',columns[i].width-2*padding);
    });
    const rows=Math.max(...documentLines.map(cell=>cell.length));
    const nextCategory=item.section||'Documentação';
    if(!pageStarted||nextCategory!==category){
      category=nextCategory;
      if(!pageStarted||doc.y+categoryHeight+2*padding+rows*lineHeight>bottom)newPage();
      else categoryBand();
      pageStarted=true;
    }
    if(doc.y+2*padding+rows*lineHeight>bottom&&rows*lineHeight<bottom-200)newPage();
    let offset=0;
    while(offset<rows){
      if(doc.y+2*padding+lineHeight>bottom)newPage();
      const top=doc.y;
      const take=Math.min(rows-offset,Math.floor((bottom-top-2*padding)/lineHeight));
      const height=2*padding+take*lineHeight;
      let x=left;
      columns.forEach((column,i)=>{
        const color=i===1&&item.answer==='Não'?'#903F33':i===1&&item.answer==='Sim'?green:i===0?ink:muted;
        if(i===1&&offset===0&&(item.answer==='Sim'||item.answer==='Não')){
          doc.roundedRect(x+3,top+2,33,15,6).fill(item.answer==='Sim'?'#E4F2E9':'#FBEDE8');
        }
        doc.font(i<2?'Helvetica-Bold':'Helvetica').fontSize(8.3).fillColor(color);
        documentLines[i].slice(offset,offset+take).forEach((line,n)=>{
          doc.text(line,x+padding+(i===1?2:0),top+padding+n*lineHeight,{lineBreak:false});
        });
        x+=column.width;
      });
      doc.moveTo(left,top+height).lineTo(left+width,top+height).strokeColor(rule).lineWidth(.5).stroke();
      doc.y=top+height;
      offset+=take;
    }
    if(item.comment?.trim()){
      doc.font('Helvetica-Oblique').fontSize(8.3);
      const note=linesFor(doc,'Observação: '+item.comment,width-2*padding);
      for(const line of note){
        if(doc.y+lineHeight+2*padding>bottom)newPage();
        const y=doc.y;
        doc.font('Helvetica-Oblique').fontSize(8.3).fillColor(muted).text(line,left+padding,y+3,{lineBreak:false});
        doc.y=y+lineHeight;
      }
      doc.y+=padding;
    }
  }
  doc.x=left;
}
