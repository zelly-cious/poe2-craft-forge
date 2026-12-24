"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Coins,
  Database,
  ExternalLink,
  Flame,
  Hammer,
  Link2,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { BASE_ITEMS } from "@/lib/poe2/bases";
import { CURRENCY_MAP, OMEN_MAP } from "@/lib/poe2/currencies";
import {
  applyCurrency,
  createBaseItem,
  rerollDesecratedChoices,
  revealDesecratedChoice,
} from "@/lib/poe2/engine";
import type {
  CraftedItem,
  CraftingLogEntry,
  CurrencyId,
  OmenId,
  PoeAccountSession,
  SavedCraft,
} from "@/lib/poe2/types";
import { AccountImportModal } from "./AccountImportModal";
import { CraftingGuides } from "./CraftingGuides";
import { CraftingSimulator } from "./CraftingSimulator";
import { ItemTooltip } from "./ItemTooltip";
import { ModBrowser } from "./ModBrowser";

type TabId = "simulator" | "mods" | "guides" | "stash";

interface TroubleshootingError {
  code: string;
  message: string;
  details?: string;
  hint: string;
  timestamp: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface StructuredApiErrorBody {
  ok?: false;
  error?: {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
    timestamp?: string;
  };
}

const STASH_STORAGE_KEY = "poe2_forge_saved_crafts";

function cloneItem(item: CraftedItem): CraftedItem {
  return JSON.parse(JSON.stringify(item)) as CraftedItem;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getOAuthErrorHint(code: string): string {
  const upper = code.toUpperCase();
  if (upper.includes("UNCONFIGURED") || upper.includes("CLIENT_ID")) {
    return "Set POE_CLIENT_ID and POE_REDIRECT_URI in your environment variables after registering your app with oauth@grindinggear.com, or use Ctrl+C In-Game Item Paste right now.";
  }
  if (upper.includes("STATE") || upper.includes("PKCE") || upper.includes("COOKIE")) {
    return "Your OAuth session cookie expired or was blocked. Ensure cookies are enabled for this domain and click 'Link PoE 2 / Import' to restart sign-in.";
  }
  if (upper.includes("DENIED") || upper.includes("CANCEL")) {
    return "Authorization was declined on pathofexile.com. Click 'Link PoE 2 / Import' if you want to try again.";
  }
  if (upper.includes("TOKEN") || upper.includes("PROFILE")) {
    return "GGG's OAuth server rejected the token exchange or profile request. Verify POE_REDIRECT_URI matches your registered callback URL exactly.";
  }
  return "Open 'Link PoE 2 / Import' to verify your GGG OAuth configuration or use instant Ctrl+C item paste instead.";
}

export function AppShell() {
  const [activeTab, setActiveTab] = useState<TabId>("simulator");

  // Simulator state
  const [item, setItem] = useState<CraftedItem>(() => createBaseItem(BASE_ITEMS[0], 82));
  const [activeOmens, setActiveOmens] = useState<OmenId[]>([]);
  const [history, setHistory] = useState<CraftingLogEntry[]>([]);
  const [totalCost, setTotalCost] = useState<number>(0);
  const [lastMessage, setLastMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // Dismissible structured error & notice banners
  const [bannerError, setBannerError] = useState<TroubleshootingError | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Saved Stash persisted in localStorage
  const [savedCrafts, setSavedCrafts] = useState<SavedCraft[]>([]);
  const [stashSearch, setStashSearch] = useState<string>("");
  const [stashShowAdvanced, setStashShowAdvanced] = useState<boolean>(true);

  // PoE 2 Account / Import modal state
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [session, setSession] = useState<PoeAccountSession>({
    connected: false,
    oauthConfigured: false,
  });

  const persistStash = useCallback((next: SavedCraft[]) => {
    try {
      window.localStorage.setItem(STASH_STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      setBannerError({
        code: "STASH_SAVE_FAILED",
        message: "Could not persist your Saved Stash to browser localStorage.",
        details: err instanceof Error ? err.message : String(err),
        hint: "Your browser storage may be full or restricted. Try deleting older saved crafts in the Saved Stash tab.",
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  // Fetch GGG OAuth session status
  const fetchPoeSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/poe/status", { cache: "no-store" });
      if (!res.ok) {
        let errBody: StructuredApiErrorBody | null = null;
        try {
          errBody = (await res.json()) as StructuredApiErrorBody;
        } catch {
          // Non-JSON error body
        }
        setBannerError({
          code: errBody?.error?.code ?? `HTTP_${res.status}`,
          message:
            errBody?.error?.message ??
            `Failed to check Path of Exile 2 account status (HTTP ${res.status}).`,
          details:
            errBody?.error?.details ??
            `GET /api/auth/poe/status returned ${res.status} ${res.statusText}.`,
          hint:
            errBody?.error?.hint ??
            "Verify the Next.js API server is running and try refreshing your session.",
          timestamp: errBody?.error?.timestamp ?? new Date().toISOString(),
          actionLabel: "Open Account Status",
          onAction: () => {
            setBannerError(null);
            setImportModalOpen(true);
          },
        });
        return;
      }
      const data = (await res.json()) as PoeAccountSession & StructuredApiErrorBody;
      if (data.ok === false && data.error) {
        setBannerError({
          code: data.error.code ?? "POE_STATUS_ERROR",
          message: data.error.message ?? "Path of Exile 2 session check returned an error.",
          details: data.error.details,
          hint: data.error.hint ?? "Open 'Link PoE 2 / Import' to inspect OAuth status.",
          timestamp: data.error.timestamp ?? new Date().toISOString(),
        });
        return;
      }
      setSession(data);
    } catch (err) {
      setBannerError({
        code: "POE_STATUS_NETWORK_ERROR",
        message: "Network error while checking Path of Exile 2 account connection.",
        details: err instanceof Error ? err.message : String(err),
        hint: "Offline crafting, Mod Browser, and Ctrl+C item import all work without a server connection.",
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  // Hydrate browser-only state (Saved Stash, OAuth redirect params, and session status) on mount
  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled) return;

      // 1. Load saved stash from localStorage
      try {
        const raw = window.localStorage.getItem(STASH_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedCraft[];
          if (Array.isArray(parsed)) {
            setSavedCrafts(parsed);
          } else {
            setBannerError({
              code: "STASH_CORRUPT_FORMAT",
              message: "Saved Stash data in browser storage had an unexpected format.",
              details: `Expected an array under localStorage key "${STASH_STORAGE_KEY}".`,
              hint: "Your simulator still works normally. Saving a new craft will reinitialize your local stash cleanly.",
              timestamp: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        setBannerError({
          code: "STASH_LOAD_FAILED",
          message: "Failed to read your Saved Stash from browser localStorage.",
          details: err instanceof Error ? err.message : String(err),
          hint: "Check that browser storage/cookies are enabled for this site (some private/incognito modes block localStorage).",
          timestamp: new Date().toISOString(),
        });
      }

      // 2. Inspect OAuth callback redirect query params (?poe_auth=error|unconfigured|connected)
      const params = new URLSearchParams(window.location.search);
      const authStatus = params.get("poe_auth");
      if (authStatus) {
        if (authStatus === "error") {
          const code = params.get("poe_error_code") || "POE_OAUTH_ERROR";
          const detail =
            params.get("poe_error_detail") ||
            "Path of Exile 2 OAuth authentication did not complete.";
          setBannerError({
            code,
            message: "Path of Exile 2 account linking failed.",
            details: detail,
            hint: getOAuthErrorHint(code),
            timestamp: new Date().toISOString(),
            actionLabel: "Open Account Setup",
            onAction: () => setImportModalOpen(true),
          });
        } else if (authStatus === "unconfigured") {
          setBannerError({
            code: "POE_OAUTH_UNCONFIGURED",
            message: "GGG OAuth 2.0 is not configured on this deployment yet.",
            details: "The server is missing POE_CLIENT_ID (required by pathofexile.com OAuth).",
            hint: getOAuthErrorHint("UNCONFIGURED"),
            timestamp: new Date().toISOString(),
            actionLabel: "View Setup Instructions",
            onAction: () => setImportModalOpen(true),
          });
        } else if (authStatus === "connected") {
          setBannerNotice("Path of Exile 2 account connected successfully!");
        }

        params.delete("poe_auth");
        params.delete("poe_error_code");
        params.delete("poe_error_detail");
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", cleanUrl);
      }

      // 3. Fetch session status
      void fetchPoeSession();
    });

    return () => {
      cancelled = true;
    };
  }, [fetchPoeSession]);

  // Handlers
  const handleItemChange = useCallback(
    (nextItem: CraftedItem) => {
      const baseSwitched = nextItem.id !== item.id;
      setItem(nextItem);
      if (baseSwitched) {
        setHistory([]);
        setTotalCost(0);
        setActiveOmens([]);
        setLastMessage({
          text: `Loaded fresh ${nextItem.base.name} (ilvl ${nextItem.ilvl}).`,
          ok: true,
        });
      }
    },
    [item.id]
  );

  const handleToggleOmen = useCallback((id: OmenId) => {
    setActiveOmens((prev) => {
      if (prev.includes(id)) {
        return prev.filter((o) => o !== id);
      }
      const targetGroup = OMEN_MAP[id]?.exclusiveGroup;
      const filtered = targetGroup
        ? prev.filter((o) => OMEN_MAP[o]?.exclusiveGroup !== targetGroup)
        : prev;
      return [...filtered, id];
    });
  }, []);

  const handleClearOmens = useCallback(() => {
    setActiveOmens([]);
  }, []);

  const handleApplyCurrency = useCallback(
    (currencyId: CurrencyId) => {
      const result = applyCurrency(item, currencyId, activeOmens);
      if (!result.success) {
        setLastMessage({ text: result.message, ok: false });
        return;
      }

      if (currencyId === "scour_reset") {
        setItem(result.item);
        setHistory([]);
        setTotalCost(0);
        setActiveOmens([]);
        setLastMessage({ text: result.message, ok: true });
        return;
      }

      const currencyName = CURRENCY_MAP[currencyId]?.name ?? currencyId;
      const entry: CraftingLogEntry = {
        id: makeId("log"),
        timestamp: Date.now(),
        action: currencyName,
        currencyId,
        omensConsumed: result.omensConsumed,
        details: result.message,
        costExaltEq: result.costExaltEq,
        snapshot: cloneItem(item),
      };

      setHistory((prev) => [entry, ...prev].slice(0, 60));
      setItem(result.item);
      setTotalCost((prev) => Number((prev + result.costExaltEq).toFixed(2)));
      if (result.omensConsumed.length > 0) {
        setActiveOmens((prev) => prev.filter((o) => !result.omensConsumed.includes(o)));
      }
      setLastMessage({ text: result.message, ok: true });
    },
    [item, activeOmens]
  );

  const handleRevealDesecrated = useCallback(
    (choiceIndex: number) => {
      const result = revealDesecratedChoice(item, choiceIndex);
      if (!result.success) {
        setLastMessage({ text: result.message, ok: false });
        return;
      }
      const entry: CraftingLogEntry = {
        id: makeId("log"),
        timestamp: Date.now(),
        action: "Well of Souls Reveal",
        currencyId: "desecrated_reveal",
        omensConsumed: result.omensConsumed,
        details: result.message,
        costExaltEq: result.costExaltEq,
        snapshot: cloneItem(item),
      };
      setHistory((prev) => [entry, ...prev].slice(0, 60));
      setItem(result.item);
      setLastMessage({ text: result.message, ok: true });
    },
    [item]
  );

  const handleRerollDesecrated = useCallback(() => {
    const result = rerollDesecratedChoices(item);
    if (!result.success) {
      setLastMessage({ text: result.message, ok: false });
      return;
    }
    setItem(result.item);
    setLastMessage({ text: result.message, ok: true });
  }, [item]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const [latest, ...rest] = history;
    setItem(cloneItem(latest.snapshot));
    setHistory(rest);
    setTotalCost((prev) => Math.max(0, Number((prev - latest.costExaltEq).toFixed(2))));
    setLastMessage({ text: `Reverted: ${latest.action}`, ok: true });
  }, [history]);

  const handleReset = useCallback(() => {
    const fresh = createBaseItem(item.base, item.ilvl);
    setItem(fresh);
    setHistory([]);
    setTotalCost(0);
    setActiveOmens([]);
    setLastMessage({
      text: `Reset ${item.base.name} (ilvl ${item.ilvl}) to Normal.`,
      ok: true,
    });
  }, [item.base, item.ilvl]);

  const handleSaveCraft = useCallback(
    (note?: string) => {
      const saved: SavedCraft = {
        id: makeId("craft"),
        savedAt: Date.now(),
        note: note?.trim() || undefined,
        item: cloneItem(item),
        totalCostExaltEq: totalCost,
        stepsCount: history.length,
      };
      setSavedCrafts((prev) => {
        const next = [saved, ...prev];
        persistStash(next);
        return next;
      });
      setLastMessage({
        text: `Saved "${item.customName || item.base.name}" to your Stash.`,
        ok: true,
      });
    },
    [item, totalCost, history.length, persistStash]
  );

  const handleLoadBaseInSimulator = useCallback((baseId: string, ilvl: number) => {
    const exact = BASE_ITEMS.find((b) => b.id === baseId);
    if (!exact) {
      setBannerError({
        code: "BASE_NOT_FOUND",
        message: `Requested base item "${baseId}" was not found in the PoE 2 base catalog.`,
        details: `Loaded fallback base "${BASE_ITEMS[0]?.name ?? "default"}" at ilvl ${ilvl} instead.`,
        hint: "You can manually choose any base item from the Base Item Selector on the left of the Simulator.",
        timestamp: new Date().toISOString(),
      });
    }
    const found = exact ?? BASE_ITEMS[0];
    const fresh = createBaseItem(found, ilvl);
    setItem(fresh);
    setHistory([]);
    setTotalCost(0);
    setActiveOmens([]);
    setLastMessage({
      text: `Loaded ${found.name} (ilvl ${ilvl}) into the Simulator.`,
      ok: true,
    });
    setActiveTab("simulator");
  }, []);

  const handleImportItem = useCallback((imported: CraftedItem) => {
    setItem(cloneItem(imported));
    setHistory([]);
    setTotalCost(0);
    setActiveOmens([]);
    setImportModalOpen(false);
    setActiveTab("simulator");
    setLastMessage({
      text: `Imported "${imported.customName || imported.base.name}" into Simulator.`,
      ok: true,
    });
  }, []);

  const handleLoadSavedCraft = useCallback((saved: SavedCraft) => {
    setItem(cloneItem(saved.item));
    setHistory([]);
    setTotalCost(saved.totalCostExaltEq);
    setActiveOmens([]);
    setActiveTab("simulator");
    setLastMessage({
      text: `Loaded "${saved.item.customName || saved.item.base.name}" from Saved Stash.`,
      ok: true,
    });
  }, []);

  const handleDeleteSavedCraft = useCallback(
    (id: string) => {
      setSavedCrafts((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persistStash(next);
        return next;
      });
    },
    [persistStash]
  );

  const filteredStash = useMemo(() => {
    const q = stashSearch.trim().toLowerCase();
    if (!q) return savedCrafts;
    return savedCrafts.filter((c) => {
      return (
        c.item.customName.toLowerCase().includes(q) ||
        c.item.base.name.toLowerCase().includes(q) ||
        c.item.base.subClass.toLowerCase().includes(q) ||
        (c.note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [savedCrafts, stashSearch]);

  const stashTotalExalts = useMemo(
    () => savedCrafts.reduce((sum, c) => sum + c.totalCostExaltEq, 0),
    [savedCrafts]
  );

  const navTabs: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "simulator", label: "Simulator", icon: <Hammer className="w-4 h-4" /> },
    { id: "mods", label: "Mod Browser", icon: <Database className="w-4 h-4" /> },
    { id: "guides", label: "Crafting Guides", icon: <BookOpen className="w-4 h-4" /> },
    {
      id: "stash",
      label: "Saved Stash",
      icon: <Archive className="w-4 h-4" />,
      badge: savedCrafts.length,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#c89b54]/20 bg-[#09090d]/92 backdrop-blur-md">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5 h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#c89b54]/30 via-[#8c5a1e]/25 to-[#171722] border border-[#c89b54]/50 shadow-inner">
              <Flame className="w-5 h-5 text-[#e8c786] group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm sm:text-base font-bold tracking-[0.14em] text-[#f3dfb8]">
                  WRAECLAST FORGE
                </span>
                <span className="rounded bg-[#c89b54]/15 border border-[#c89b54]/45 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e8c786]">
                  PoE 2 1.0
                </span>
              </div>
              <p className="hidden xl:block text-[11px] text-[#8e8679] leading-none mt-0.5">
                Crafting Simulator • Mod Weights • Omen &amp; Abyssal Workbench
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 rounded-xl border border-white/10 bg-[#101018]/90 p-1">
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs lg:text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-[#c89b54]/20 text-[#f5e0b7] border border-[#c89b54]/55 shadow-sm shadow-[#c89b54]/15"
                      : "text-[#a79f91] border border-transparent hover:text-[#f0e6d5] hover:bg-white/[0.03]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
                        active
                          ? "bg-[#c89b54] text-[#09090d]"
                          : "bg-white/10 text-[#d7cfc2]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://poe2db.tw/us/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#14141f] px-3 py-1.5 text-xs font-medium text-[#c5bdb0] hover:border-[#c89b54]/45 hover:text-[#f0d8a8] transition-colors"
            >
              PoE2DB
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                session.connected
                  ? "border-emerald-500/45 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-950/60"
                  : "border-[#c89b54]/45 bg-[#c89b54]/15 text-[#f3d9a4] hover:bg-[#c89b54]/25"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  session.connected
                    ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : "bg-[#c89b54]"
                }`}
              />
              <Link2 className="w-3.5 h-3.5 hidden sm:inline" />
              <span className="truncate max-w-[130px] sm:max-w-none">
                {session.connected
                  ? session.accountName || "PoE 2 Connected"
                  : "Link PoE 2 / Import"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <div className="md:hidden border-t border-white/5 px-2 py-1.5 flex items-center gap-1 overflow-x-auto">
          {navTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[#c89b54]/20 text-[#f5e0b7] border border-[#c89b54]/50"
                    : "text-[#9e9689] border border-transparent"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.badge === "number" && (
                  <span className="rounded-full bg-white/10 px-1.5 font-mono text-[10px]">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 mx-auto w-full max-w-[1600px] px-3 sm:px-5 py-5 space-y-4">
        {bannerError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/45 bg-gradient-to-r from-rose-950/80 via-[#1a1016]/95 to-[#141019]/95 p-4 shadow-lg shadow-rose-950/30"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-rose-500/20 border border-rose-400/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-200">
                      {bannerError.code}
                    </span>
                    <h3 className="text-sm font-semibold text-rose-100">
                      {bannerError.message}
                    </h3>
                  </div>
                  {bannerError.details && (
                    <p className="text-xs font-mono text-rose-200/80 break-words">
                      Details: {bannerError.details}
                    </p>
                  )}
                  <p className="text-xs text-[#e3cfa6]">
                    <strong className="text-[#f3d9a4]">Suggested Fix:</strong> {bannerError.hint}
                  </p>
                  {bannerError.actionLabel && bannerError.onAction && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={bannerError.onAction}
                        className="rounded-md border border-rose-400/45 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors cursor-pointer"
                      >
                        {bannerError.actionLabel}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                aria-label="Dismiss error"
                className="rounded-md p-1 text-rose-300/80 hover:bg-rose-500/20 hover:text-rose-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {bannerNotice && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{bannerNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              aria-label="Dismiss notice"
              className="rounded-md p-1 text-emerald-300/80 hover:bg-emerald-500/20 hover:text-emerald-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === "simulator" && (
          <CraftingSimulator
            item={item}
            onItemChange={handleItemChange}
            activeOmens={activeOmens}
            onToggleOmen={handleToggleOmen}
            onClearOmens={handleClearOmens}
            history={history}
            onApplyCurrency={handleApplyCurrency}
            onRevealDesecrated={handleRevealDesecrated}
            onRerollDesecrated={handleRerollDesecrated}
            onUndo={handleUndo}
            onReset={handleReset}
            onSaveCraft={handleSaveCraft}
            onOpenImport={() => setImportModalOpen(true)}
            totalCost={totalCost}
            lastMessage={lastMessage}
          />
        )}

        {activeTab === "mods" && (
          <ModBrowser onPracticeInSimulator={handleLoadBaseInSimulator} />
        )}

        {activeTab === "guides" && (
          <CraftingGuides onLoadBaseInSimulator={handleLoadBaseInSimulator} />
        )}

        {activeTab === "stash" && (
          <div className="space-y-5">
            <div className="poe-card rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Archive className="w-4 h-4 text-[#c89b54]" />
                  <h2 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f0d8a8]">
                    Saved Crafting Stash
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#9e9689] mt-0.5">
                  {savedCrafts.length} saved {savedCrafts.length === 1 ? "item" : "items"} stored locally •{" "}
                  <span className="font-mono text-[#e8c786]">
                    {stashTotalExalts.toFixed(1)} Exalted eq.
                  </span>{" "}
                  simulated total
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7c756a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stashSearch}
                    onChange={(e) => setStashSearch(e.target.value)}
                    placeholder="Filter stash..."
                    className="rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] pl-9 pr-3 py-1.5 text-sm text-[#e6dfd3] placeholder:text-[#666057] focus:border-[#c89b54] focus:outline-none"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#14141f] px-3 py-1.5 text-xs text-[#c5bdb0] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={stashShowAdvanced}
                    onChange={(e) => setStashShowAdvanced(e.target.checked)}
                    className="accent-[#c89b54]"
                  />
                  Advanced Tiers
                </label>
              </div>
            </div>

            {filteredStash.length === 0 ? (
              <div className="poe-card rounded-xl p-10 text-center space-y-3">
                <Archive className="w-10 h-10 text-[#c89b54]/50 mx-auto" />
                <h3 className="font-display text-lg text-[#f0d8a8]">
                  {savedCrafts.length === 0 ? "Your Stash is Empty" : "No Matching Saved Crafts"}
                </h3>
                <p className="text-sm text-[#9e9689] max-w-md mx-auto">
                  {savedCrafts.length === 0
                    ? "Craft an item in the Simulator and click \"Save to Stash\" to archive your best rolls and compare crafting budgets."
                    : "Try clearing your search filter to see all saved items."}
                </p>
                {savedCrafts.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("simulator")}
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#b8863b] via-[#c89b54] to-[#a97830] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0b0b10] hover:brightness-110 transition-all cursor-pointer"
                  >
                    <Hammer className="w-4 h-4" />
                    Go to Crafting Simulator
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
                {filteredStash.map((saved) => (
                  <div
                    key={saved.id}
                    className="poe-card rounded-xl p-4 flex flex-col gap-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#9e9689]">
                      <span className="font-mono">
                        {new Date(saved.savedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-[#e8c786]">
                          <Coins className="w-3 h-3 text-[#c89b54]" />
                          {saved.totalCostExaltEq.toFixed(1)} Ex
                        </span>
                        <span className="text-white/20">•</span>
                        <span className="font-mono">{saved.stepsCount} steps</span>
                      </div>
                    </div>

                    {saved.note && (
                      <div className="rounded-lg border border-[#c89b54]/20 bg-[#c89b54]/[0.06] px-3 py-1.5 text-xs text-[#e3cfa6] italic">
                        &ldquo;{saved.note}&rdquo;
                      </div>
                    )}

                    <ItemTooltip
                      item={saved.item}
                      showAdvanced={stashShowAdvanced}
                      onToggleAdvanced={() => setStashShowAdvanced((v) => !v)}
                      compact
                    />

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedCraft(saved)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#c89b54]/20 border border-[#c89b54]/50 px-3 py-2 text-xs font-semibold text-[#f3d9a4] hover:bg-[#c89b54]/30 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Load in Simulator
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedCraft(saved.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/60 hover:border-rose-500/60 transition-colors cursor-pointer"
                        title="Delete saved craft"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Account & Item Import Modal */}
      <AccountImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        session={session}
        onImportItem={handleImportItem}
        onRefreshSession={fetchPoeSession}
      />
    </div>
  );
}
