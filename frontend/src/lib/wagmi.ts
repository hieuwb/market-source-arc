"use client";

import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { arcTestnet } from "@/lib/arc";

export const wagmiConfig = createConfig({
  chains: [arcTestnet],
  connectors: [injected({ target: "metaMask" }), injected()],
  transports: {
    [arcTestnet.id]: http(process.env.NEXT_PUBLIC_ARC_RPC_URL || "https://rpc.testnet.arc.network"),
  },
});
