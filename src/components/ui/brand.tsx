import Link from "next/link";
import Image from "next/image";

export function Brand({compact=false,href="/"}:{compact?:boolean;href?:string}){
  return <Link href={href} aria-label="FinPilot" className="brand">
    <Image src="/brand/finpilot-mark.svg" width={36} height={36} alt="" priority/>
    {!compact&&<span>FinPilot</span>}
  </Link>;
}
