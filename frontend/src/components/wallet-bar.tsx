"use client";

import { LogOut, PlugZap, RefreshCcw, Wallet } from "lucide-react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { arcTestnet } from "@/lib/arc";
import { shortAddress } from "@/lib/format";

export function WalletBar() {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const wrongNetwork = isConnected && chainId !== arcTestnet.id;

  return (
    <div className="toolbar">
      {wrongNetwork ? (
        <button
          className="button secondary"
          type="button"
          onClick={() => switchChain({ chainId: arcTestnet.id })}
          disabled={isSwitching}
          title="Switch to Arc Testnet"
        >
          <RefreshCcw size={17} />
          Switch to Arc
        </button>
      ) : null}

      {isConnected ? (
        <>
          <span className="button ghost" title={address}>
            <Wallet size={17} />
            {shortAddress(address)}
          </span>
          <button className="button secondary" type="button" onClick={() => disconnect()} title="Disconnect wallet">
            <LogOut size={17} />
            Disconnect
          </button>
        </>
      ) : (
        <button
          className="button"
          type="button"
          disabled={isPending || connectors.length === 0}
          onClick={() => connect({ connector: connectors[0] })}
          title="Connect wallet"
        >
          <PlugZap size={17} />
          Connect Wallet
        </button>
      )}
    </div>
  );
}
