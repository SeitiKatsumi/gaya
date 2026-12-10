import type {CSSProperties,ReactNode} from 'react';
import {dayLabel,type Holiday,type Visit} from '@/lib/calendar';
import '../app/calendario/calendar-week-print.css';

type Props={
  days:string[];
  today:string;
  perDay:ReadonlyMap<string,Visit[]>;
  holidaysOn:(day:string)=>Holiday[];
  holidayText:(holiday:Holiday)=>string;
  renderVisit:(visit:Visit)=>ReactNode;
};

export function CalendarWeekPrint({days,today,perDay,holidaysOn,holidayText,renderVisit}:Props){
  const daily=days.map(day=>perDay.get(day)??[]);
  const holidays=days.map(holidaysOn);
  const holidayRows=Math.max(0,...holidays.map(entries=>entries.length));
  let firstHour=8,lastHour=17;
  for(const visits of daily)for(const visit of visits){
    firstHour=Math.min(firstHour,Number(visit.start_time.slice(0,2)));
    lastHour=Math.max(lastHour,Number(visit.end_time.slice(0,2)));
  }
  const hours=Array.from({length:lastHour-firstHour+1},(_,index)=>firstHour+index);
  return <table className="print-week" aria-label="Visitas por dia e hora de início" style={{'--print-hour-height':`${128/hours.length}mm`} as CSSProperties}>
    <colgroup><col className="print-week-clock"/>{days.map(day=><col key={day}/>)}</colgroup>
    <thead><tr><th scope="col">Hora</th>{days.map(day=><th scope="col" key={day}>
      <span>{dayLabel(day,{weekday:'short'}).replace('.','')}</span>
      <time dateTime={day} aria-current={day===today?'date':undefined}>{day.slice(8)}/{day.slice(5,7)}</time>
    </th>)}</tr></thead>
    <tbody>
      {Array.from({length:holidayRows},(_,index)=><tr className="print-week-holidays" key={'holiday-'+index}>
        <th scope="row">{index===0?'Dia todo':''}</th>
        {holidays.map((entries,i)=><td key={days[i]}>{entries[index]&&<div className="calendar-holiday">{holidayText(entries[index])}</div>}</td>)}
      </tr>)}
      {hours.map(hour=>{
        const hourLabel=String(hour).padStart(2,'0');
        const visitsByDay=daily.map(visits=>visits.filter(v=>v.start_time.startsWith(hourLabel)));
        const rows=Math.max(1,...visitsByDay.map(visits=>visits.length));
        return Array.from({length:rows},(_,index)=><tr className={index===0?'print-hour':'print-hour-continuation'} key={hour+'-'+index}>
          <th scope="row">{hourLabel}:00</th>
          {visitsByDay.map((visits,i)=><td key={days[i]}>{visits[index]&&renderVisit(visits[index])}</td>)}
        </tr>);
      })}
    </tbody>
  </table>;
}
