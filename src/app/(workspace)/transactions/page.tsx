import type { Metadata } from "next";
import { TransactionsView } from "@/components/workspace/transactions-view";

export const metadata: Metadata = { title: "Giao dịch" };

export default function TransactionsPage() {
  return <TransactionsView />;
}
