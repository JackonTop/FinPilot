import type { Metadata } from "next";
import { DashboardView } from "@/components/workspace/dashboard-view";
import { overview } from "@/components/workspace/sections";

export const metadata: Metadata = { title: overview.label };

export default function DashboardPage() {
  return <DashboardView />;
}
