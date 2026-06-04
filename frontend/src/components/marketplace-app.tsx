"use client";

import { Boxes, Code2, FileUp, ShieldCheck, Sparkles, Store, UserRound, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useReadContract, useReadContracts } from "wagmi";
import { arcTestnet } from "@/lib/arc";
import { readJsonUri } from "@/lib/ipfs";
import { FileMetadata, Listing, isMarketplaceConfigured, marketplaceAbi, marketplaceAddress } from "@/lib/marketplace";
import { ListingCard } from "@/components/listing-card";
import { LogoMark } from "@/components/logo-mark";
import { ProfilePanel } from "@/components/profile-panel";
import { SocialConnectPanel } from "@/components/social-connect-panel";
import { UploadPanel } from "@/components/upload-panel";
import { WalletBar } from "@/components/wallet-bar";

type Tab = "market" | "upload" | "profile";

function normalizeListing(raw: unknown): Listing {
  const value = raw as Listing & readonly unknown[];
  return {
    id: BigInt(value.id ?? value[0]),
    seller: (value.seller ?? value[1]) as `0x${string}`,
    price: BigInt(value.price ?? value[2]),
    metadataURI: String(value.metadataURI ?? value[3]),
    fileCid: String(value.fileCid ?? value[4]),
    active: Boolean(value.active ?? value[5]),
    createdAt: BigInt(value.createdAt ?? value[6]),
    updatedAt: BigInt(value.updatedAt ?? value[7]),
  };
}

export function MarketplaceApp() {
  const [tab, setTab] = useState<Tab>("market");
  const [refreshKey, setRefreshKey] = useState(0);
  const [metadataById, setMetadataById] = useState<Record<string, FileMetadata | null>>({});
  const configured = isMarketplaceConfigured();

  const { data: listingCount, refetch: refetchCount } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceAbi,
    functionName: "listingCount",
    chainId: arcTestnet.id,
    query: {
      enabled: configured,
    },
  });

  const listingIds = useMemo(() => {
    const count = Number(listingCount || BigInt(0));
    return Array.from({ length: count }, (_, index) => BigInt(index + 1));
  }, [listingCount]);

  const listingContracts = useMemo(
    () =>
      listingIds.map((id) => ({
        address: marketplaceAddress,
        abi: marketplaceAbi,
        functionName: "getListing",
        args: [id],
        chainId: arcTestnet.id,
      })),
    [listingIds]
  );

  const { data: listingResults, refetch: refetchListings, isLoading } = useReadContracts({
    contracts: listingContracts,
    query: {
      enabled: configured && listingContracts.length > 0,
    },
  });

  const listings = useMemo(() => {
    return (listingResults || [])
      .filter((result) => result.status === "success")
      .map((result) => normalizeListing(result.result))
      .sort((a, b) => Number(b.id - a.id));
  }, [listingResults]);

  const activeListings = useMemo(() => listings.filter((listing) => listing.active), [listings]);
  const totalVolume = useMemo(() => listings.reduce((sum, listing) => sum + listing.price, BigInt(0)), [listings]);

  useEffect(() => {
    if (listings.length === 0) return;

    let cancelled = false;
    async function loadMetadata() {
      const next: Record<string, FileMetadata | null> = {};
      await Promise.all(
        listings.map(async (listing) => {
          try {
            next[listing.id.toString()] = await readJsonUri<FileMetadata>(listing.metadataURI);
          } catch {
            next[listing.id.toString()] = null;
          }
        })
      );
      if (!cancelled) setMetadataById(next);
    }

    loadMetadata();
    return () => {
      cancelled = true;
    };
  }, [listings]);

  async function refresh() {
    setRefreshKey((value) => value + 1);
    await refetchCount();
    await refetchListings();
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <LogoMark />
            <div className="brand-subtitle">Small source-file marketplace powered by Arc Testnet native USDC.</div>
          </div>
          <Link className="button ghost" href="/">
            <Boxes size={17} />
            3D Dashboard
          </Link>
          <WalletBar />
        </div>
      </header>

      <div className="container">
        <section className="market-hero">
          <div className="market-hero-copy">
            <div className="market-eyebrow">
              <Sparkles size={16} />
              Source commerce command center
            </div>
            <h1>Trade compact source files with native Arc settlement.</h1>
            <p>
              List scripts, configs, snippets, and templates as inline source metadata.
              Buyers settle in native USDC, sellers withdraw on-chain, and social identity travels with the wallet.
            </p>
            <div className="market-hero-actions">
              <button className="button market-cta" type="button" onClick={() => setTab("upload")}>
                <FileUp size={18} />
                Create Listing
              </button>
              <button className="button ghost market-ghost" type="button" onClick={refresh}>
                <Zap size={18} />
                Sync Market
              </button>
            </div>
            <div className="market-badges">
              <span><ShieldCheck size={15} /> Arc Testnet</span>
              <span><Code2 size={15} /> 8 KB inline source</span>
              <span><Store size={15} /> Native USDC</span>
            </div>
          </div>
          <div className="market-hero-side">
            <div className="market-stat-grid">
              <div className="market-stat">
                <span>{listings.length}</span>
                <small>Total listings</small>
              </div>
              <div className="market-stat">
                <span>{activeListings.length}</span>
                <small>Active now</small>
              </div>
              <div className="market-stat">
                <span>{totalVolume === BigInt(0) ? "0" : "Live"}</span>
                <small>Native USDC</small>
              </div>
            </div>
            <SocialConnectPanel compact />
          </div>
        </section>

        {!configured ? (
          <div className="notice error">
            Set `NEXT_PUBLIC_MARKETPLACE_ADDRESS` after deploying the contract to Arc Testnet.
          </div>
        ) : null}

        <nav className="tabs" aria-label="Marketplace sections">
          <button className="tab" data-active={tab === "market"} type="button" onClick={() => setTab("market")}>
            <Store size={16} /> Marketplace
          </button>
          <button className="tab" data-active={tab === "upload"} type="button" onClick={() => setTab("upload")}>
            <FileUp size={16} /> Upload
          </button>
          <button className="tab" data-active={tab === "profile"} type="button" onClick={() => setTab("profile")}>
            <UserRound size={16} /> Profile
          </button>
        </nav>

        {tab === "market" ? (
          <section className="market-section">
            <div className="panel-header market-panel-header">
              <div>
                <div className="panel-title">Live Marketplace</div>
                <div className="muted">Newest active inline source files listed on Arc.</div>
              </div>
              <button className="button ghost" type="button" onClick={refresh}>
                Refresh
              </button>
            </div>
            {isLoading ? <div className="empty">Loading listings...</div> : null}
            {!isLoading && activeListings.length === 0 ? <div className="empty">No active listings yet.</div> : null}
            <div className="grid market-grid">
              {activeListings.map((listing) => (
                <ListingCard key={listing.id.toString()} listing={listing} metadata={metadataById[listing.id.toString()]} onChanged={refresh} />
              ))}
            </div>
          </section>
        ) : null}

        {tab === "upload" ? <UploadPanel onCreated={refresh} /> : null}
        {tab === "profile" ? (
          <ProfilePanel listings={listings} metadataById={metadataById} refreshKey={refreshKey} onChanged={refresh} />
        ) : null}
      </div>
    </main>
  );
}
