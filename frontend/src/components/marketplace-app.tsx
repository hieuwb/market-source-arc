"use client";

import { Boxes, FileUp, Sparkles, Store, UserRound, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatEther, parseEther } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { arcTestnet } from "@/lib/arc";
import { readJsonUri } from "@/lib/ipfs";
import {
  FileMetadata,
  Listing,
  ListingCategory,
  isMarketplaceConfigured,
  listingCategories,
  marketplaceAbi,
  marketplaceAddress,
} from "@/lib/marketplace";
import { ListingCard } from "@/components/listing-card";
import { LogoMark } from "@/components/logo-mark";
import { ProfilePanel } from "@/components/profile-panel";
import { UploadPanel } from "@/components/upload-panel";
import { WalletBar } from "@/components/wallet-bar";

type Tab = "market" | "upload" | "profile";
type CategoryFilter = "all" | ListingCategory;
type SortMode = "newest" | "oldest" | "price-low" | "price-high" | "title";
type MarketplaceAppProps = {
  section?: Tab;
};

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

export function MarketplaceApp({ section = "market" }: MarketplaceAppProps) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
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
  const filteredListings = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    let min: bigint | null = null;
    let max: bigint | null = null;
    try {
      if (minPrice.trim()) min = parseEther(minPrice.trim());
      if (maxPrice.trim()) max = parseEther(maxPrice.trim());
    } catch {
      min = null;
      max = null;
    }

    const filtered = activeListings.filter((listing) => {
      const metadata = metadataById[listing.id.toString()];
      const category = metadata?.category || "source";
      if (categoryFilter !== "all" && category !== categoryFilter) return false;
      if (min !== null && listing.price < min) return false;
      if (max !== null && listing.price > max) return false;
      if (!query) return true;

      const searchable = [
        listing.id.toString(),
        listing.seller,
        listing.fileCid,
        metadata?.title,
        metadata?.description,
        metadata?.fileName,
        metadata?.sha256,
        metadata?.fileHash,
        category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchable.includes(query);
    });

    return [...filtered].sort((a, b) => {
      const metaA = metadataById[a.id.toString()];
      const metaB = metadataById[b.id.toString()];
      if (sortMode === "oldest") return Number(a.id - b.id);
      if (sortMode === "price-low") return a.price < b.price ? -1 : a.price > b.price ? 1 : 0;
      if (sortMode === "price-high") return a.price > b.price ? -1 : a.price < b.price ? 1 : 0;
      if (sortMode === "title") return (metaA?.title || "").localeCompare(metaB?.title || "");
      return Number(b.id - a.id);
    });
  }, [activeListings, categoryFilter, maxPrice, metadataById, minPrice, searchTerm, sortMode]);
  const totalVolume = useMemo(() => listings.reduce((sum, listing) => sum + listing.price, BigInt(0)), [listings]);
  const maxActivePrice = useMemo(
    () => activeListings.reduce((max, listing) => (listing.price > max ? listing.price : max), BigInt(0)),
    [activeListings]
  );

  function clearFilters() {
    setCategoryFilter("all");
    setSearchTerm("");
    setMinPrice("");
    setMaxPrice("");
    setSortMode("newest");
  }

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
            <h1>Trade compact source files on Arc.</h1>
            <p>
              List scripts, configs, snippets, and templates as encrypted files up to 5 MB.
              Buyers settle in native USDC; sellers withdraw on-chain after marketplace fees.
            </p>
            <div className="market-hero-actions">
              <Link className="button market-cta" href="/marketplace/upload">
                <FileUp size={18} />
                Create Listing
              </Link>
              <button className="button ghost market-ghost" type="button" onClick={refresh}>
                <Zap size={18} />
                Sync Market
              </button>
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
          </div>
        </section>

        {!configured ? (
          <div className="notice error">
            Set `NEXT_PUBLIC_MARKETPLACE_ADDRESS` after deploying the contract to Arc Testnet.
          </div>
        ) : null}

        <nav className="tabs" aria-label="Marketplace sections">
          <Link className="tab" data-active={section === "market"} href="/marketplace">
            <Store size={16} /> Market
          </Link>
          <Link className="tab" data-active={section === "upload"} href="/marketplace/upload">
            <FileUp size={16} /> Upload
          </Link>
          <Link className="tab" data-active={section === "profile"} href="/marketplace/profile">
            <UserRound size={16} /> Profile
          </Link>
        </nav>

        {section === "market" ? (
          <section className="market-section">
            <div className="panel-header market-panel-header">
              <div>
                <div className="panel-title">Live Marketplace</div>
                <div className="muted">Newest active encrypted source files listed on Arc.</div>
              </div>
              <button className="button ghost" type="button" onClick={refresh}>
                Refresh
              </button>
            </div>
            <div className="category-filter" aria-label="Filter marketplace by category">
              <button className="category-pill" data-active={categoryFilter === "all"} type="button" onClick={() => setCategoryFilter("all")}>
                All
              </button>
              {listingCategories.map((item) => (
                <button
                  className="category-pill"
                  data-active={categoryFilter === item.value}
                  key={item.value}
                  type="button"
                  onClick={() => setCategoryFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="market-tools" aria-label="Search and filter marketplace">
              <label className="market-search">
                <span className="label">Search</span>
                <input
                  className="input"
                  placeholder="Search title, file, seller, hash..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </label>
              <label className="market-tool-field">
                <span className="label">Min USDC</span>
                <input
                  className="input"
                  inputMode="decimal"
                  pattern="^[0-9]+(\\.[0-9]+)?$"
                  placeholder="0"
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                />
              </label>
              <label className="market-tool-field">
                <span className="label">Max USDC</span>
                <input
                  className="input"
                  inputMode="decimal"
                  pattern="^[0-9]+(\\.[0-9]+)?$"
                  placeholder={maxActivePrice ? formatEther(maxActivePrice) : "1"}
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                />
              </label>
              <label className="market-tool-field">
                <span className="label">Sort</span>
                <select className="input" value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)}>
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="price-low">Price low</option>
                  <option value="price-high">Price high</option>
                  <option value="title">Title A-Z</option>
                </select>
              </label>
              <button className="button ghost market-clear" type="button" onClick={clearFilters}>
                Clear
              </button>
            </div>
            <div className="market-result-line">
              Showing <strong>{filteredListings.length}</strong> of <strong>{activeListings.length}</strong> active listings
            </div>
            {isLoading ? <div className="empty">Loading listings...</div> : null}
            {!isLoading && activeListings.length === 0 ? <div className="empty">No active listings yet.</div> : null}
            {!isLoading && activeListings.length > 0 && filteredListings.length === 0 ? <div className="empty">No listings match these filters.</div> : null}
            <div className="grid market-grid">
              {filteredListings.map((listing) => (
                <ListingCard key={listing.id.toString()} listing={listing} metadata={metadataById[listing.id.toString()]} onChanged={refresh} />
              ))}
            </div>
          </section>
        ) : null}

        {section === "upload" ? <UploadPanel onCreated={refresh} /> : null}
        {section === "profile" ? (
          <ProfilePanel listings={listings} metadataById={metadataById} refreshKey={refreshKey} onChanged={refresh} />
        ) : null}
      </div>
    </main>
  );
}
