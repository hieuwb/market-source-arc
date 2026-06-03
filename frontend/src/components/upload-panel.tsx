"use client";

import { UploadCloud } from "lucide-react";
import { FormEvent, useState } from "react";
import { parseEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { arcExplorerTx, arcTestnet } from "@/lib/arc";
import { metadataToDataUri } from "@/lib/ipfs";
import { isMarketplaceConfigured, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";

type UploadPanelProps = {
  onCreated: () => void;
};

const maxInlineFileBytes = 8 * 1024;

async function sha256(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function fileToDataUri(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(new Error("Failed to read file.")));
    reader.readAsDataURL(file);
  });
}

export function UploadPanel({ onCreated }: UploadPanelProps) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { writeContractAsync, isPending } = useWriteContract();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("1");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | "">("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    setError("");
    setTxHash("");

    if (!isConnected || !address) {
      setError("Connect wallet before uploading.");
      return;
    }
    if (!file) {
      setError("Choose a file to list.");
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
    if (file.size > maxInlineFileBytes) {
      setError(`File is too large. Inline listings are limited to ${maxInlineFileBytes / 1024} KB so no storage token is required.`);
      return;
    }

    try {
      setStatus("Encoding small source file inline...");
      const [digestHash, fileDataUri] = await Promise.all([sha256(file), fileToDataUri(file)]);
      const metadata = {
        title: title.trim(),
        description: description.trim(),
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        fileCid: `sha256:${digestHash}`,
        fileDataUri,
        storageMode: "inline-data-uri",
        maxInlineBytes: maxInlineFileBytes,
        sha256: digestHash,
        seller: address,
        createdAt: new Date().toISOString(),
      };
      const metadataUri = metadataToDataUri(metadata);

      setStatus("Creating on-chain listing...");
      const transactionHash = await writeContractAsync({
        address: marketplaceAddress,
        abi: marketplaceAbi,
        functionName: "createListing",
        args: [metadataUri, metadata.fileCid, parseEther(price)],
        chainId: arcTestnet.id,
      });
      setTxHash(transactionHash);
      setStatus("Waiting for Arc confirmation...");
      await publicClient.waitForTransactionReceipt({ hash: transactionHash });
      setStatus("Listing created.");
      setTitle("");
      setDescription("");
      setPrice("1");
      setFile(null);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setStatus("");
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">Upload File</div>
          <div className="muted">Small source files only, inline on-chain metadata, native USDC on Arc Testnet.</div>
        </div>
      </div>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="label">Title</span>
          <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} />
        </label>
        <label className="field">
          <span className="label">Description</span>
          <textarea className="textarea" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} />
        </label>
        <label className="field">
          <span className="label">Price, native USDC 18 decimals</span>
          <input className="input" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" pattern="^[0-9]+(\\.[0-9]+)?$" required />
        </label>
        <label className="field">
          <span className="label">Source file, max {maxInlineFileBytes / 1024} KB</span>
          <input className="input" type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} required />
        </label>

        {status ? <div className="notice">{status} {txHash ? <a href={arcExplorerTx(txHash)} target="_blank" rel="noreferrer">View tx</a> : null}</div> : null}
        {error ? <div className="notice error">{error}</div> : null}

        <button className="button" type="submit" disabled={isPending}>
          <UploadCloud size={17} />
          Create Listing
        </button>
      </form>
    </section>
  );
}
