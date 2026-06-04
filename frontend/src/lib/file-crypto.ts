export const maxEncryptedUploadBytes = 5 * 1024 * 1024;

export function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

export function base64ToBytes(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

export async function sha256Hex(input: ArrayBuffer | Uint8Array) {
  let source: ArrayBuffer;
  if (input instanceof Uint8Array) {
    source = new ArrayBuffer(input.byteLength);
    new Uint8Array(source).set(input);
  } else {
    source = input;
  }
  const digest = await crypto.subtle.digest("SHA-256", source);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function encryptFileForStorage(file: File) {
  const plainBytes = new Uint8Array(await file.arrayBuffer());
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["encrypt"]);
  const encryptedBytes = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes));

  return {
    encryptedBlob: new Blob([encryptedBytes], { type: "application/octet-stream" }),
    encryptedHash: await sha256Hex(encryptedBytes),
    fileHash: await sha256Hex(plainBytes),
    fileKeyBase64: bytesToBase64(keyBytes),
    ivBase64: bytesToBase64(iv),
  };
}

export async function decryptStoredFile(encryptedBytes: ArrayBuffer, fileKeyBase64: string, ivBase64: string) {
  const key = await crypto.subtle.importKey("raw", base64ToBytes(fileKeyBase64), "AES-GCM", false, ["decrypt"]);
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(ivBase64) }, key, encryptedBytes);
}
