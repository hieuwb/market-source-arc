# market-source-arc

Small source-file marketplace on Arc Testnet. Sellers list tiny source files directly as inline `data:` URI metadata, buyers pay in Arc native USDC, and purchases are verifiable on Arcscan.

The project is split into separate services:

- `frontend/`: Next.js marketplace UI, wallet connection, 3D dashboard, listing/buy/download flow.
- `backend/`: Express health service plus Hardhat contracts, tests, and deploy scripts.

## Deployed

- Dashboard: https://market-source-arc.vercel.app
- Marketplace: https://market-source-arc.vercel.app/marketplace
- Backend health: https://market-source-arc-backend.vercel.app/health
- Contract: `0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063`
- Arcscan: https://testnet.arcscan.app/address/0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063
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
NEXT_PUBLIC_MARKETPLACE_ADDRESS=0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063
NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/
```

Backend env:

```bash
PORT=4000
ARC_RPC_URL=https://rpc.testnet.arc.network
DEPLOYER_PRIVATE_KEY=
TREASURY_ADDRESS=
PLATFORM_FEE_BPS=250
```

## File Storage Model

Files are limited to 8 KB and encoded into listing metadata as `data:` URIs. This removes the need for any storage provider token. The tradeoff is higher gas cost per listing, so this is intended for small source snippets, configs, scripts, and compact text assets.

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
  --build-env NEXT_PUBLIC_MARKETPLACE_ADDRESS=0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063 \
  --build-env NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/ \
  --env NEXT_PUBLIC_ARC_RPC_URL=https://rpc.testnet.arc.network \
  --env NEXT_PUBLIC_MARKETPLACE_ADDRESS=0x33f3DBb47398cE84D2D9AEE26FDe547db74E9063 \
  --env NEXT_PUBLIC_IPFS_GATEWAY=https://ipfs.io/ipfs/
```

Backend:

```bash
vercel deploy backend --prod --yes
```
