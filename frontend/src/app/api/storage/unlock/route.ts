import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { createPublicClient, http, verifyMessage } from "viem";
import { arcTestnet } from "@/lib/arc";
import { marketplaceAbi, marketplaceAddress, type FileMetadata } from "@/lib/marketplace";

export const runtime = "nodejs";

type UnlockBody = {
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

export async function POST(request: Request) {
  try {
    if (!marketplaceAddress) {
      return NextResponse.json({ error: "Marketplace address is not configured." }, { status: 500 });
    }

    const body = (await request.json()) as UnlockBody;
    if (!body.buyer || !body.listingId || !body.message || !body.signature) {
      return NextResponse.json({ error: "Missing unlock request fields." }, { status: 400 });
    }

    const verified = await verifyMessage({
      address: body.buyer,
      message: body.message,
      signature: body.signature,
    });
    if (!verified) {
      return NextResponse.json({ error: "Wallet signature is invalid." }, { status: 401 });
    }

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
    if (!hasPurchased && !seller) {
      return NextResponse.json({ error: "This wallet has not purchased the listing." }, { status: 403 });
    }

    const metadata = await readJsonUri<FileMetadata>(listing.metadataURI);
    if (metadata.storageMode !== "encrypted-blob" || !metadata.uploadId) {
      return NextResponse.json({ error: "This listing is not an encrypted off-chain file." }, { status: 400 });
    }

    const keyBlob = await get(`keys/${metadata.uploadId}.json`, { access: "private", useCache: false });
    if (!keyBlob || keyBlob.statusCode !== 200 || !keyBlob.stream) {
      return NextResponse.json({ error: "Encrypted file key was not found." }, { status: 404 });
    }
    const keyRecord = JSON.parse(await streamToText(keyBlob.stream)) as { fileKeyBase64: string };

    return NextResponse.json({
      fileKeyBase64: keyRecord.fileKeyBase64,
      unlockedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to unlock encrypted file." },
      { status: 400 }
    );
  }
}
