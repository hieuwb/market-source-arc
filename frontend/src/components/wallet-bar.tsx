"use client";

import { CheckCircle2, ChevronDown, Copy, LogOut, PlugZap, RefreshCcw, Wallet, Wifi } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { arcExplorerAddress, arcTestnet } from "@/lib/arc";
import { formatUsdc18, shortAddress } from "@/lib/format";

export function WalletBar() {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const wrongNetwork = isConnected && chainId !== arcTestnet.id;
  const availableConnectors = useMemo(
    () => connectors.filter((connector, index, all) => all.findIndex((item) => item.name === connector.name) === index),
    [connectors]
  );
  const { data: balance } = useBalance({
    address,
    chainId: arcTestnet.id,
    query: {
      enabled: Boolean(address),
    },
  });

  async function copyAddress() {
    if (address) await navigator.clipboard.writeText(address);
  }

  return (
    <div className="wallet-shell">
      {wrongNetwork ? (
        <button
          className="button wallet-warning"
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
        <div className="wallet-connected">
          <button className="wallet-account" type="button" onClick={() => setOpen((value) => !value)} title={address}>
            <span className="wallet-orb" />
            <span>
              <strong>{shortAddress(address)}</strong>
              <small>{wrongNetwork ? "Wrong network" : `${formatUsdc18(balance?.value)} USDC`}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          {open ? (
            <div className="wallet-menu">
              <div className="wallet-menu-status">
                <CheckCircle2 size={17} />
                <span>{wrongNetwork ? "Switch to Arc Testnet" : "Arc Testnet connected"}</span>
              </div>
              <a href={address ? arcExplorerAddress(address) : "#"} target="_blank" rel="noreferrer">
                <Wifi size={16} />
                View on Arcscan
              </a>
              <button type="button" onClick={copyAddress}>
                <Copy size={16} />
                Copy address
              </button>
              <button type="button" onClick={() => disconnect()}>
                <LogOut size={16} />
                Disconnect
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="wallet-connect">
          <button className="button wallet-primary" type="button" onClick={() => setOpen((value) => !value)} title="Connect wallet">
            <PlugZap size={17} />
            Connect Wallet
            <ChevronDown size={16} />
          </button>
          {open ? (
            <div className="wallet-menu connector-menu">
              {availableConnectors.length === 0 ? <div className="wallet-empty">No wallet connector found</div> : null}
              {availableConnectors.map((connector) => (
                <button
                  key={connector.uid}
                  type="button"
                  disabled={isPending}
                  onClick={() => connect({ connector })}
                >
                  <Wallet size={16} />
                  {isPending ? "Connecting..." : connector.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
