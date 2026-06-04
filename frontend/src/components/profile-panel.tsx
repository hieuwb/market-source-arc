"use client";

import { Banknote, Download, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { arcExplorerTx, arcTestnet } from "@/lib/arc";
import { formatUsdc18, shortAddress } from "@/lib/format";
import { ipfsToGateway } from "@/lib/ipfs";
import { FileMetadata, Listing, isMarketplaceConfigured, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";
import { SocialConnectPanel } from "@/components/social-connect-panel";

type ProfilePanelProps = {
  listings: Listing[];
  metadataById: Record<string, FileMetadata | null>;
  refreshKey: number;
  onChanged: () => void;
};

export function ProfilePanel({ listings, metadataById, refreshKey, onChanged }: ProfilePanelProps) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { writeContractAsync, isPending } = useWriteContract();
  const [purchasedIds, setPurchasedIds] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | "">("");

  const myListings = useMemo(
    () => listings.filter((listing) => address && listing.seller.toLowerCase() === address.toLowerCase()),
    [address, listings]
  );
  const purchasedListings = useMemo(
    () => listings.filter((listing) => purchasedIds.has(listing.id.toString())),
    [listings, purchasedIds]
  );

  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "withdrawableBalance",
    args: [(address || "0x0000000000000000000000000000000000000000") as `0x${string}`],
    chainId: arcTestnet.id,
    query: {
      enabled: isMarketplaceConfigured() && Boolean(address),
    },
  });

  useEffect(() => {
    if (!address || !publicClient || !isMarketplaceConfigured() || !marketplaceAddress) {
      return;
    }

    let cancelled = false;
    publicClient
      .getContractEvents({
        address: marketplaceAddress,
        abi: marketplaceAbi,
        eventName: "Purchased",
        args: { buyer: address },
        fromBlock: BigInt(0),
      })
      .then((logs) => {
        if (cancelled) return;
        setPurchasedIds(new Set(logs.map((log) => String(log.args.listingId))));
      })
      .catch(() => {
        if (!cancelled) setPurchasedIds(new Set());
      });

    return () => {
      cancelled = true;
    };
  }, [address, publicClient, refreshKey]);

  async function withdraw() {
    setStatus("");
    setError("");
    setTxHash("");

    if (!isMarketplaceConfigured() || !marketplaceAddress || !publicClient) {
      setError("Marketplace is not ready.");
      return;
    }

    try {
      setStatus("Waiting for wallet confirmation...");
      const hash = await writeContractAsync({
        address: marketplaceAddress,
        abi: marketplaceAbi,
        functionName: "withdraw",
        chainId: arcTestnet.id,
      });
      setTxHash(hash);
      setStatus("Waiting for Arc confirmation...");
      await publicClient.waitForTransactionReceipt({ hash });
      setStatus("Withdraw complete.");
      await refetchBalance();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Withdraw failed.");
      setStatus("");
    }
  }

  if (!isConnected) {
    return (
      <div className="profile-grid">
        <section className="panel profile-panel">
          <div className="panel-title">Profile</div>
          <div className="notice">Connect a wallet to view seller balance, created listings, and purchased files.</div>
          <SocialConnectPanel compact />
        </section>
      </div>
    );
  }

  return (
    <div className="profile-grid">
      <section className="panel profile-panel">
        <div className="panel-title">Account</div>
        <p className="hash">{address}</p>
        <p className="muted">Withdrawable seller balance</p>
        <div className="price">{formatUsdc18(balance)} USDC</div>
        {status ? <div className="notice">{status} {txHash ? <a href={arcExplorerTx(txHash)} target="_blank" rel="noreferrer">View tx</a> : null}</div> : null}
        {error ? <div className="notice error">{error}</div> : null}
        <button className="button" type="button" onClick={withdraw} disabled={isPending || !balance || balance === BigInt(0)}>
          <Banknote size={17} />
          Withdraw
        </button>
        <SocialConnectPanel compact />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">Your Activity</div>
            <div className="muted">{shortAddress(address)} on Arc Testnet</div>
          </div>
          <button className="button ghost" type="button" onClick={onChanged}>
            <RefreshCcw size={17} />
            Refresh
          </button>
        </div>
        <div className="form">
          <div className="panel-title">Created Listings</div>
          {myListings.length === 0 ? <div className="notice">No created listings yet.</div> : null}
          {myListings.map((listing) => {
            const metadata = metadataById[listing.id.toString()];
            return (
              <div className="notice" key={listing.id.toString()}>
                <strong>{metadata?.title || `File #${listing.id.toString()}`}</strong>
                <div>{formatUsdc18(listing.price)} USDC · {listing.active ? "Active" : "Inactive"}</div>
              </div>
            );
          })}

          <div className="panel-title">Purchased Files</div>
          {purchasedListings.length === 0 ? <div className="notice">No purchases found for this wallet.</div> : null}
          {purchasedListings.map((listing) => {
            const metadata = metadataById[listing.id.toString()];
            return (
              <a
                className="button secondary"
                key={listing.id.toString()}
                href={metadata?.fileDataUri || ipfsToGateway(listing.fileCid)}
                target="_blank"
                rel="noreferrer"
              >
                <Download size={17} />
                {metadata?.title || `Download #${listing.id.toString()}`}
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
