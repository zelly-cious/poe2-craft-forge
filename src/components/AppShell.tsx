"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Coins,
  Database,
  Dices,
  ExternalLink,
  Flame,
  Hammer,
  Link2,
  RotateCcw,
  Search,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BASE_ITEMS } from "@/lib/poe2/bases";
import {
  getCachedClassCatalog,
  loadClassCatalog,
  loadManifest,
} from "@/lib/poe2/catalog";
import { CURRENCY_MAP, OMEN_MAP } from "@/lib/poe2/currencies";
import {
  clearDiagnostics,
  getDiagnostics,
  pushDiagnostic,
  subscribeDiagnostics,
} from "@/lib/poe2/diagnostics";
import {
  applyAnoint,
  applyCurrency,
  createBaseItem,
  rerollDesecratedChoices,
  revealDesecratedChoice,
} from "@/lib/poe2/engine";
import {
  isSoundMuted,
  playCraftSound,
  setSoundMuted,
  type CraftSoundKind,
} from "@/lib/poe2/audio";
import { MOD_POOL } from "@/lib/poe2/mods";
import type {
  AnointNotable,
  Checkpoint,
  CraftedItem,
  CraftingLogEntry,
  CurrencyId,
  DiagnosticEntry,
  ItemSubClass,
  OmenId,
  Poe2ClassCatalog,
  Poe2DataManifest,
  PoeAccountSession,
  SavedCraft,
  TierDisplayMode,
} from "@/lib/poe2/types";
import { AccountImportModal } from "./AccountImportModal";
import { CraftingGuides } from "./CraftingGuides";
import { CraftingSimulator } from "./CraftingSimulator";
import { DiagnosticsDrawer } from "./DiagnosticsDrawer";
import { ItemTooltip } from "./ItemTooltip";
import { ModBrowser } from "./ModBrowser";
import { MonteCarloView } from "./MonteCarloView";

type TabId = "simulator" | "mods" | "autocraft" | "guides" | "stash";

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
const TIER_MODE_STORAGE_KEY = "poe2_forge_tier_mode";
const CHECKPOINTS_STORAGE_KEY = "poe2_forge_checkpoints";

