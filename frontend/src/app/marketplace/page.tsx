import type { Metadata } from "next";
import { MarketplaceApp } from "@/components/marketplace-app";

export const metadata: Metadata = {
  title: "Marketplace | market-source-arc",
  description: "Buy and sell small source files on Arc Testnet.",
};

export default function MarketplacePage() {
  return <MarketplaceApp section="market" />;
}
