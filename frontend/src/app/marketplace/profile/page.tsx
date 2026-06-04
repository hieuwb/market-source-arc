import type { Metadata } from "next";
import { MarketplaceApp } from "@/components/marketplace-app";

export const metadata: Metadata = {
  title: "Profile | market-source-arc",
  description: "Manage wallet activity, social identity, purchases, and seller balance.",
};

export default function ProfilePage() {
  return <MarketplaceApp section="profile" />;
}
