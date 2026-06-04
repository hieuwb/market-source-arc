import type { FileMetadata } from "@/lib/marketplace";
import { decryptStoredFile } from "@/lib/file-crypto";
import { ipfsToGateway } from "@/lib/ipfs";

export function hasInlineDownload(metadata?: FileMetadata | null) {
  return Boolean(metadata?.fileDataUri || (metadata?.storageMode === "encrypted-blob" && metadata.encryptedFileUrl && metadata.encryption?.iv));
}

export function externalFileUrl(fileRef: string) {
  if (!fileRef || fileRef.startsWith("sha256:")) return "";
  return ipfsToGateway(fileRef);
}

export function downloadInlineFile(metadata: FileMetadata) {
  if (!metadata.fileDataUri) {
    throw new Error("This listing does not include an inline downloadable file.");
  }

  const comma = metadata.fileDataUri.indexOf(",");
  if (comma === -1) {
    throw new Error("The file payload is malformed.");
  }

  const header = metadata.fileDataUri.slice(0, comma);
  const payload = metadata.fileDataUri.slice(comma + 1);
  const mimeType = header.match(/^data:([^;,]+)/)?.[1] || metadata.mimeType || "application/octet-stream";
  const bytes = header.includes(";base64")
    ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload));
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = metadata.fileName || "market-source-file";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function isTextLike(metadata: FileMetadata) {
  const mimeType = metadata.mimeType || "";
  return (
    mimeType.startsWith("text/") ||
    mimeType.includes("json") ||
    mimeType.includes("javascript") ||
    mimeType.includes("typescript") ||
    /\.(txt|md|json|js|jsx|ts|tsx|py|sol|rs|go|java|c|cpp|h|css|html|xml|yaml|yml|sh|ps1)$/i.test(metadata.fileName)
  );
}

export async function downloadEncryptedFile(
  metadata: FileMetadata,
  fileKeyBase64: string,
  licenseText: string,
  encryptedBuffer?: ArrayBuffer
) {
  if (!metadata.encryptedFileUrl || !metadata.encryption?.iv) {
    throw new Error("Encrypted file metadata is missing.");
  }

  let ciphertext = encryptedBuffer;
  if (!ciphertext) {
    const response = await fetch(metadata.encryptedFileUrl);
    if (!response.ok) throw new Error("Encrypted file download failed.");
    ciphertext = await response.arrayBuffer();
  }
  const plainBuffer = await decryptStoredFile(ciphertext, fileKeyBase64, metadata.encryption.iv);
  let output: BlobPart = plainBuffer;

  if (isTextLike(metadata)) {
    const text = new TextDecoder().decode(plainBuffer);
    output = `/*\n${licenseText}\n*/\n\n${text}`;
  }

  const blob = new Blob([output], { type: metadata.mimeType || "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = metadata.fileName || "market-source-file";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
