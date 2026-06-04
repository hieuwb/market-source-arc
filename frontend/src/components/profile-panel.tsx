"use client";

import { Banknote, Download, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useSignMessage, useWriteContract } from "wagmi";
import { arcExplorerTx, arcTestnet } from "@/lib/arc";
import { downloadEncryptedFile, downloadInlineFile, externalFileUrl, hasInlineDownload } from "@/lib/download";
import { formatUsdc18, shortAddress } from "@/lib/format";
import { licenseHeader } from "@/lib/license";
import { FileMetadata, Listing, isMarketplaceConfigured, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";
import { requestEncryptedFile } from "@/lib/unlock-client";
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
  const { signMessageAsync } = useSignMessage();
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
  const { data: withdrawFeeBps } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "withdrawFeeBps",
    chainId: arcTestnet.id,
    query: {
      enabled: isMarketplaceConfigured(),
    },
  });
  const netWithdrawAmount =
    balance && withdrawFeeBps !== undefined ? balance - (balance * withdrawFeeBps) / BigInt(10_000) : balance;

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

  async function downloadPurchasedFile(listing: Listing, metadata: FileMetadata | null | undefined, fallbackDownloadUrl: string) {
    setError("");
    setStatus("");
    try {
      if (metadata?.storageMode === "encrypted-blob") {
        if (!address) throw new Error("Connect wallet before downloading.");
        setStatus("Unlocking buyer license...");
        const { license, encryptedBuffer } = await requestEncryptedFile(address, listing.id.toString(), "on-chain-purchase", signMessageAsync);
        setStatus("Decrypting file in browser...");
        await downloadEncryptedFile(metadata, license.fileKeyBase64, licenseHeader(license), encryptedBuffer);
        setStatus("Download ready.");
        return;
      }
      if (metadata?.fileDataUri) {
        downloadInlineFile(metadata);
        return;
      }
      if (fallbackDownloadUrl) {
        window.open(fallbackDownloadUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Download failed.");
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
        <p className="muted">Withdrawable seller balance before withdrawal fee</p>
        <div className="price">{formatUsdc18(balance)} USDC</div>
        <p className="muted">
          Estimated wallet payout after {Number(withdrawFeeBps || BigInt(0)) / 100}% withdraw fee:{" "}
          <strong>{formatUsdc18(netWithdrawAmount)} USDC</strong>
        </p>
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
            const fallbackDownloadUrl = externalFileUrl(listing.fileCid);
            const fileReady = hasInlineDownload(metadata) || Boolean(fallbackDownloadUrl);
            const downloadTitle = metadata?.title || `Download #${listing.id.toString()}`;
            return (
              <button
                className="button secondary"
                key={listing.id.toString()}
                type="button"
                disabled={!fileReady}
                onClick={() => downloadPurchasedFile(listing, metadata, fallbackDownloadUrl)}
              >
                <Download size={17} />
                {fileReady ? downloadTitle : "Loading file"}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
