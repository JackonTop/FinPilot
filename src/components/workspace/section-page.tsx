import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { overview, type WorkspaceSection } from "./sections";

export function SectionPage({ section }: { section: WorkspaceSection }) {
  const { icon: Icon, label, description, status } = section;

  return (
    <>
      <header className="mb-7 max-w-xl sm:mb-9">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{label}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      </header>
      <Card className="p-5 sm:p-8">
        <div className="grid size-11 place-items-center rounded-lg bg-accent text-accent-foreground">
          <Icon aria-hidden="true" className="size-5" />
        </div>
        <h2 className="mt-5 text-lg font-semibold">Đang phát triển</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{status}</p>
        <Link
          href={overview.href}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Về tổng quan
        </Link>
      </Card>
    </>
  );
}
