import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { createPublicClient, http, verifyMessage } from "viem";
import { arcTestnet } from "@/lib/arc";
import { marketplaceAbi, marketplaceAddress, type FileMetadata } from "@/lib/marketplace";

export const runtime = "nodejs";

type FileRequestBody = {
  buyer: `0x${string}`;
  listingId: string;
  message: string;
  signature: `0x${string}`;
};

async function readJsonUri<T>(uriOrCid: string): Promise<T> {
  if (uriOrCid.startsWith("data:application/json")) {
    const comma = uriOrCid.indexOf(",");
    const meta = uriOrCid.slice(0, comma);
    const payload = uriOrCid.slice(comma + 1);
    const json = meta.includes(";base64")
      ? new TextDecoder().decode(Uint8Array.from(atob(payload), (char) => char.charCodeAt(0)))
      : decodeURIComponent(payload);
    return JSON.parse(json) as T;
  }

  const response = await fetch(uriOrCid);
  if (!response.ok) throw new Error("Metadata fetch failed.");
  return (await response.json()) as T;
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

async function authorize(body: FileRequestBody) {
  if (!marketplaceAddress) throw new Error("Marketplace address is not configured.");

  const verified = await verifyMessage({
    address: body.buyer,
    message: body.message,
    signature: body.signature,
  });
  if (!verified) throw new Error("Wallet signature is invalid.");

  const client = createPublicClient({
    chain: arcTestnet,
    transport: http(process.env.NEXT_PUBLIC_ARC_RPC_URL || arcTestnet.rpcUrls.default.http[0]),
  });
  const listing = await client.readContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "getListing",
    args: [BigInt(body.listingId)],
  });
  const hasPurchased = await client.readContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "hasPurchased",
    args: [BigInt(body.listingId), body.buyer],
  });
  const seller = listing.seller.toLowerCase() === body.buyer.toLowerCase();
  if (!hasPurchased && !seller) throw new Error("This wallet has not purchased the listing.");

  const metadata = await readJsonUri<FileMetadata>(listing.metadataURI);
  if (metadata.storageMode !== "encrypted-blob" || !metadata.uploadId || !metadata.encryptedFilePathname) {
    throw new Error("This listing is not an encrypted off-chain file.");
  }
  return metadata;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FileRequestBody;
    if (!body.buyer || !body.listingId || !body.message || !body.signature) {
      return NextResponse.json({ error: "Missing file request fields." }, { status: 400 });
    }

    const metadata = await authorize(body);
    const keyBlob = await get(`keys/${metadata.uploadId}.json`, { access: "private", useCache: false });
    if (!keyBlob || keyBlob.statusCode !== 200 || !keyBlob.stream) {
      return NextResponse.json({ error: "Encrypted file key was not found." }, { status: 404 });
    }
    const keyRecord = JSON.parse(await streamToText(keyBlob.stream)) as { fileKeyBase64: string };
    const encryptedFilePathname = metadata.encryptedFilePathname;
    if (!encryptedFilePathname) {
      return NextResponse.json({ error: "Encrypted file path is missing." }, { status: 400 });
    }
    const encryptedBlob = await get(encryptedFilePathname, { access: "private", useCache: false });
    if (!encryptedBlob || encryptedBlob.statusCode !== 200 || !encryptedBlob.stream) {
      return NextResponse.json({ error: "Encrypted file was not found." }, { status: 404 });
    }

    return new Response(encryptedBlob.stream, {
      status: 200,
      headers: {
        "content-type": "application/octet-stream",
        "cache-control": "no-store",
        "x-file-key-base64": keyRecord.fileKeyBase64,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch encrypted file." },
      { status: 400 }
    );
  }
}
