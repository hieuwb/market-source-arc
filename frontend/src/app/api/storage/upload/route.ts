import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { maxEncryptedUploadBytes } from "@/lib/file-crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith("encrypted/")) {
          throw new Error("Invalid upload path.");
        }

        return {
          allowedContentTypes: ["application/octet-stream"],
          maximumSizeInBytes: maxEncryptedUploadBytes + 1024,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
    });

    return NextResponse.json(response);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Blob upload token failed." },
      { status: 400 }
    );
  }
}
