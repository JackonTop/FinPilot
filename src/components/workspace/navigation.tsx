"use client";

import Link from "next/link";
import {useSelectedLayoutSegment} from "next/navigation";
import {Menu} from "lucide-react";
import {useRef} from "react";
import {ledgerHref,useLedger} from "./ledger-provider";
import {overview,sections} from "./sections";

const groups=[[overview,sections.transactions,sections.goals],[sections.copilot,sections.forecast,sections.simulator]];

export function WorkspaceNavigation(){
  const {mode}=useLedger();
  const segment=useSelectedLayoutSegment();
  const menu=useRef<HTMLDetailsElement>(null);
  const current=groups.flat().find(item=>item.href==="/"+segment);
  return <details ref={menu} className="workspace-menu" onKeyDown={e=>{if(e.key==="Escape"&&menu.current?.open){menu.current.open=false;menu.current.querySelector("summary")?.focus();}}}>
    <summary className="mobile-menu-trigger"><Menu aria-hidden="true" className="size-5"/><span className="sr-only">Điều hướng chính</span><span>{current?.label}</span></summary>
    <nav aria-label="Điều hướng chính" className="workspace-nav">
      {groups.map((items,i)=><div key={i} className="nav-group">
        <p className="nav-heading">{i===0?"Tài chính":"Phân tích"}</p>
        <ul>{items.map(({href,label,icon:Icon})=><li key={href}>
          <Link title={label} href={ledgerHref(href,mode)} aria-current={href==="/"+segment?"page":undefined} onClick={()=>{if(menu.current)menu.current.open=false;}}>
            <Icon aria-hidden="true" className="size-[18px] shrink-0"/><span>{label}</span>
          </Link>
        </li>)}</ul>
      </div>)}
    </nav>
  </details>;
}
