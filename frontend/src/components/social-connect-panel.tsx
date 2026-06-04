"use client";

import { CheckCircle2, ExternalLink, Github, MessageCircle, Save, Twitter } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { shortAddress } from "@/lib/format";

type SocialKey = "x" | "discord" | "github";

type SocialState = Record<SocialKey, string>;

const emptySocials: SocialState = {
  x: "",
  discord: "",
  github: "",
};

const socialConfig = {
  x: {
    label: "X",
    icon: Twitter,
    placeholder: "@Hugh_0x or profile URL",
    href: (value: string) => {
      const clean = value.trim();
      if (!clean) return "https://x.com/Hugh_0x";
      if (clean.startsWith("http")) return clean;
      return `https://x.com/${clean.replace(/^@/, "")}`;
    },
  },
  discord: {
    label: "Discord",
    icon: MessageCircle,
    placeholder: "username or user ID",
    href: () => "https://discord.com/channels/@me",
  },
  github: {
    label: "GitHub",
    icon: Github,
    placeholder: "hieuwb or profile URL",
    href: (value: string) => {
      const clean = value.trim();
      if (!clean) return "https://github.com/hieuwb";
      if (clean.startsWith("http")) return clean;
      return `https://github.com/${clean.replace(/^@/, "")}`;
    },
  },
} satisfies Record<
  SocialKey,
  {
    label: string;
    icon: React.ComponentType<{ size?: number }>;
    placeholder: string;
    href: (value: string) => string;
  }
>;

export function SocialConnectPanel({ compact = false }: { compact?: boolean }) {
  const { address, isConnected } = useAccount();
  const storageKey = useMemo(() => `market-source-arc:socials:${address || "guest"}`, [address]);
  const [socials, setSocials] = useState<SocialState>(emptySocials);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const raw = window.localStorage.getItem(storageKey);
      try {
        setSocials(raw ? { ...emptySocials, ...JSON.parse(raw) } : emptySocials);
      } catch {
        setSocials(emptySocials);
      }
      setSaved(false);
    });
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  function updateSocial(key: SocialKey, value: string) {
    setSocials((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function saveSocials() {
    window.localStorage.setItem(storageKey, JSON.stringify(socials));
    setSaved(true);
  }

  const connectedCount = Object.values(socials).filter(Boolean).length;

  return (
    <section className={compact ? "social-panel compact" : "social-panel"}>
      <div className="social-panel-header">
        <div>
          <div className="panel-title">Social Identity</div>
          <div className="muted">
            {isConnected ? `${shortAddress(address)} identity graph` : "Connect wallet to bind socials locally"}
          </div>
        </div>
        <span className="social-score">
          <CheckCircle2 size={16} />
          {connectedCount}/3
        </span>
      </div>

      <div className="social-list">
        {(Object.keys(socialConfig) as SocialKey[]).map((key) => {
          const config = socialConfig[key];
          const Icon = config.icon;
          const value = socials[key];
          return (
            <label className="social-row" key={key}>
              <span className="social-label">
                <Icon size={17} />
                {config.label}
              </span>
              <input
                className="social-input"
                value={value}
                onChange={(event) => updateSocial(key, event.target.value)}
                placeholder={config.placeholder}
              />
              <a
                className="social-open"
                href={config.href(value)}
                target="_blank"
                rel="noreferrer"
                title={`Open ${config.label}`}
              >
                <ExternalLink size={16} />
              </a>
            </label>
          );
        })}
      </div>

      <button className="button social-save" type="button" onClick={saveSocials}>
        <Save size={17} />
        {saved ? "Saved" : "Save social graph"}
      </button>
    </section>
  );
}
