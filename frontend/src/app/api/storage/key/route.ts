import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { maxEncryptedUploadBytes } from "@/lib/file-crypto";

export const runtime = "nodejs";

type KeyRecord = {
  uploadId: string;
  fileKeyBase64: string;
  fileHash: string;
  encryptedFileHash: string;
  encryptedFileUrl: string;
  encryptedFilePathname: string;
  createdAt: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<KeyRecord> & { size?: number };
    if (!body.uploadId || !/^[a-f0-9-]{36}$/i.test(body.uploadId)) {
      return NextResponse.json({ error: "Invalid upload id." }, { status: 400 });
    }
    if (!body.fileKeyBase64 || !body.fileHash || !body.encryptedFileHash || !body.encryptedFileUrl || !body.encryptedFilePathname) {
      return NextResponse.json({ error: "Missing encrypted file key record." }, { status: 400 });
    }
    if (!/^[a-f0-9]{64}$/i.test(body.fileHash)) {
      return NextResponse.json({ error: "Invalid source file hash." }, { status: 400 });
    }
    if (!/^[a-f0-9]{64}$/i.test(body.encryptedFileHash)) {
      return NextResponse.json({ error: "Invalid encrypted file hash." }, { status: 400 });
    }
    if (!body.encryptedFilePathname.startsWith(`encrypted/${body.uploadId}/`)) {
      return NextResponse.json({ error: "Encrypted file path does not match upload id." }, { status: 400 });
    }
    if (!body.encryptedFileUrl.includes(".private.blob.vercel-storage.com/")) {
      return NextResponse.json({ error: "Encrypted file must be stored in private Vercel Blob." }, { status: 400 });
    }
    if (typeof body.size === "number" && body.size > maxEncryptedUploadBytes) {
      return NextResponse.json({ error: "File exceeds 5 MB limit." }, { status: 400 });
    }

    const record: KeyRecord = {
      uploadId: body.uploadId,
      fileKeyBase64: body.fileKeyBase64,
      fileHash: body.fileHash,
      encryptedFileHash: body.encryptedFileHash,
      encryptedFileUrl: body.encryptedFileUrl,
      encryptedFilePathname: body.encryptedFilePathname,
      createdAt: new Date().toISOString(),
    };

    await put(`keys/${body.uploadId}.json`, JSON.stringify(record), {
      access: "private",
      allowOverwrite: false,
      contentType: "application/json",
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to store encrypted file key." },
      { status: 400 }
    );
  }
}
