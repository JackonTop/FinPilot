"use client";

import Link from "next/link";
import {useSelectedLayoutSegment} from "next/navigation";
import {Ellipsis,Plus} from "lucide-react";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {ledgerHref,useLedger} from "./ledger-provider";
import {overview,sections} from "./sections";
import {TransactionForm} from "./transaction-form";

const groups=[[overview,sections.transactions,sections.goals],[sections.copilot,sections.forecast,sections.simulator]];

export function WorkspaceNavigation(){
  const {mode,entries,ownerId}=useLedger();
  const segment=useSelectedLayoutSegment();
  const menu=useRef<HTMLDetailsElement>(null);
  const currentPath="/"+segment;

  function closeMenu(){
    if(menu.current)menu.current.open=false;
  }

  return <>
    <nav aria-label="Điều hướng chính" className="workspace-nav">
      {groups.map((items,i)=><div key={i} className="nav-group">
        <p className="nav-heading">{i===0?"Tài chính":"Phân tích"}</p>
        <ul>{items.map(({href,label,icon:Icon})=><li key={href}>
          <Link title={label} href={ledgerHref(href,mode)} aria-current={href===currentPath?"page":undefined}>
            <Icon aria-hidden="true" className="size-[18px] shrink-0"/><span>{label}</span>
          </Link>
        </li>)}</ul>
      </div>)}
    </nav>
    <nav aria-label="Điều hướng chính" className="workspace-mobile-nav">
      {groups[0].map(({href,label,icon:Icon})=><Link key={href} className="workspace-mobile-action" href={ledgerHref(href,mode)}
        aria-current={href===currentPath?"page":undefined} onClick={closeMenu}>
        <Icon aria-hidden="true" className="size-[18px]"/>{label}
      </Link>)}
      {mode!=="guest"&&<QuickTransaction key={entries===null?"loading":mode+":"+ownerId} closeMenu={closeMenu}/>}
      <details ref={menu} className="workspace-mobile-more" onKeyDown={event=>{
        if(event.key==="Escape"&&menu.current?.open){
          closeMenu();
          menu.current.querySelector("summary")?.focus();
        }
      }}>
        <summary className="workspace-mobile-action" data-current={groups[1].some(item=>item.href===currentPath)}>
          <Ellipsis aria-hidden="true" className="size-[18px]"/>Khác
        </summary>
        <ul className="workspace-mobile-panel">{groups[1].map(({href,label,icon:Icon})=><li key={href}>
          <Link href={ledgerHref(href,mode)} aria-current={href===currentPath?"page":undefined} onClick={closeMenu}>
            <Icon aria-hidden="true" className="size-[18px]"/>{label}
          </Link>
        </li>)}</ul>
      </details>
    </nav>
  </>;
}

function QuickTransaction({closeMenu}:{closeMenu():void}){
  const ledger=useLedger();
  const [adding,setAdding]=useState(false);
  const [saved,setSaved]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const restoreFocus=useRef(false);

  useLayoutEffect(()=>{
    if(adding||!restoreFocus.current)return;
    restoreFocus.current=false;
    const target=trigger.current?.getClientRects().length?trigger.current:document.getElementById("main-content");
    target?.focus({preventScroll:true});
  },[adding]);

  useEffect(()=>{
    if(!saved)return;
    const timeout=window.setTimeout(()=>setSaved(false),3500);
    return ()=>window.clearTimeout(timeout);
  },[saved]);

  return <>
    <button ref={trigger} type="button" className="workspace-mobile-action workspace-quick-add" disabled={ledger.entries===null||ledger.busy}
      aria-label="Thêm giao dịch nhanh" onClick={()=>{closeMenu();setSaved(false);restoreFocus.current=true;setAdding(true);}}>
      <Plus aria-hidden="true" className="size-[18px]"/>Thêm
    </button>
    <p role="status" className={saved?"workspace-quick-feedback":"sr-only"}>{saved?"Đã thêm giao dịch.":""}</p>
    {adding&&createPortal(<TransactionForm close={()=>setAdding(false)} save={async data=>{
      const result=await ledger.save(data);
      if(result.ok)setSaved(true);
      return result;
    }}/>,document.body)}
  </>;
}
