"use client";

import { Download, ShoppingCart } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { arcExplorerAddress, arcExplorerTx, arcTestnet } from "@/lib/arc";
import { formatBytes, formatUsdc18, shortAddress } from "@/lib/format";
import { ipfsToGateway } from "@/lib/ipfs";
import { FileMetadata, Listing, isMarketplaceConfigured, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";

type ListingCardProps = {
  listing: Listing;
  metadata?: FileMetadata | null;
  onChanged: () => void;
};

export function ListingCard({ listing, metadata, onChanged }: ListingCardProps) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { writeContractAsync, isPending } = useWriteContract();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | "">("");
  const buyerAddress = address || "0x0000000000000000000000000000000000000000";
  const isSeller = address?.toLowerCase() === listing.seller.toLowerCase();

  const { data: purchased, refetch } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "hasPurchased",
    args: [listing.id, buyerAddress as `0x${string}`],
    chainId: arcTestnet.id,
    query: {
      enabled: isMarketplaceConfigured() && Boolean(address),
    },
  });

  const canDownload = Boolean(purchased || isSeller);
  const downloadUrl = useMemo(
    () => metadata?.fileDataUri || ipfsToGateway(listing.fileCid),
    [listing.fileCid, metadata?.fileDataUri]
  );

  async function buyListing() {
    setError("");
    setStatus("");
    setTxHash("");

    if (!isConnected) {
      setError("Connect wallet before buying.");
      return;
    }
    if (!isMarketplaceConfigured() || !marketplaceAddress) {
      setError("Marketplace address is not configured.");
      return;
    }
    if (!publicClient) {
      setError("Arc RPC client is not ready.");
      return;
    }

    try {
      setStatus("Waiting for wallet confirmation...");
      const hash = await writeContractAsync({
        address: marketplaceAddress,
        abi: marketplaceAbi,
        functionName: "buy",
        args: [listing.id],
        value: listing.price,
        chainId: arcTestnet.id,
      });
      setTxHash(hash);
      setStatus("Waiting for Arc confirmation...");
      await publicClient.waitForTransactionReceipt({ hash });
      setStatus("Purchase confirmed.");
      await refetch();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purchase failed.");
      setStatus("");
    }
  }

  return (
    <article className="listing-card">
      <div>
        <h3 className="listing-title">{metadata?.title || `File #${listing.id.toString()}`}</h3>
        <div className="listing-description">{metadata?.description || "Small source file listed on Arc Testnet."}</div>
      </div>

      <div className="listing-meta">
        <span>Seller: <a href={arcExplorerAddress(listing.seller)} target="_blank" rel="noreferrer">{shortAddress(listing.seller)}</a></span>
        <span>File: {metadata?.fileName || listing.fileCid}</span>
        {metadata ? <span>Size: {formatBytes(metadata.size)}</span> : null}
        <span className="hash">Hash: {metadata?.sha256 || listing.fileCid}</span>
      </div>

      {status ? <div className="notice">{status} {txHash ? <a href={arcExplorerTx(txHash)} target="_blank" rel="noreferrer">View tx</a> : null}</div> : null}
      {error ? <div className="notice error">{error}</div> : null}

      <div className="listing-footer">
        <span className="price">{formatUsdc18(listing.price)} USDC</span>
        {canDownload ? (
          <a className="button secondary" href={downloadUrl} target="_blank" rel="noreferrer" title="Download from IPFS gateway">
            <Download size={17} />
            Download
          </a>
        ) : (
          <button className="button" type="button" onClick={buyListing} disabled={!listing.active || isPending} title="Buy file">
            <ShoppingCart size={17} />
            Buy
          </button>
        )}
      </div>
    </article>
  );
}
