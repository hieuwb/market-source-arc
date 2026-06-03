import type { Metadata } from "next";
import { ThreeDashboard } from "@/components/three-dashboard";

export const metadata: Metadata = {
  title: "Dashboard | market-source-arc",
  description: "3D project dashboard for market-source-arc.",
};

export default function DashboardPage() {
  return <ThreeDashboard />;
}
