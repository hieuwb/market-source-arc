const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { put } = require("@vercel/blob");
const { ethers } = require("ethers");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });
require("dotenv").config({ path: path.resolve(__dirname, "..", "frontend", ".env.local"), quiet: true });

const repoRoot = path.resolve(__dirname, "..");
const uploadRoot = path.join(repoRoot, "test-upload");
const artifactPath = path.join(repoRoot, "backend", "artifacts", "contracts", "ArcFileMarketplace.sol", "ArcFileMarketplace.json");
const maxBytes = 5 * 1024 * 1024;
const marketplaceAddress = process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS || "0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A";
const rpcUrl = process.env.ARC_RPC_URL || process.env.NEXT_PUBLIC_ARC_RPC_URL || "https://rpc.testnet.arc.network";
const privateKey = process.env.DEPLOYER_PRIVATE_KEY;

function bytesToBase64(bytes) {
  return Buffer.from(bytes).toString("base64");
}

function safeBlobFileName(fileName) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "source-file";
}

function metadataToDataUri(metadata) {
  return `data:application/json;base64,${Buffer.from(JSON.stringify(metadata), "utf8").toString("base64")}`;
}

function sha256Hex(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function randomPrice() {
  const cents = crypto.randomInt(5, 101);
  return ethers.parseEther((cents / 100).toFixed(2));
}

function titleFromRelativePath(relativePath) {
  const parsed = path.parse(relativePath);
  return parsed.name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .slice(0, 100);
}

function mimeType(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  const map = {
    ".md": "text/markdown",
    ".txt": "text/plain",
    ".json": "application/json",
    ".yaml": "application/yaml",
    ".yml": "application/yaml",
    ".js": "text/javascript",
    ".ts": "text/typescript",
    ".tsx": "text/typescript",
    ".jsx": "text/javascript",
    ".py": "text/x-python",
    ".sol": "text/plain",
    ".ps1": "text/plain",
    ".sh": "text/x-shellscript",
  };
  return map[ext] || "application/octet-stream";
}

function categoryFor(relativePath) {
  const normalized = relativePath.replace(/\\/g, "/").toLowerCase();
  const base = path.basename(normalized);
  if (normalized.includes("skill-ai") || base === "skill.md" || base.includes("skill")) return "ai-skill";
  if (normalized.includes("/agents/") || ["agents.md", "heartbeat.md", "soul.md", "tools.md"].includes(base)) {
    return "ai-agents";
  }
  if ([".js", ".ts", ".tsx", ".jsx", ".py", ".ps1", ".sh", ".yaml", ".yml"].includes(path.extname(base))) {
    return "scripts";
  }
  if ([".md", ".txt", ".pdf"].includes(path.extname(base))) return "document";
  return "source";
}

async function listFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.name === "__MACOSX" || entry.name === ".DS_Store" || entry.name.startsWith("._")) continue;
    if (entry.isDirectory()) {
      files.push(...(await listFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

async function encryptFile(bytes) {
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
  return { encrypted, key, iv };
}

async function seedFile(filePath, contract, nonce) {
  const relativePath = path.relative(uploadRoot, filePath).replace(/\\/g, "/");
  const bytes = await fs.readFile(filePath);
  if (bytes.length > maxBytes) {
    console.log(`SKIP too large: ${relativePath}`);
    return { nonce, skipped: true };
  }

  const uploadId = crypto.randomUUID();
  const { encrypted, key, iv } = await encryptFile(bytes);
  const fileHash = sha256Hex(bytes);
  const encryptedHash = sha256Hex(encrypted);
  const encryptedPathname = `encrypted/${uploadId}/${safeBlobFileName(path.basename(filePath))}.bin`;
  const encryptedBlob = await put(encryptedPathname, encrypted, {
    access: "private",
    allowOverwrite: false,
    contentType: "application/octet-stream",
  });
  await put(
    `keys/${uploadId}.json`,
    JSON.stringify({
      uploadId,
      fileKeyBase64: bytesToBase64(key),
      fileHash,
      encryptedFileHash: encryptedHash,
      encryptedFileUrl: encryptedBlob.url,
      encryptedFilePathname: encryptedBlob.pathname,
      createdAt: new Date().toISOString(),
    }),
    {
      access: "private",
      allowOverwrite: false,
      contentType: "application/json",
    }
  );

  const metadata = {
    title: titleFromRelativePath(relativePath),
    description: `Seeded test-upload asset: ${relativePath}`,
    category: categoryFor(relativePath),
    fileName: path.basename(filePath),
    mimeType: mimeType(filePath),
    size: bytes.length,
    fileHash,
    fileCid: `sha256:${fileHash}`,
    encryptedFileHash: encryptedHash,
    encryptedFileUrl: encryptedBlob.url,
    encryptedFilePathname: encryptedBlob.pathname,
    uploadId,
    encryption: {
      algorithm: "AES-GCM",
      iv: bytesToBase64(iv),
    },
    storageMode: "encrypted-blob",
    maxEncryptedBytes: maxBytes,
    sha256: fileHash,
    seller: await contract.runner.getAddress(),
    createdAt: new Date().toISOString(),
  };
  const metadataUri = metadataToDataUri(metadata);
  const price = randomPrice();
  const tx = await contract.createListing(metadataUri, metadata.fileCid, price, { nonce });
  console.log(`LIST ${relativePath} | ${ethers.formatEther(price)} USDC | tx ${tx.hash}`);
  await tx.wait();
  return { nonce: nonce + 1n, skipped: false };
}

async function main() {
  if (!privateKey) throw new Error("DEPLOYER_PRIVATE_KEY is required in .env");
  const files = await listFiles(uploadRoot);
  const artifact = JSON.parse(await fs.readFile(artifactPath, "utf8"));
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(marketplaceAddress, artifact.abi, wallet);
  let nonce = BigInt(await provider.getTransactionCount(wallet.address));
  let listed = 0;
  let skipped = 0;

  console.log(`Seeding ${files.length} files from ${uploadRoot}`);
  console.log(`Seller: ${wallet.address}`);
  console.log(`Marketplace: ${marketplaceAddress}`);

  for (const file of files) {
    const result = await seedFile(file, contract, nonce);
    nonce = result.nonce;
    if (result.skipped) skipped += 1;
    else listed += 1;
  }

  console.log(`Seed complete. Listed: ${listed}. Skipped: ${skipped}.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
