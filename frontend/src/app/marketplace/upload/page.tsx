import type { Metadata } from "next";
import { MarketplaceApp } from "@/components/marketplace-app";

export const metadata: Metadata = {
  title: "Upload | market-source-arc",
  description: "Create a compact source-file listing on Arc Testnet.",
};

export default function UploadPage() {
  return <MarketplaceApp section="upload" />;
}
