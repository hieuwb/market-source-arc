"use client";

import { Download, ShoppingCart } from "lucide-react";
import { useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { arcExplorerAddress, arcExplorerTx, arcTestnet } from "@/lib/arc";
import { downloadEncryptedFile, downloadInlineFile, externalFileUrl, hasInlineDownload } from "@/lib/download";
import { formatBytes, formatUsdc18, shortAddress } from "@/lib/format";
import { licenseHeader } from "@/lib/license";
import { FileMetadata, Listing, isMarketplaceConfigured, listingCategoryLabel, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";
import { requestEncryptedFile, unlockLicenseKey } from "@/lib/unlock-client";

type ListingCardProps = {
  listing: Listing;
  metadata?: FileMetadata | null;
  onChanged: () => void;
};

export function ListingCard({ listing, metadata, onChanged }: ListingCardProps) {
  const { address, chainId, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { writeContractAsync, isPending } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | "">("");
  const buyerAddress = address || "0x0000000000000000000000000000000000000000";
  const isSeller = address?.toLowerCase() === listing.seller.toLowerCase();
  const wrongNetwork = isConnected && chainId !== arcTestnet.id;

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
  const fallbackDownloadUrl = useMemo(() => externalFileUrl(listing.fileCid), [listing.fileCid]);
  const fileReady = hasInlineDownload(metadata) || Boolean(fallbackDownloadUrl);

  async function switchToArc() {
    setError("");
    setStatus("Switching to Arc Testnet...");
    try {
      await switchChainAsync({ chainId: arcTestnet.id });
      setStatus("Arc Testnet selected. You can buy now.");
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Network switch failed.");
    }
  }

  async function unlockFileKey(purchaseRef: string) {
    if (!address) throw new Error("Connect wallet before unlocking the file.");
    return unlockLicenseKey(address, listing.id.toString(), purchaseRef, signMessageAsync);
  }

  async function downloadFile() {
    setError("");
    setStatus("");

    try {
      if (metadata?.storageMode === "encrypted-blob") {
        if (!address) throw new Error("Connect wallet before downloading.");
        setStatus("Unlocking buyer license...");
        const { license, encryptedBuffer } = await requestEncryptedFile(address, listing.id.toString(), txHash || "on-chain-purchase", signMessageAsync);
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
        return;
      }
      setError("File payload is not available yet. Refresh the marketplace after metadata finishes loading.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    }
  }

  async function buyListing() {
    setError("");
    setStatus("");
    setTxHash("");

    if (!isConnected) {
      setError("Connect wallet before buying.");
      return;
    }
    if (wrongNetwork) {
      await switchToArc();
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
      setStatus("Purchase confirmed. Unlocking encrypted license...");
      await refetch();
      onChanged();
      if (metadata?.storageMode === "encrypted-blob") {
        await unlockFileKey(hash);
        setStatus("Purchase confirmed. Buyer-bound license key saved.");
      } else {
        setStatus("Purchase confirmed.");
      }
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
        <span className="category-tag">{listingCategoryLabel(metadata?.category)}</span>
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
          <button className="button secondary" type="button" onClick={downloadFile} disabled={!fileReady} title={fileReady ? "Download source file" : "File metadata is still loading"}>
            <Download size={17} />
            {fileReady ? "Download" : "Loading file"}
          </button>
        ) : wrongNetwork ? (
          <button className="button" type="button" onClick={switchToArc} disabled={isSwitching} title="Switch to Arc Testnet">
            <ShoppingCart size={17} />
            Switch to Arc
          </button>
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
