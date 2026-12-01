import Link from "next/link";
import { overview } from "@/components/workspace/sections";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">Không tìm thấy trang</h1>
      <Link
        href={overview.href}
        className="mt-4 inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Về tổng quan
      </Link>
    </main>
  );
}
