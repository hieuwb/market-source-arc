import {
  createUnlockMessage,
  decryptLicense,
  issueEncryptedLicense,
  readEncryptedLicense,
  type LicensePayload,
} from "@/lib/license";

type SignMessage = (parameters: { message: string }) => Promise<`0x${string}`>;

export async function unlockLicenseKey(
  buyer: `0x${string}`,
  listingId: string,
  purchaseRef: string,
  signMessage: SignMessage
) {
  const cached = readEncryptedLicense(buyer, listingId);
  if (cached) {
    try {
      return await decryptLicense(cached, signMessage);
    } catch {
      localStorage.removeItem(`market-source-arc:license:${buyer.toLowerCase()}:${listingId}`);
    }
  }

  const message = createUnlockMessage(buyer, listingId);
  const signature = await signMessage({ message });
  const response = await fetch("/api/storage/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ buyer, listingId, message, signature }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "Failed to unlock encrypted file key.");
  }
  const body = (await response.json()) as { fileKeyBase64: string };
  return (await issueEncryptedLicense(buyer, listingId, purchaseRef, body.fileKeyBase64, message, signature)).payload;
}

export async function requestEncryptedFile(
  buyer: `0x${string}`,
  listingId: string,
  purchaseRef: string,
  signMessage: SignMessage
): Promise<{ license: LicensePayload; encryptedBuffer: ArrayBuffer }> {
  const message = createUnlockMessage(buyer, listingId);
  const signature = await signMessage({ message });
  const response = await fetch("/api/storage/file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ buyer, listingId, message, signature }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "Failed to fetch encrypted file.");
  }
  const fileKeyBase64 = response.headers.get("x-file-key-base64");
  if (!fileKeyBase64) throw new Error("Encrypted file key was not returned.");
  const issued = await issueEncryptedLicense(buyer, listingId, purchaseRef, fileKeyBase64, message, signature);
  return { license: issued.payload, encryptedBuffer: await response.arrayBuffer() };
}
