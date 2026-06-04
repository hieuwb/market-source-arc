"use client";

import { upload } from "@vercel/blob/client";
import { UploadCloud } from "lucide-react";
import { FormEvent, useState } from "react";
import { parseEther } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { arcExplorerTx, arcTestnet } from "@/lib/arc";
import { encryptFileForStorage, maxEncryptedUploadBytes } from "@/lib/file-crypto";
import { metadataToDataUri } from "@/lib/ipfs";
import { ListingCategory, isMarketplaceConfigured, listingCategories, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";

type UploadPanelProps = {
  onCreated: () => void;
};

function safeBlobFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "source-file";
}

export function UploadPanel({ onCreated }: UploadPanelProps) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { writeContractAsync, isPending } = useWriteContract();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ListingCategory>("source");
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
    if (file.size > maxEncryptedUploadBytes) {
      setError(`File is too large. Encrypted off-chain listings are limited to ${maxEncryptedUploadBytes / 1024 / 1024} MB.`);
      return;
    }

    try {
      const uploadId = crypto.randomUUID();
      setStatus("Encrypting file locally...");
      const encrypted = await encryptFileForStorage(file);
      setStatus("Uploading encrypted file to off-chain storage...");
      const encryptedBlob = await upload(`encrypted/${uploadId}/${safeBlobFileName(file.name)}.bin`, encrypted.encryptedBlob, {
        access: "private",
        contentType: "application/octet-stream",
        handleUploadUrl: "/api/storage/upload",
      });
      setStatus("Storing private file key...");
      const keyResponse = await fetch("/api/storage/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId,
          fileKeyBase64: encrypted.fileKeyBase64,
          fileHash: encrypted.fileHash,
          encryptedFileHash: encrypted.encryptedHash,
          encryptedFileUrl: encryptedBlob.url,
          encryptedFilePathname: encryptedBlob.pathname,
          size: file.size,
        }),
      });
      if (!keyResponse.ok) {
        const body = (await keyResponse.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "Failed to store encrypted file key.");
      }

      const metadata = {
        title: title.trim(),
        description: description.trim(),
        category,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        fileHash: encrypted.fileHash,
        fileCid: `sha256:${encrypted.fileHash}`,
        encryptedFileHash: encrypted.encryptedHash,
        encryptedFileUrl: encryptedBlob.url,
        encryptedFilePathname: encryptedBlob.pathname,
        uploadId,
        encryption: {
          algorithm: "AES-GCM",
          iv: encrypted.ivBase64,
        },
        storageMode: "encrypted-blob",
        maxEncryptedBytes: maxEncryptedUploadBytes,
        sha256: encrypted.fileHash,
        seller: address,
        createdAt: new Date().toISOString(),
      };
      const metadataUri = metadataToDataUri(metadata);

      setStatus("Creating on-chain listing with file hash...");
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
      setCategory("source");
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
          <div className="muted">Encrypted off-chain files up to 5 MB, compact on-chain metadata, native USDC on Arc Testnet.</div>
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
          <span className="label">Category</span>
          <select className="input" value={category} onChange={(event) => setCategory(event.target.value as ListingCategory)}>
            {listingCategories.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Price, native USDC 18 decimals</span>
          <input className="input" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" pattern="^[0-9]+(\\.[0-9]+)?$" required />
        </label>
        <label className="field">
          <span className="label">Source file, max {maxEncryptedUploadBytes / 1024 / 1024} MB</span>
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