function cloneItem(item: CraftedItem): CraftedItem {
  return JSON.parse(JSON.stringify(item)) as CraftedItem;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getSoundForCurrency(currencyId: CurrencyId): CraftSoundKind {
  if (
    currencyId === "exalted" ||
    currencyId === "greater_exalted" ||
    currencyId === "perfect_exalted"
  ) {
    return "exalt";
  }
  if (
    currencyId === "chaos" ||
    currencyId === "greater_chaos" ||
    currencyId === "perfect_chaos"
  ) {
    return "chaos";
  }
  if (currencyId === "vaal") {
    return "vaal";
  }
  if (
    currencyId === "reforge_bench" ||
    currencyId === "forgemark" ||
    currencyId === "greater_forgemark" ||
    currencyId === "perfect_forgemark" ||
    currencyId === "bloodmark"
  ) {
    return "reforge";
  }
  return "orb";
}

function getOAuthErrorHint(code: string): string {
  const upper = code.toUpperCase();
  if (upper.includes("UNCONFIGURED") || upper.includes("CLIENT_ID")) {
    return "Set POE_CLIENT_ID and POE_REDIRECT_URI in your environment variables after registering your app with oauth@grindinggear.com, or use Ctrl+C In-Game Item Paste right now.";
  }
  if (
    upper.includes("STATE") ||
    upper.includes("PKCE") ||
    upper.includes("COOKIE")
  ) {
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
  const [item, setItem] = useState<CraftedItem>(() =>
    createBaseItem(BASE_ITEMS[0], 82)
  );
  const [selectedSubClass, setSelectedSubClass] = useState<ItemSubClass>(
    () => BASE_ITEMS[0]?.subClass ?? "Bow"
  );
  const [activeOmens, setActiveOmens] = useState<OmenId[]>([]);
  const [history, setHistory] = useState<CraftingLogEntry[]>([]);
  const [totalCost, setTotalCost] = useState<number>(0);
  const [lastMessage, setLastMessage] = useState<{
    text: string;
    ok: boolean;
    errorCode?: string;
    errorHint?: string;
  } | null>(null);

  // PoE2DB 1.0 Manifest & Lazy Class Catalog
  const [manifest, setManifest] = useState<Poe2DataManifest | null>(null);
  const [fetchedCatalog, setFetchedCatalog] = useState<Poe2ClassCatalog | null>(
    null
  );
  const [loadingSubClass, setLoadingSubClass] = useState<ItemSubClass | null>(
    null
  );

  // Tier Mode ("coe" = T1 Best, "poe2" = In-Game High Best)
  const [tierMode, setTierMode] = useState<TierDisplayMode>("coe");

  // Checkpoints / Branching Snapshots
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);

  // Sound Mute state
  const [soundMuted, setSoundMutedState] = useState<boolean>(false);

  // Diagnostics Drawer state
  const [diagnosticsOpen, setDiagnosticsOpen] = useState<boolean>(false);
  const [diagnosticEntries, setDiagnosticEntries] = useState<DiagnosticEntry[]>(
    () => getDiagnostics()
  );

  // Dismissible structured error & notice banners
  const [bannerError, setBannerError] = useState<TroubleshootingError | null>(
    null
  );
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
      const details = err instanceof Error ? err.message : String(err);
      pushDiagnostic({
        severity: "error",
        source: "storage",
        code: "STASH_SAVE_FAILED",
        message: "Could not persist your Saved Stash to browser localStorage.",
        details,
        hint: "Your browser storage may be full or restricted. Try deleting older saved crafts in the Saved Stash tab.",
      });
      setBannerError({
        code: "STASH_SAVE_FAILED",
        message: "Could not persist your Saved Stash to browser localStorage.",
        details,
        hint: "Your browser storage may be full or restricted. Try deleting older saved crafts in the Saved Stash tab.",
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  const persistCheckpoints = useCallback((next: Checkpoint[]) => {
    try {
      window.localStorage.setItem(
        CHECKPOINTS_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch (err) {
      pushDiagnostic({
        severity: "warning",
        source: "storage",
        code: "CHECKPOINT_SAVE_FAILED",
        message: "Could not save Checkpoints to browser localStorage.",
        details: err instanceof Error ? err.message : String(err),
        hint: "Checkpoints will still work for your current session.",
      });
    }
  }, []);

  // Subscribe to global diagnostics store
  useEffect(() => {
    return subscribeDiagnostics((entries) => {
      setDiagnosticEntries(entries);
    });
  }, []);

  // Load PoE2DB 1.0 manifest on mount
  useEffect(() => {
    let cancelled = false;
    void loadManifest().then((res) => {
      if (cancelled) return;
      if ("error" in res) {
        pushDiagnostic({
          severity: "warning",
          source: "data",
          code: res.error.code,
          message: res.error.message,
          hint: res.error.hint,
        });
      } else {
        setManifest(res.manifest);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const classCatalog = useMemo(() => {
    const cached = getCachedClassCatalog(selectedSubClass);
    if (cached) return cached;
    return fetchedCatalog?.subClass === selectedSubClass
      ? fetchedCatalog
      : null;
  }, [selectedSubClass, fetchedCatalog]);

  const catalogLoading = !classCatalog && loadingSubClass === selectedSubClass;

  // Lazy-load class catalog whenever selectedSubClass changes
  useEffect(() => {
    if (getCachedClassCatalog(selectedSubClass)) {
      return;
    }

    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingSubClass(selectedSubClass);
      }
    });

    void loadClassCatalog(selectedSubClass).then((res) => {
      if (cancelled) return;
      if ("error" in res) {
        pushDiagnostic({
          severity: "error",
          source: "data",
          code: res.error.code,
          message: res.error.message,
          hint: res.error.hint,
        });
      } else {
        setFetchedCatalog(res.catalog);
        if (res.warning) {
          pushDiagnostic({
            severity: "warning",
            source: "data",
            code: res.warning.code,
            message: res.warning.message,
            hint: res.warning.hint,
          });
        }
      }
      setLoadingSubClass((prev) => (prev === selectedSubClass ? null : prev));
    });

    return () => {
      cancelled = true;
    };
  }, [selectedSubClass]);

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
        const code = errBody?.error?.code ?? `HTTP_${res.status}`;
        const message =
          errBody?.error?.message ??
          `Failed to check Path of Exile 2 account status (HTTP ${res.status}).`;
        const details =
          errBody?.error?.details ??
          `GET /api/auth/poe/status returned ${res.status} ${res.statusText}.`;
        const hint =
          errBody?.error?.hint ??
          "Verify the Next.js API server is running and try refreshing your session.";
        pushDiagnostic({
          severity: "warning",
          source: "api",
          code,
          message,
          details,
          hint,
        });
        setBannerError({
          code,
          message,
          details,
          hint,
          timestamp: errBody?.error?.timestamp ?? new Date().toISOString(),
          actionLabel: "Open Account Status",
          onAction: () => {
            setBannerError(null);
            setImportModalOpen(true);
          },
        });
        return;
      }
      const data = (await res.json()) as PoeAccountSession &
        StructuredApiErrorBody;
      if (data.ok === false && data.error) {
        const code = data.error.code ?? "POE_STATUS_ERROR";
        const message =
          data.error.message ??
          "Path of Exile 2 session check returned an error.";
        const hint =
          data.error.hint ??
          "Open 'Link PoE 2 / Import' to inspect OAuth status.";
        pushDiagnostic({
          severity: "warning",
          source: "oauth",
          code,
          message,
          details: data.error.details,
          hint,
        });
        setBannerError({
          code,
          message,
          details: data.error.details,
          hint,
          timestamp: data.error.timestamp ?? new Date().toISOString(),
        });
        return;
      }
      setSession(data);
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      pushDiagnostic({
        severity: "warning",
        source: "api",
        code: "POE_STATUS_NETWORK_ERROR",
        message:
          "Network error while checking Path of Exile 2 account connection.",
        details,
        hint: "Offline crafting, Mod Browser, and Ctrl+C item import all work without a server connection.",
      });
      setBannerError({
        code: "POE_STATUS_NETWORK_ERROR",
        message:
          "Network error while checking Path of Exile 2 account connection.",
        details,
        hint: "Offline crafting, Mod Browser, and Ctrl+C item import all work without a server connection.",
        timestamp: new Date().toISOString(),
      });
    }
  }, []);

  // Hydrate browser-only state (Saved Stash, Tier Mode, Checkpoints, Sound Mute, OAuth redirect params, session status) on mount
  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled) return;

      // 0. Sync sound mute & tierMode & checkpoints from localStorage
      setSoundMutedState(isSoundMuted());

      try {
        const storedTier = window.localStorage.getItem(TIER_MODE_STORAGE_KEY);
        if (storedTier === "coe" || storedTier === "poe2") {
          setTierMode(storedTier);
        }
      } catch {
        // Ignore storage read errors
      }

      try {
        const rawCp = window.localStorage.getItem(CHECKPOINTS_STORAGE_KEY);
        if (rawCp) {
          const parsedCp = JSON.parse(rawCp) as Checkpoint[];
          if (Array.isArray(parsedCp)) {
            setCheckpoints(parsedCp);
          }
        }
      } catch {
        // Ignore checkpoint hydration errors
      }

      // 1. Load saved stash from localStorage
      try {
        const raw = window.localStorage.getItem(STASH_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedCraft[];
          if (Array.isArray(parsed)) {
            setSavedCrafts(parsed);
          } else {
            pushDiagnostic({
              severity: "warning",
              source: "storage",
              code: "STASH_CORRUPT_FORMAT",
              message:
                "Saved Stash data in browser storage had an unexpected format.",
              details: `Expected an array under localStorage key "${STASH_STORAGE_KEY}".`,
              hint: "Your simulator still works normally. Saving a new craft will reinitialize your local stash cleanly.",
            });
            setBannerError({
              code: "STASH_CORRUPT_FORMAT",
              message:
                "Saved Stash data in browser storage had an unexpected format.",
              details: `Expected an array under localStorage key "${STASH_STORAGE_KEY}".`,
              hint: "Your simulator still works normally. Saving a new craft will reinitialize your local stash cleanly.",
              timestamp: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        const details = err instanceof Error ? err.message : String(err);
        pushDiagnostic({
          severity: "error",
          source: "storage",
          code: "STASH_LOAD_FAILED",
          message:
            "Failed to read your Saved Stash from browser localStorage.",
          details,
          hint: "Check that browser storage/cookies are enabled for this site (some private/incognito modes block localStorage).",
        });
        setBannerError({
          code: "STASH_LOAD_FAILED",
          message:
            "Failed to read your Saved Stash from browser localStorage.",
          details,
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
          const hint = getOAuthErrorHint(code);
          pushDiagnostic({
            severity: "error",
            source: "oauth",
            code,
            message: "Path of Exile 2 account linking failed.",
            details: detail,
            hint,
          });
          setBannerError({
            code,
            message: "Path of Exile 2 account linking failed.",
            details: detail,
            hint,
            timestamp: new Date().toISOString(),
            actionLabel: "Open Account Setup",
            onAction: () => setImportModalOpen(true),
          });
        } else if (authStatus === "unconfigured") {
          const hint = getOAuthErrorHint("UNCONFIGURED");
          pushDiagnostic({
            severity: "warning",
            source: "oauth",
            code: "POE_OAUTH_UNCONFIGURED",
            message: "GGG OAuth 2.0 is not configured on this deployment yet.",
            details:
              "The server is missing POE_CLIENT_ID (required by pathofexile.com OAuth).",
            hint,
          });
          setBannerError({
            code: "POE_OAUTH_UNCONFIGURED",
            message: "GGG OAuth 2.0 is not configured on this deployment yet.",
            details:
              "The server is missing POE_CLIENT_ID (required by pathofexile.com OAuth).",
            hint,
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

  // Active mod pool for engine & Monte Carlo
  const externalModPool = useMemo(() => {
    if (classCatalog && classCatalog.subClass === item.base.subClass) {
      return {
        mods: classCatalog.mods,
        desecratedMods: classCatalog.desecratedMods,
      };
    }
    const cached = getCachedClassCatalog(item.base.subClass);
    if (cached) {
      return { mods: cached.mods, desecratedMods: cached.desecratedMods };
    }
    return undefined;
  }, [classCatalog, item.base.subClass]);

  const activeModPool = useMemo(() => {
    if (externalModPool?.mods && externalModPool.mods.length > 0) {
      return externalModPool.mods;
    }
    return MOD_POOL;
  }, [externalModPool]);

  // Handlers
  const handleToggleTierMode = useCallback(() => {
    setTierMode((prev) => {
      const next: TierDisplayMode = prev === "coe" ? "poe2" : "coe";
      try {
        window.localStorage.setItem(TIER_MODE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    playCraftSound("click");
  }, []);

  const handleToggleMute = useCallback(() => {
    setSoundMutedState((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) {
        playCraftSound("click");
      }
      return next;
    });
  }, []);

  const handleSelectSubClass = useCallback((subClass: ItemSubClass) => {
    setSelectedSubClass(subClass);
  }, []);

  const handleItemChange = useCallback(
    (nextItem: CraftedItem) => {
      const baseSwitched = nextItem.id !== item.id;
      setItem(nextItem);
      if (nextItem.base.subClass !== selectedSubClass) {
        setSelectedSubClass(nextItem.base.subClass);
      }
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
    [item.id, selectedSubClass]
  );

  const handleToggleOmen = useCallback((id: OmenId) => {
    playCraftSound("click");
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
    (currencyId: CurrencyId, repeatCount = 1) => {
      const iterations = Math.max(1, Math.min(20, Math.floor(repeatCount)));

      if (currencyId === "scour_reset") {
        const res = applyCurrency(item, currencyId, activeOmens, externalModPool);
        if (!res.success) {
          playCraftSound("error");
          pushDiagnostic({
            severity: "error",
            source: "craft",
            code: res.errorCode ?? "CRAFTING_RULE_BLOCKED",
            message: res.message,
            hint: res.errorHint,
          });
          setLastMessage({
            text: res.message,
            ok: false,
            errorCode: res.errorCode,
            errorHint: res.errorHint,
          });
          return;
        }
        playCraftSound("orb");
        setItem(res.item);
        setHistory([]);
        setTotalCost(0);
        setActiveOmens([]);
        setLastMessage({ text: res.message, ok: true });
        return;
      }

      let currentItem = item;
      let currentOmens = activeOmens;
      const newEntries: CraftingLogEntry[] = [];
      let addedCost = 0;
      let lastSuccessMessage = "";
      let stopError: {
        message: string;
        code?: string;
        hint?: string;
      } | null = null;

      const currencyName = CURRENCY_MAP[currencyId]?.name ?? currencyId;

      for (let i = 0; i < iterations; i++) {
        const res = applyCurrency(
          currentItem,
          currencyId,
          currentOmens,
          externalModPool
        );

        if (!res.success) {
          stopError = {
            message: res.message,
            code: res.errorCode,
            hint: res.errorHint,
          };
          pushDiagnostic({
            severity: "error",
            source: "craft",
            code: res.errorCode ?? "CRAFTING_RULE_BLOCKED",
            message: res.message,
            hint: res.errorHint,
          });
          break;
        }

        const entry: CraftingLogEntry = {
          id: makeId("log"),
          timestamp: Date.now() + i,
          action: currencyName,
          currencyId,
          omensConsumed: res.omensConsumed,
          details: res.message,
          costExaltEq: res.costExaltEq,
          snapshot: cloneItem(currentItem),
        };
        newEntries.unshift(entry);
        currentItem = res.item;
        addedCost = Number((addedCost + res.costExaltEq).toFixed(2));
        if (res.omensConsumed.length > 0) {
          currentOmens = currentOmens.filter(
            (o) => !res.omensConsumed.includes(o)
          );
        }
        lastSuccessMessage = res.message;
      }

      if (newEntries.length === 0 && stopError) {
        playCraftSound("error");
        setLastMessage({
          text: stopError.message,
          ok: false,
          errorCode: stopError.code,
          errorHint: stopError.hint,
        });
        return;
      }

      playCraftSound(getSoundForCurrency(currencyId));
      setHistory((prev) => [...newEntries, ...prev].slice(0, 60));
      setItem(currentItem);
      setTotalCost((prev) => Number((prev + addedCost).toFixed(2)));
      setActiveOmens(currentOmens);

      if (iterations > 1) {
        const summaryText = stopError
          ? `Applied ${currencyName} ×${newEntries.length}/${iterations} (stopped: ${stopError.message})`
          : `Applied ${currencyName} ×${newEntries.length}. ${lastSuccessMessage}`;
        setLastMessage({ text: summaryText, ok: true });
      } else {
        setLastMessage({ text: lastSuccessMessage, ok: true });
      }
    },
    [item, activeOmens, externalModPool]
  );

  const handleApplyAnoint = useCallback(
    (notable: AnointNotable) => {
      const res = applyAnoint(item, notable);
      if (!res.success) {
        playCraftSound("error");
        pushDiagnostic({
          severity: "error",
          source: "craft",
          code: res.errorCode ?? "ANOINT_FAILED",
          message: res.message,
          hint: res.errorHint,
        });
        setLastMessage({
          text: res.message,
          ok: false,
          errorCode: res.errorCode,
          errorHint: res.errorHint,
        });
        return;
      }

      playCraftSound("anoint");
      const entry: CraftingLogEntry = {
        id: makeId("log"),
        timestamp: Date.now(),
        action: `Anoint: ${notable.name}`,
        currencyId: "delirium_anoint",
        omensConsumed: res.omensConsumed,
        details: res.message,
        costExaltEq: res.costExaltEq,
        snapshot: cloneItem(item),
      };
      setHistory((prev) => [entry, ...prev].slice(0, 60));
      setItem(res.item);
      setTotalCost((prev) => Number((prev + res.costExaltEq).toFixed(2)));
      setLastMessage({ text: res.message, ok: true });
    },
    [item]
  );

  const handleRevealDesecrated = useCallback(
    (choiceIndex: number) => {
      const result = revealDesecratedChoice(item, choiceIndex);
      if (!result.success) {
        playCraftSound("error");
        pushDiagnostic({
          severity: "error",
          source: "craft",
          code: result.errorCode ?? "DESECRATED_REVEAL_FAILED",
          message: result.message,
          hint: result.errorHint,
        });
        setLastMessage({
          text: result.message,
          ok: false,
          errorCode: result.errorCode,
          errorHint: result.errorHint,
        });
        return;
      }
      playCraftSound("success");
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
    const result = rerollDesecratedChoices(item, externalModPool);
    if (!result.success) {
      playCraftSound("error");
      pushDiagnostic({
        severity: "error",
        source: "craft",
        code: result.errorCode ?? "DESECRATED_REROLL_FAILED",
        message: result.message,
        hint: result.errorHint,
      });
      setLastMessage({
        text: result.message,
        ok: false,
        errorCode: result.errorCode,
        errorHint: result.errorHint,
      });
      return;
    }
    playCraftSound("chaos");
    setItem(result.item);
    setLastMessage({ text: result.message, ok: true });
  }, [item, externalModPool]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const [latest, ...rest] = history;
    playCraftSound("click");
    setItem(cloneItem(latest.snapshot));
    setHistory(rest);
    setTotalCost((prev) =>
      Math.max(0, Number((prev - latest.costExaltEq).toFixed(2)))
    );
    setLastMessage({ text: `Reverted: ${latest.action}`, ok: true });
  }, [history]);

  const handleReset = useCallback(() => {
    playCraftSound("orb");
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

  // Checkpoints handlers
  const handleSaveCheckpoint = useCallback(
    (name?: string) => {
      playCraftSound("click");
      setCheckpoints((prev) => {
        const cp: Checkpoint = {
          id: makeId("cp"),
          name: name?.trim() || `Checkpoint #${prev.length + 1}`,
          createdAt: Date.now(),
          item: cloneItem(item),
          totalCost,
          stepsCount: history.length,
        };
        const next = [cp, ...prev].slice(0, 20);
        persistCheckpoints(next);
        setLastMessage({
          text: `Saved checkpoint "${cp.name}" (${item.base.name}).`,
          ok: true,
        });
        return next;
      });
    },
    [item, totalCost, history.length, persistCheckpoints]
  );

  const handleRestoreCheckpoint = useCallback(
    (id: string) => {
      const target = checkpoints.find((c) => c.id === id);
      if (!target) return;
      playCraftSound("orb");
      setItem(cloneItem(target.item));
      setSelectedSubClass(target.item.base.subClass);
      setTotalCost(target.totalCost);
      setActiveOmens([]);
      setLastMessage({
        text: `Restored checkpoint "${target.name}".`,
        ok: true,
      });
    },
    [checkpoints]
  );

  const handleDeleteCheckpoint = useCallback(
    (id: string) => {
      setCheckpoints((prev) => {
        const next = prev.filter((c) => c.id !== id);
        persistCheckpoints(next);
        return next;
      });
    },
    [persistCheckpoints]
  );

  const handleSaveCraft = useCallback(
    (note?: string) => {
      playCraftSound("success");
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

  const handleLoadBaseInSimulator = useCallback(
    async (baseId: string, ilvl: number, subClass?: ItemSubClass) => {
      if (subClass) {
        setSelectedSubClass(subClass);
      }

      const cachedCat = subClass ? getCachedClassCatalog(subClass) : null;
      let found =
        cachedCat?.bases.find((b) => b.id === baseId) ??
        classCatalog?.bases.find((b) => b.id === baseId) ??
        BASE_ITEMS.find((b) => b.id === baseId);

      if (!found && subClass) {
        const res = await loadClassCatalog(subClass);
        if (!("error" in res)) {
          setFetchedCatalog(res.catalog);
          found =
            res.catalog.bases.find((b) => b.id === baseId) ??
            res.catalog.bases[0];
        } else {
          pushDiagnostic({
            severity: "error",
            source: "data",
            code: res.error.code,
            message: res.error.message,
            hint: res.error.hint,
          });
        }
      }

      if (!found) {
        pushDiagnostic({
          severity: "warning",
          source: "data",
          code: "BASE_NOT_FOUND",
          message: `Requested base item "${baseId}" was not found in the PoE 2 base catalog.`,
          details: `Loaded fallback base "${BASE_ITEMS[0]?.name ?? "default"}" at ilvl ${ilvl} instead.`,
          hint: "You can manually choose any base item from the Base Item Selector on the left of the Simulator.",
        });
        setBannerError({
          code: "BASE_NOT_FOUND",
          message: `Requested base item "${baseId}" was not found in the PoE 2 base catalog.`,
          details: `Loaded fallback base "${BASE_ITEMS[0]?.name ?? "default"}" at ilvl ${ilvl} instead.`,
          hint: "You can manually choose any base item from the Base Item Selector on the left of the Simulator.",
          timestamp: new Date().toISOString(),
        });
      }

      const resolved = found ?? BASE_ITEMS[0];
      const fresh = createBaseItem(resolved, ilvl);
      playCraftSound("click");
      setSelectedSubClass(resolved.subClass);
      setItem(fresh);
      setHistory([]);
      setTotalCost(0);
      setActiveOmens([]);
      setLastMessage({
        text: `Loaded ${resolved.name} (ilvl ${ilvl}) into the Simulator.`,
        ok: true,
      });
      setActiveTab("simulator");
    },
    [classCatalog]
  );

  const handleLoadMonteCarloItem = useCallback((loaded: CraftedItem) => {
    playCraftSound("success");
    const cloned = cloneItem(loaded);
    setSelectedSubClass(cloned.base.subClass);
    setItem(cloned);
    setHistory([]);
    setTotalCost(0);
    setActiveOmens([]);
    setActiveTab("simulator");
    setLastMessage({
      text: `Loaded winning Auto-Craft "${cloned.customName || cloned.base.name}" into Simulator.`,
      ok: true,
    });
  }, []);

  const handleImportItem = useCallback((imported: CraftedItem) => {
    playCraftSound("success");
    const cloned = cloneItem(imported);
    setSelectedSubClass(cloned.base.subClass);
    setItem(cloned);
    setHistory([]);
    setTotalCost(0);
    setActiveOmens([]);
    setImportModalOpen(false);
    setActiveTab("simulator");
    setLastMessage({
      text: `Imported "${cloned.customName || cloned.base.name}" into Simulator.`,
      ok: true,
    });
  }, []);

  const handleLoadSavedCraft = useCallback((saved: SavedCraft) => {
    playCraftSound("click");
    const cloned = cloneItem(saved.item);
    setSelectedSubClass(cloned.base.subClass);
    setItem(cloned);
    setHistory([]);
    setTotalCost(saved.totalCostExaltEq);
    setActiveOmens([]);
    setActiveTab("simulator");
    setLastMessage({
      text: `Loaded "${cloned.customName || cloned.base.name}" from Saved Stash.`,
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

  const diagnosticCounts = useMemo(() => {
    let errors = 0;
    let warnings = 0;
    for (const e of diagnosticEntries) {
      if (e.severity === "error") errors += 1;
      else if (e.severity === "warning") warnings += 1;
    }
    return { errors, warnings, alertCount: errors + warnings };
  }, [diagnosticEntries]);

  const appContext = useMemo(
    () => ({
      activeTab,
      selectedSubClass,
      itemBase: item.base.name,
      itemRarity: item.rarity,
      itemIlvl: item.ilvl,
      tierMode,
      soundMuted,
      manifestLoaded: Boolean(manifest),
      manifestTotals: manifest
        ? { bases: manifest.totalBases, mods: manifest.totalMods }
        : null,
      activeOmens,
      totalCostEx: totalCost,
      checkpointsCount: checkpoints.length,
      savedCraftsCount: savedCrafts.length,
    }),
    [
      activeTab,
      selectedSubClass,
      item.base.name,
      item.rarity,
      item.ilvl,
      tierMode,
      soundMuted,
      manifest,
      activeOmens,
      totalCost,
      checkpoints.length,
      savedCrafts.length,
    ]
  );

  const navTabs: {
    id: TabId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "simulator",
      label: "Simulator",
      icon: <Hammer className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "mods",
      label: "Mod Browser",
      icon: <Database className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "autocraft",
      label: "Auto-Craft",
      icon: <Dices className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "guides",
      label: "Crafting Guides",
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: "stash",
      label: "Saved Stash",
      icon: <Archive className="w-3.5 h-3.5 shrink-0" />,
      badge: savedCrafts.length,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Header — Single Crisp Row at 1280px */}
      <header className="sticky top-0 z-40 border-b border-[#c89b54]/20 bg-[#09090d]/92 backdrop-blur-md">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5 h-16 flex items-center justify-between gap-2.5">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className="flex items-center gap-2 text-left group cursor-pointer shrink-0"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#c89b54]/30 via-[#8c5a1e]/25 to-[#171722] border border-[#c89b54]/50 shadow-inner shrink-0">
              <Flame className="w-4 h-4 text-[#e8c786] group-hover:scale-110 transition-transform" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-display text-sm font-bold tracking-[0.12em] text-[#f3dfb8]">
                  WRAECLAST FORGE
                </span>
                <span className="rounded bg-[#c89b54]/15 border border-[#c89b54]/45 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e8c786]">
                  PoE 2 1.0
                </span>
              </div>
              <p className="hidden xl:block text-[10px] text-[#8e8679] leading-none mt-0.5 whitespace-nowrap">
                {manifest
                  ? `${manifest.totalBases.toLocaleString()} Bases · ${manifest.totalMods.toLocaleString()} Mods · PoE2DB 1.0`
                  : "Crafting Simulator · Mod Weights · Workbench"}
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs — Single Row, Zero Wrapping */}
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 rounded-xl border border-white/10 bg-[#101018]/90 p-1 shrink-0">
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 lg:px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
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
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Audio Mute Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              title={
                soundMuted
                  ? "Unmute crafting sound effects"
                  : "Mute crafting sound effects"
              }
              aria-label={
                soundMuted
                  ? "Unmute crafting sound effects"
                  : "Mute crafting sound effects"
              }
              className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors cursor-pointer shrink-0 ${
                soundMuted
                  ? "border-white/10 bg-[#14141f] text-[#7c756a] hover:text-[#e6dfd3]"
                  : "border-[#c89b54]/30 bg-[#171722] text-[#e8c786] hover:border-[#c89b54]/60"
              }`}
            >
              {soundMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Diagnostics Drawer Button */}
            <button
              type="button"
              onClick={() => setDiagnosticsOpen(true)}
              title="Open Diagnostics & Error Log"
              aria-label="Open Diagnostics and Error Log"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                diagnosticCounts.errors > 0
                  ? "border-rose-500/45 bg-rose-950/40 text-rose-200 hover:bg-rose-950/60"
                  : diagnosticCounts.warnings > 0
                    ? "border-amber-500/40 bg-amber-950/35 text-amber-200 hover:bg-amber-950/55"
                    : "border-white/10 bg-[#14141f] text-[#c5bdb0] hover:border-[#c89b54]/45 hover:text-[#f0d8a8]"
              }`}
            >
              <Terminal className="w-3.5 h-3.5 shrink-0" />
              {diagnosticCounts.alertCount > 0 && (
                <span
                  className={`rounded-full px-1.5 font-mono text-[10px] font-bold ${
                    diagnosticCounts.errors > 0
                      ? "bg-rose-500/30 text-rose-100"
                      : "bg-amber-500/30 text-amber-100"
                  }`}
                >
                  {diagnosticCounts.alertCount}
                </span>
              )}
            </button>

            <a
              href="https://poe2db.tw/us/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#14141f] px-2.5 py-1.5 text-xs font-medium text-[#c5bdb0] hover:border-[#c89b54]/45 hover:text-[#f0d8a8] transition-colors whitespace-nowrap shrink-0"
            >
              PoE2DB
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                session.connected
                  ? "border-emerald-500/45 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-950/60"
                  : "border-[#c89b54]/45 bg-[#c89b54]/15 text-[#f3d9a4] hover:bg-[#c89b54]/25"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  session.connected
                    ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : "bg-[#c89b54]"
                }`}
              />
              <Link2 className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
              <span className="truncate max-w-[115px] sm:max-w-none">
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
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
                    <strong className="text-[#f3d9a4]">Suggested Fix:</strong>{" "}
                    {bannerError.hint}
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
            onApplyAnoint={handleApplyAnoint}
            onUndo={handleUndo}
            onReset={handleReset}
            onSaveCraft={handleSaveCraft}
            onOpenImport={() => setImportModalOpen(true)}
            totalCost={totalCost}
            lastMessage={lastMessage}
            selectedSubClass={selectedSubClass}
            onSelectSubClass={handleSelectSubClass}
            classCatalog={classCatalog}
            catalogLoading={catalogLoading}
            tierMode={tierMode}
            onToggleTierMode={handleToggleTierMode}
            checkpoints={checkpoints}
            onSaveCheckpoint={handleSaveCheckpoint}
            onRestoreCheckpoint={handleRestoreCheckpoint}
            onDeleteCheckpoint={handleDeleteCheckpoint}
          />
        )}

        {activeTab === "mods" && (
          <ModBrowser
            onPracticeBase={(baseId, ilvl, subClass) => {
              void handleLoadBaseInSimulator(baseId, ilvl, subClass);
            }}
            tierMode={tierMode}
            onToggleTierMode={handleToggleTierMode}
          />
        )}

        {activeTab === "autocraft" && (
          <MonteCarloView
            currentItem={item}
            availableMods={activeModPool}
            tierMode={tierMode}
            onLoadItemInSimulator={handleLoadMonteCarloItem}
            onReportError={pushDiagnostic}
          />
        )}

        {activeTab === "guides" && (
          <CraftingGuides
            onLoadBaseInSimulator={(baseId, ilvl, subClass) => {
              void handleLoadBaseInSimulator(baseId, ilvl, subClass);
            }}
          />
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
                  {savedCrafts.length} saved{" "}
                  {savedCrafts.length === 1 ? "item" : "items"} stored locally •{" "}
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
                  {savedCrafts.length === 0
                    ? "Your Stash is Empty"
                    : "No Matching Saved Crafts"}
                </h3>
                <p className="text-sm text-[#9e9689] max-w-md mx-auto">
                  {savedCrafts.length === 0
                    ? 'Craft an item in the Simulator and click "Save to Stash" to archive your best rolls and compare crafting budgets.'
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
                        <span className="font-mono">
                          {saved.stepsCount} steps
                        </span>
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
                      tierMode={tierMode}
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

      {/* Collapsible Diagnostics & Error Log Drawer */}
      <DiagnosticsDrawer
        isOpen={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        entries={diagnosticEntries}
        onClear={clearDiagnostics}
        appContext={appContext}
      />
    </div>
  );
}
