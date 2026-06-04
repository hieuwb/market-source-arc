# market-source-arc

Encrypted source-file marketplace on Arc Testnet. Sellers upload encrypted off-chain files, the contract stores compact metadata plus file hashes, buyers pay in Arc native USDC, and purchases are verifiable on Arcscan.

The project is split into separate services:

- `frontend/`: Next.js marketplace UI, wallet connection, 3D dashboard, listing/buy/download flow.
- `backend/`: Express health service plus Hardhat contracts, tests, and deploy scripts.

## Deployed

- Dashboard: https://market-source-arc.vercel.app
- Marketplace: https://market-source-arc.vercel.app/marketplace
- Backend health: https://market-source-arc-backend.vercel.app/health
- Contract: `0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A`
- Arcscan: https://testnet.arcscan.app/address/0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A
- Arc Testnet RPC: `https://rpc.testnet.arc.network`
- Chain ID: `5042002`

## Local Setup

```bash
npm install
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env
npm run dev:backend
npm run dev:frontend
```

Frontend env:

```bash
NEXT_PUBLIC_ARC_RPC_URL=https://rpc.testnet.arc.network
NEXT_PUBLIC_MARKETPLACE_ADDRESS=0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A
NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/
BLOB_READ_WRITE_TOKEN=
BLOB_STORE_ID=
```

Backend env:

```bash
PORT=4000
ARC_RPC_URL=https://rpc.testnet.arc.network
DEPLOYER_PRIVATE_KEY=
TREASURY_ADDRESS=
PLATFORM_FEE_BPS=300
WITHDRAW_FEE_BPS=300
```

## File Storage Model

Files are limited to 5 MB. The browser encrypts each file with AES-GCM, uploads the ciphertext to a private Vercel Blob store, and stores the decryption key in a private key record. The contract only stores compact metadata, the file hash, and price. After purchase, the buyer signs a wallet message, the app verifies `hasPurchased`, streams the encrypted file through an API route, decrypts it in the browser, and adds a buyer-bound license watermark for text/source files.

## Fees

- Purchase fee: `3%` of every buy, credited to treasury.
- Seller balance: `97%` of the purchase price.
- Withdrawal fee: `3%` of seller withdrawable balance, credited to treasury.

## Contract Commands

```bash
npm run compile
npm test
npm run deploy:arc
```

The marketplace uses native USDC on Arc with 18 decimals. Do not pass ERC20 USDC values from `0x3600000000000000000000000000000000000000`, which uses 6 decimals.

## Deploy

Frontend:

```bash
vercel deploy frontend --prod --yes \
  --build-env NEXT_PUBLIC_ARC_RPC_URL=https://rpc.testnet.arc.network \
  --build-env NEXT_PUBLIC_MARKETPLACE_ADDRESS=0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A \
  --build-env NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/ \
  --env NEXT_PUBLIC_ARC_RPC_URL=https://rpc.testnet.arc.network \
  --env NEXT_PUBLIC_MARKETPLACE_ADDRESS=0xBfc60B38fb89Aa828DF7Ff36597cDc3A4A21f62A \
  --env NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/
```

Backend:

```bash
vercel deploy backend --prod --yes
```
