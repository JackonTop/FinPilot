import {ArrowDownLeft,ArrowUpRight,Pencil,Trash2} from "lucide-react";
import {categoryLabels,formatDate,formatVnd,type Transaction} from "@/lib/finance/transactions";

export function TransactionList({entries,edit,remove,disabled,lockedOpening=true}:{
  entries:readonly Transaction[];
  edit?:(entry:Transaction)=>void;
  remove?:(entry:Transaction)=>void;
  disabled?:boolean;
  lockedOpening?:boolean;
}){
  const managed=Boolean(edit||remove);
  return <div className={managed?"transaction-register":"transaction-recent"}>
    <table aria-label={managed?"Sổ giao dịch":"Giao dịch gần đây"} className="w-full table-fixed text-sm">
      <thead className={managed?"ledger-table-head":"sr-only"}>
        <tr><th scope="col">Nội dung</th><th scope="col">Danh mục</th><th scope="col">Ngày</th><th scope="col">Số tiền</th>{managed&&<th scope="col"><span className="sr-only">Thao tác</span></th>}</tr>
      </thead>
      <tbody>
        {entries.map(entry=>{
          const income=entry.direction==="income";
          const Icon=income?ArrowDownLeft:ArrowUpRight;
          const category=entry.openingBalance?"Số dư đầu kỳ":categoryLabels[entry.category];
          const name=entry.description||category;
          return <tr key={entry.id} className="ledger-row">
            <th scope="row" className="ledger-name">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className={"grid size-9 shrink-0 place-items-center rounded-lg "+(income?"bg-accent text-primary":"bg-muted text-warning")}><Icon aria-hidden="true" className="size-4"/></span>
                <div className="min-w-0">
                  <p className="break-words font-medium">{name}</p>
                  <p className="ledger-inline-meta mt-1 text-xs text-muted-foreground">{category} · <time dateTime={entry.date}>{formatDate(entry.date)}</time></p>
                </div>
              </div>
            </th>
            <td className="ledger-category"><span className="text-muted-foreground">{category}</span></td>
            <td className="ledger-date"><time dateTime={entry.date} className="text-muted-foreground tabular-nums">{formatDate(entry.date)}</time></td>
            <td className={"ledger-amount metric-value font-semibold "+(income?"text-primary":"")}>{income?"+":"−"}{formatVnd(entry.amountVnd)}</td>
            {managed&&<td className="ledger-actions"><div className="flex justify-end">
              {edit&&(!entry.openingBalance||!lockedOpening)&&<button type="button" aria-label={"Sửa "+name} disabled={disabled} className="grid size-11 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50" onClick={()=>edit(entry)}><Pencil aria-hidden="true" className="size-4"/></button>}
              {remove&&(!entry.openingBalance||!lockedOpening)&&<button type="button" aria-label={"Xóa "+name} disabled={disabled} className="grid size-11 cursor-pointer place-items-center rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-50" onClick={()=>remove(entry)}><Trash2 aria-hidden="true" className="size-4"/></button>}
            </div></td>}
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
