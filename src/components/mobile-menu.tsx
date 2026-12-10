'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Menu,X} from 'lucide-react';

export function MobileMenu({children}:{children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  useEffect(()=>{
    const desktop=window.matchMedia('(min-width:901px)');
    const closeOnDesktop=()=>{if(desktop.matches)dialog.current?.close();};
    desktop.addEventListener('change',closeOnDesktop);
    return ()=>desktop.removeEventListener('change',closeOnDesktop);
  },[]);

  return <>
    <button ref={toggle} type="button" className="btn btn-ghost" aria-haspopup="dialog" aria-expanded={open} aria-controls="mobile-menu" onClick={()=>{dialog.current?.showModal();setOpen(true);}}><Menu size={19}/>Menu</button>
    <dialog id="mobile-menu" ref={dialog} className="mobile-menu-dialog" aria-labelledby="mobile-menu-title" onClose={()=>{setOpen(false);toggle.current?.focus({preventScroll:true});}} onClick={event=>{
      if(event.target instanceof Element && event.target.closest('a'))dialog.current?.close();
    }}>
      <header><h2 id="mobile-menu-title">Menu principal</h2><button type="button" className="btn btn-ghost" aria-label="Fechar menu" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
      {children}
    </dialog>
  </>;
}
