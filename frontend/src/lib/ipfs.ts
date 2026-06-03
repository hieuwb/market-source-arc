export const ipfsGateway = process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs/";

export function ipfsUri(cid: string) {
  return `ipfs://${cid}`;
}

export function ipfsToGateway(uriOrCid: string) {
  if (uriOrCid.startsWith("data:") || uriOrCid.startsWith("http://") || uriOrCid.startsWith("https://")) {
    return uriOrCid;
  }
  const cid = uriOrCid.startsWith("ipfs://") ? uriOrCid.slice("ipfs://".length) : uriOrCid;
  return `${ipfsGateway.replace(/\/$/, "")}/${cid}`;
}

export async function readJsonUri<T>(uriOrCid: string): Promise<T> {
  if (uriOrCid.startsWith("data:application/json")) {
    const comma = uriOrCid.indexOf(",");
    const meta = uriOrCid.slice(0, comma);
    const payload = uriOrCid.slice(comma + 1);
    const json = meta.includes(";base64")
      ? new TextDecoder().decode(Uint8Array.from(atob(payload), (char) => char.charCodeAt(0)))
      : decodeURIComponent(payload);
    return JSON.parse(json) as T;
  }

  const response = await fetch(ipfsToGateway(uriOrCid));
  if (!response.ok) throw new Error("metadata fetch failed");
  return (await response.json()) as T;
}

export function metadataToDataUri(metadata: unknown) {
  const json = JSON.stringify(metadata);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return `data:application/json;base64,${btoa(binary)}`;
}
