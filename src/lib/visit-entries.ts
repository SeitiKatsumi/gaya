export const positionSection='Verificação de Posições';
export const observationsSection='Observações Gerais';
export const positionCategories=['Alimentos','Correlatos','Saneantes','Cosméticos','MAPA'] as const;

export type VisitEntry={
  id:string;
  category:string;
  comment:string;
  photos:string[];
  labelPhoto?:string;
  audio?:string;
};

export function isVisitEntry(type:string){return type==='POSITION'||type==='OBSERVATION';}

export function isStorageAisleQuestion(id:string){
  return ['gaya-v1-ARM-13','gaya-v1-ARM-14','gaya-v1-ARM-15'].includes(id);
}
