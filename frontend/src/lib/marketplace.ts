export const marketplaceAbi = [
  {
    type: "constructor",
    inputs: [
      { name: "initialTreasury", type: "address" },
      { name: "initialPlatformFeeBps", type: "uint256" },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "buy",
    inputs: [{ name: "listingId", type: "uint256" }],
    outputs: [],
    stateMutability: "payable",
  },
  {
    type: "function",
    name: "createListing",
    inputs: [
      { name: "metadataURI", type: "string" },
      { name: "fileCid", type: "string" },
      { name: "price", type: "uint256" },
    ],
    outputs: [{ name: "listingId", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "deactivateListing",
    inputs: [{ name: "listingId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getListing",
    inputs: [{ name: "listingId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "id", type: "uint256" },
          { name: "seller", type: "address" },
          { name: "price", type: "uint256" },
          { name: "metadataURI", type: "string" },
          { name: "fileCid", type: "string" },
          { name: "active", type: "bool" },
          { name: "createdAt", type: "uint64" },
          { name: "updatedAt", type: "uint64" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "hasPurchased",
    inputs: [
      { name: "listingId", type: "uint256" },
      { name: "buyer", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "listingCount",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "withdraw",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdrawableBalance",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "amount", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Purchased",
    inputs: [
      { name: "listingId", type: "uint256", indexed: true },
      { name: "buyer", type: "address", indexed: true },
      { name: "seller", type: "address", indexed: true },
      { name: "price", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
] as const;

export const marketplaceAddress = (process.env.NEXT_PUBLIC_MARKETPLACE_ADDRESS ||
  "0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063") as `0x${string}` | undefined;

export type Listing = {
  id: bigint;
  seller: `0x${string}`;
  price: bigint;
  metadataURI: string;
  fileCid: string;
  active: boolean;
  createdAt: bigint;
  updatedAt: bigint;
};

export type FileMetadata = {
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  size: number;
  fileCid: string;
  fileDataUri?: string;
  storageMode?: "inline-data-uri" | "ipfs";
  maxInlineBytes?: number;
  sha256?: string;
  seller: string;
  createdAt: string;
};

export function isMarketplaceConfigured() {
  return Boolean(marketplaceAddress && /^0x[a-fA-F0-9]{40}$/.test(marketplaceAddress));
}
