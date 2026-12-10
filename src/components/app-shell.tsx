import Link from 'next/link';
import {
  Building2,
  CalendarDays,
  CircleHelp,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Layers3,
  LayoutDashboard,
  LogOut,
  MapPin,
  TriangleAlert,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Brand } from './brand';
import { MobileMenu } from './mobile-menu';
import type { SessionUser } from '@/lib/auth';
import { roleLabel } from '@/lib/utils';

type NavLink = { id:string; href:string; icon:LucideIcon; label:string };

export function AppShell({user,children,active='reports'}:{user:SessionUser;children:React.ReactNode;active?:string}) {
  const links:NavLink[] = [
    {id:'units',href:'/unidades',icon:MapPin,label:'Unidades'},
    {id:'calendar',href:'/calendario',icon:CalendarDays,label:'Calendário de Visitas'},
    {id:'reports',href:'/relatorios',icon:FileText,label:user.role==='INSPECTOR'?'Meus relatórios':'Relatórios Recebidos'},
  ];
  if (user.role !== 'INSPECTOR') {
    links.push({id:'sent',href:'/relatorios-enviados',icon:FileText,label:'Relatórios Enviados'},{id:'monthly',href:'/relatorios-mensais',icon:LayoutDashboard,label:'Relatórios Mensais'},{id:'plans',href:'/planos-de-acao',icon:ClipboardCheck,label:'Planos de Ação'});
    links.push({id:'users',href:'/usuarios',icon:Users,label:'Usuários'});
  }
  if (user.role === 'SUPER_ADMIN') {
    links.push(
      {id:'companies',href:'/empresas',icon:Building2,label:'Empresas'},
      {id:'templates',href:'/modelos',icon:Layers3,label:'Modelos'},
      {id:'projects',href:'/projetos',icon:FolderKanban,label:'Projetos'},
      {id:'inspections',href:'/inspecoes',icon:ClipboardCheck,label:'Inspeções'},
      {id:'nc',href:'/nao-conformidades',icon:TriangleAlert,label:'Não conformidades'},
    );
  }

  const navigation=links.map(({id,href,icon:Icon,label})=><Link key={id} href={href} aria-current={active===id?'page':undefined} className={active===id?'active':''}><Icon size={17}/>{label}</Link>);
  const help=<Link className={active==='help'?'active':''} aria-current={active==='help'?'page':undefined} href="/ajuda"><CircleHelp size={17}/>Central de ajuda</Link>;
  const account=<div className="side-user"><b>{user.name}</b><div className="muted">{roleLabel(user.role)}</div><form action="/api/auth/logout" method="post"><button className="btn btn-ghost" style={{width:'100%',marginTop:12}}><LogOut size={14}/>Sair</button></form></div>;
  const shortcuts:Record<string,string>={units:'Unidades',calendar:'Calendário',reports:'Relatórios',sent:'Enviados',monthly:'Mensais',plans:'Planos'};
  return <div className="shell">
    <aside className="sidebar">
      <Brand/>
      <nav className="nav">{navigation}</nav>
      <nav className="nav" style={{marginTop:'auto'}}>{help}</nav>
      {account}
    </aside>
    <div className="mobile-bar"><Brand/><MobileMenu><nav className="nav" aria-label="Todos os módulos">{navigation}{help}</nav>{account}</MobileMenu></div>
    <main className="content">{children}</main>
    <nav className={user.role==='INSPECTOR'?'mobile-nav mobile-nav-rt':'mobile-nav'} aria-label="Navegação principal no celular">
      {links.filter(link=>link.id in shortcuts).map(({id,href,icon:Icon})=><Link key={id} className={active===id?'active':''} aria-current={active===id?'page':undefined} href={href}><Icon size={19}/>{shortcuts[id]}</Link>)}
    </nav>
  </div>;
}
