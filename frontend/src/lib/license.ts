export type LicensePayload = {
  version: 1;
  buyer: `0x${string}`;
  listingId: string;
  purchaseRef: string;
  fileKeyBase64: string;
  licenseKey: string;
  issuedAt: string;
};

export type EncryptedLicense = {
  version: 1;
  buyer: `0x${string}`;
  listingId: string;
  message: string;
  iv: string;
  ciphertext: string;
  issuedAt: string;
};

type SignMessage = (parameters: { message: string }) => Promise<`0x${string}`>;

function storageKey(buyer: `0x${string}`, listingId: string) {
  return `market-source-arc:license:${buyer.toLowerCase()}:${listingId}`;
}

export function createUnlockMessage(buyer: `0x${string}`, listingId: string) {
  return [
    "Market Source Arc unlock",
    `Buyer: ${buyer.toLowerCase()}`,
    `Listing: ${listingId}`,
    "Sign to unlock your buyer-bound encrypted file key. This does not cost gas.",
  ].join("\n");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function deriveKey(signature: `0x${string}`) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export function readEncryptedLicense(buyer: `0x${string}`, listingId: string) {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(storageKey(buyer, listingId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as EncryptedLicense;
  } catch {
    return null;
  }
}

export async function issueEncryptedLicense(
  buyer: `0x${string}`,
  listingId: string,
  purchaseRef: string,
  fileKeyBase64: string,
  message: string,
  signature: `0x${string}`
) {
  const issuedAt = new Date().toISOString();
  const key = await deriveKey(signature);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const random = crypto.getRandomValues(new Uint8Array(24));
  const payload: LicensePayload = {
    version: 1,
    buyer,
    listingId,
    purchaseRef,
    fileKeyBase64,
    licenseKey: `msa_${bytesToBase64(random).replace(/[+/=]/g, "").slice(0, 28)}`,
    issuedAt,
  };
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(payload)))
  );
  const encrypted: EncryptedLicense = {
    version: 1,
    buyer,
    listingId,
    message,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
    issuedAt,
  };
  localStorage.setItem(storageKey(buyer, listingId), JSON.stringify(encrypted));
  return { encrypted, payload };
}

export async function decryptLicense(encrypted: EncryptedLicense, signMessage: SignMessage) {
  const signature = await signMessage({ message: encrypted.message });
  const key = await deriveKey(signature);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(encrypted.iv) },
    key,
    base64ToBytes(encrypted.ciphertext)
  );
  return JSON.parse(new TextDecoder().decode(plaintext)) as LicensePayload;
}

export function licenseHeader(license: LicensePayload) {
  return [
    "Market Source Arc licensed download",
    `Buyer: ${license.buyer.toLowerCase()}`,
    `Listing: ${license.listingId}`,
    `Purchase: ${license.purchaseRef}`,
    `License: ${license.licenseKey}`,
    `Issued: ${license.issuedAt}`,
  ].join("\n");
}
