"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Filter,
  Loader2,
  Lock,
  Search,
  Skull,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { BASE_ITEMS } from "@/lib/poe2/bases";
import {
  ALL_SUBCLASSES,
  getCachedClassCatalog,
  loadClassCatalog,
} from "@/lib/poe2/catalog";
import { pushDiagnostic } from "@/lib/poe2/diagnostics";
import { calculateModOdds, formatTierLabel } from "@/lib/poe2/engine";
import { DESECRATED_MOD_POOL, MOD_POOL } from "@/lib/poe2/mods";
import type {
  AffixType,
  BaseItem,
  ItemCategory,
  ItemSubClass,
  ModDefinition,
  ModTag,
  ModTier,
  Poe2ClassCatalog,
  TierDisplayMode,
} from "@/lib/poe2/types";

export interface ModBrowserProps {
  onPracticeBase?: (
    baseId: string,
    ilvl: number,
    subClass?: ItemSubClass
  ) => void;
  tierMode?: TierDisplayMode;
  onToggleTierMode?: () => void;
}

type CategoryTabId =
  | "weapon_1h"
  | "weapon_2h"
  | "offhand"
  | "armour"
  | "jewellery"
  | "endgame";

const ONE_HAND_SUBCLASSES = new Set<ItemSubClass>([
  "Claw",
  "Dagger",
  "Wand",
  "One Hand Sword",
  "One Hand Axe",
  "One Hand Mace",
  "Sceptre",
  "Spear",
  "Flail",
]);

const CATEGORY_TABS: {
  id: CategoryTabId;
  label: string;
  match: (entry: (typeof ALL_SUBCLASSES)[number]) => boolean;
}[] = [
  {
    id: "weapon_1h",
    label: "1H Weapons",
    match: (e) => e.category === "weapon" && ONE_HAND_SUBCLASSES.has(e.subClass),
  },
  {
    id: "weapon_2h",
    label: "2H Weapons",
    match: (e) => e.category === "weapon" && !ONE_HAND_SUBCLASSES.has(e.subClass),
  },
  {
    id: "offhand",
    label: "Off-hand",
    match: (e) => e.category === "offhand",
  },
  {
    id: "armour",
    label: "Armour",
    match: (e) => e.category === "armour",
  },
  {
    id: "jewellery",
    label: "Jewellery",
    match: (e) => e.category === "jewellery",
  },
  {
    id: "endgame",
    label: "Jewels & Endgame",
    match: (e) =>
      e.category === "jewel" ||
      e.category === "waystone" ||
      e.category === "tablet",
  },
];

function getCategoryTabForSubClass(subClass: ItemSubClass): CategoryTabId {
  const entry = ALL_SUBCLASSES.find((s) => s.subClass === subClass);
  if (!entry) return "weapon_2h";
  const matched = CATEGORY_TABS.find((t) => t.match(entry));
  return matched?.id ?? "weapon_2h";
}

const TAG_STYLES: Partial<Record<ModTag, string>> = {
  life: "bg-rose-950/70 text-rose-300 border-rose-500/30",
  mana: "bg-blue-950/70 text-blue-300 border-blue-500/30",
  defence: "bg-slate-800/80 text-slate-200 border-slate-500/30",
  armour: "bg-stone-800/80 text-stone-300 border-stone-500/30",
  evasion: "bg-emerald-950/60 text-emerald-300 border-emerald-500/30",
  energy_shield: "bg-cyan-950/70 text-cyan-300 border-cyan-500/30",
  physical: "bg-zinc-800/80 text-zinc-200 border-zinc-400/30",
  fire: "bg-orange-950/70 text-orange-300 border-orange-500/30",
  cold: "bg-sky-950/70 text-sky-300 border-sky-500/30",
  lightning: "bg-amber-950/70 text-amber-300 border-amber-500/30",
  chaos: "bg-purple-950/70 text-purple-300 border-purple-500/30",
  elemental: "bg-yellow-950/60 text-yellow-200 border-yellow-500/30",
  attack: "bg-red-950/70 text-red-300 border-red-500/30",
  caster: "bg-indigo-950/70 text-indigo-300 border-indigo-500/30",
  speed: "bg-teal-950/70 text-teal-300 border-teal-500/30",
  critical: "bg-fuchsia-950/70 text-fuchsia-300 border-fuchsia-500/30",
  attribute: "bg-amber-950/50 text-amber-200 border-amber-500/25",
  resistance: "bg-emerald-950/60 text-emerald-200 border-emerald-500/25",
  gem: "bg-violet-950/70 text-violet-200 border-violet-500/35",
  spirit: "bg-yellow-950/70 text-yellow-300 border-yellow-400/35",
  minion: "bg-teal-950/70 text-teal-200 border-teal-400/30",
  desecrated: "bg-[#52d681]/15 text-[#52d681] border-[#52d681]/40",
  ailment: "bg-pink-950/70 text-pink-300 border-pink-500/30",
  waystone: "bg-amber-950/70 text-amber-300 border-amber-400/35",
  tablet: "bg-cyan-950/70 text-cyan-200 border-cyan-400/35",
  jewel: "bg-emerald-950/70 text-emerald-300 border-emerald-400/35",
};

function formatRangeTemplate(
  template: string,
  values: [number, number][]
): string {
  let idx = 0;
  return template.replace(/#/g, () => {
    const pair = values[idx++];
    if (!pair) return "#";
    return pair[0] === pair[1] ? `${pair[0]}` : `(${pair[0]}–${pair[1]})`;
  });
}

function formatPct(pct: number): string {
  if (pct <= 0) return "0%";
  if (pct < 0.01) return "<0.01%";
  if (pct < 1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(1)}%`;
}

function formatAttempts(attempts: number): string {
  if (!Number.isFinite(attempts) || attempts <= 0) return "—";
  if (attempts >= 1000) return `${(attempts / 1000).toFixed(1)}k`;
  if (attempts >= 100) return `${Math.round(attempts)}`;
  return attempts.toFixed(1);
}

function buildFallbackBase(subClass: ItemSubClass): BaseItem {
  const entry = ALL_SUBCLASSES.find((s) => s.subClass === subClass);
  const category: ItemCategory = entry?.category ?? "weapon";
  return {
    id: `fallback_${subClass.toLowerCase().replace(/\s+/g, "_")}`,
    name: subClass,
    category,
    subClass,
    reqLevel: 1,
    maxSockets: 0,
    stats: {},
    poe2dbSlug: entry?.slug ?? subClass,
  };
}

interface ComputedModRow {
  mod: ModDefinition;
  eligibleTiers: ModTier[];
  lockedTiers: ModTier[];
  modChancePct: number;
  t1ChancePct: number;
  expectedAttempts: number;
  totalSlotWeight: number;
  modWeight: number;
}

export function ModBrowser({
  onPracticeBase,
  tierMode,
  onToggleTierMode,
}: ModBrowserProps) {
  const [selectedSubClass, setSelectedSubClass] = useState<ItemSubClass>("Bow");
  const [activeCategoryTab, setActiveCategoryTab] =
    useState<CategoryTabId>("weapon_2h");
  const [selectedBaseId, setSelectedBaseId] = useState<string>(
    () =>
      BASE_ITEMS.find((b) => b.subClass === "Bow")?.id ??
      BASE_ITEMS[0]?.id ??
      ""
  );
  const [ilvl, setIlvl] = useState<number>(82);
  const [search, setSearch] = useState<string>("");
  const [slotFilter, setSlotFilter] = useState<
    "all" | "prefix" | "suffix" | "desecrated"
  >("all");
  const [selectedTag, setSelectedTag] = useState<ModTag | "all">("all");
  const [expandedMods, setExpandedMods] = useState<Record<string, boolean>>({});
  const [showLockedTiers, setShowLockedTiers] = useState<boolean>(true);
  const [localTierMode, setLocalTierMode] = useState<TierDisplayMode>("coe");

  const effectiveTierMode: TierDisplayMode = tierMode ?? localTierMode;
  const handleToggleTier = () => {
    if (onToggleTierMode) {
      onToggleTierMode();
    } else {
      setLocalTierMode((prev) => (prev === "coe" ? "poe2" : "coe"));
    }
  };

  // Lazy-loaded PoE2DB 1.0 class catalog
  const [fetchedCatalog, setFetchedCatalog] = useState<Poe2ClassCatalog | null>(
    null
  );
  const [loadingSubClass, setLoadingSubClass] = useState<ItemSubClass | null>(
    null
  );
  const [errorState, setErrorState] = useState<{
    subClass: ItemSubClass;
    message: string;
  } | null>(null);

  const catalog = useMemo(() => {
    const cached = getCachedClassCatalog(selectedSubClass);
    if (cached) return cached;
    return fetchedCatalog?.subClass === selectedSubClass
      ? fetchedCatalog
      : null;
  }, [selectedSubClass, fetchedCatalog]);

  const catalogLoading = !catalog && loadingSubClass === selectedSubClass;
  const catalogError =
    errorState?.subClass === selectedSubClass ? errorState.message : null;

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
        setErrorState({ subClass: selectedSubClass, message: res.error.message });
        pushDiagnostic({
          severity: "error",
          source: "data",
          code: res.error.code,
          message: res.error.message,
          hint: res.error.hint,
        });
      } else {
        setErrorState((prev) =>
          prev?.subClass === selectedSubClass ? null : prev
        );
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

  const subclassesInActiveTab = useMemo(() => {
    const tab =
      CATEGORY_TABS.find((t) => t.id === activeCategoryTab) ?? CATEGORY_TABS[0];
    return ALL_SUBCLASSES.filter(tab.match);
  }, [activeCategoryTab]);

  const basesForSubClass = useMemo(() => {
    if (catalog && catalog.subClass === selectedSubClass && catalog.bases.length > 0) {
      return catalog.bases;
    }
    const builtIn = BASE_ITEMS.filter((b) => b.subClass === selectedSubClass);
    return builtIn.length > 0 ? builtIn : [buildFallbackBase(selectedSubClass)];
  }, [catalog, selectedSubClass]);

  const selectedBase: BaseItem = useMemo(() => {
    return (
      basesForSubClass.find((b) => b.id === selectedBaseId) ??
      basesForSubClass[0] ??
      buildFallbackBase(selectedSubClass)
    );
  }, [basesForSubClass, selectedBaseId, selectedSubClass]);

  const handleSelectSubClass = (subClass: ItemSubClass) => {
    setSelectedSubClass(subClass);
    setActiveCategoryTab(getCategoryTabForSubClass(subClass));
    const cached = getCachedClassCatalog(subClass);
    const matching =
      cached?.bases[0] ?? BASE_ITEMS.find((b) => b.subClass === subClass);
    setSelectedBaseId(matching?.id ?? "");
    setSelectedTag("all");
    setExpandedMods({});
  };

  const handleSelectCategoryTab = (tabId: CategoryTabId) => {
    setActiveCategoryTab(tabId);
    const tab = CATEGORY_TABS.find((t) => t.id === tabId);
    if (!tab) return;
    const classes = ALL_SUBCLASSES.filter(tab.match);
    if (!classes.some((c) => c.subClass === selectedSubClass) && classes[0]) {
      handleSelectSubClass(classes[0].subClass);
    }
  };

  // All mods applicable to this subclass (preferring full PoE2DB catalog)
  const allApplicableMods = useMemo(() => {
    const useCatalog = catalog && catalog.subClass === selectedSubClass;
    const core = useCatalog
      ? catalog.mods
      : MOD_POOL.filter((m) => m.applicableTo.includes(selectedSubClass));
    const desecrated = useCatalog
      ? catalog.desecratedMods
      : DESECRATED_MOD_POOL.filter((m) =>
          m.applicableTo.includes(selectedSubClass)
        );
    return { core, desecrated, all: [...core, ...desecrated] };
  }, [catalog, selectedSubClass]);

  // Available tags for current subclass
  const availableTags = useMemo(() => {
    const set = new Set<ModTag>();
    for (const m of allApplicableMods.all) {
      for (const t of m.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [allApplicableMods]);

  // External mod pool passed into calculateModOdds
  const externalPool = useMemo(
    () =>
      catalog && catalog.subClass === selectedSubClass
        ? { mods: catalog.mods, desecratedMods: catalog.desecratedMods }
        : undefined,
    [catalog, selectedSubClass]
  );

  // Precompute desecrated slot totals for accurate fallback odds
  const desecratedSlotWeights = useMemo(() => {
    const totals: Record<AffixType, number> = { prefix: 0, suffix: 0 };
    for (const m of allApplicableMods.desecrated) {
      const w = m.tiers
        .filter((t) => t.ilvl <= ilvl)
        .reduce((acc, t) => acc + t.weight, 0);
      totals[m.type] += w;
    }
    return totals;
  }, [allApplicableMods.desecrated, ilvl]);

  // Compute odds for each mod using calculateModOdds with externalPool
  const computedRows: ComputedModRow[] = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allApplicableMods.all
      .filter((mod) => {
        if (slotFilter === "prefix" && (mod.type !== "prefix" || mod.isDesecrated))
          return false;
        if (slotFilter === "suffix" && (mod.type !== "suffix" || mod.isDesecrated))
          return false;
        if (slotFilter === "desecrated" && !mod.isDesecrated) return false;
        if (selectedTag !== "all" && !mod.tags.includes(selectedTag)) return false;

        if (q) {
          const matchesTemplate = mod.template.toLowerCase().includes(q);
          const matchesGroup = mod.group.toLowerCase().includes(q);
          const matchesTag = mod.tags.some((t) => t.toLowerCase().includes(q));
          const matchesTier = mod.tiers.some((t) =>
            t.name.toLowerCase().includes(q)
          );
          const matchesLich = mod.lichSource?.toLowerCase().includes(q) ?? false;
          if (
            !matchesTemplate &&
            !matchesGroup &&
            !matchesTag &&
            !matchesTier &&
            !matchesLich
          ) {
            return false;
          }
        }
        return true;
      })
      .map((mod) => {
        const sortedTiers = [...mod.tiers].sort((a, b) => a.tier - b.tier);
        const eligibleTiers = sortedTiers.filter((t) => t.ilvl <= ilvl);
        const lockedTiers = sortedTiers.filter((t) => t.ilvl > ilvl);

        if (mod.isDesecrated) {
          const totalSlotWeight = desecratedSlotWeights[mod.type];
          const modWeight = eligibleTiers.reduce(
            (acc, t) => acc + t.weight,
            0
          );
          const bestTier = eligibleTiers[0];
          const t1Weight = bestTier ? bestTier.weight : 0;
          const modChancePct =
            totalSlotWeight > 0 ? (modWeight / totalSlotWeight) * 100 : 0;
          const t1ChancePct =
            totalSlotWeight > 0 ? (t1Weight / totalSlotWeight) * 100 : 0;
          const expectedAttempts =
            modWeight > 0 ? totalSlotWeight / modWeight : 0;

          return {
            mod,
            eligibleTiers,
            lockedTiers,
            modChancePct,
            t1ChancePct,
            expectedAttempts,
            totalSlotWeight,
            modWeight,
          };
        }

        const odds = calculateModOdds(
          selectedBase,
          ilvl,
          mod.id,
          [],
          mod.type,
          externalPool
        );
        return {
          mod,
          eligibleTiers,
          lockedTiers,
          modChancePct: odds.modChancePct,
          t1ChancePct: odds.t1ChancePct,
          expectedAttempts: odds.expectedAttempts,
          totalSlotWeight: odds.totalWeight,
          modWeight: odds.modWeight,
        };
      })
      .sort((a, b) => {
        if (Boolean(a.mod.isDesecrated) !== Boolean(b.mod.isDesecrated)) {
          return a.mod.isDesecrated ? 1 : -1;
        }
        return b.modChancePct - a.modChancePct;
      });
  }, [
    allApplicableMods.all,
    slotFilter,
    selectedTag,
    search,
    ilvl,
    selectedBase,
    externalPool,
    desecratedSlotWeights,
  ]);

  const prefixRows = useMemo(
    () => computedRows.filter((r) => r.mod.type === "prefix"),
    [computedRows]
  );
  const suffixRows = useMemo(
    () => computedRows.filter((r) => r.mod.type === "suffix"),
    [computedRows]
  );

  // Slot totals for summary strip
  const slotTotals = useMemo(() => {
    let prefixWeight = 0;
    let suffixWeight = 0;
    let prefixCount = 0;
    let suffixCount = 0;
    for (const m of allApplicableMods.core) {
      const w = m.tiers
        .filter((t) => t.ilvl <= ilvl)
        .reduce((s, t) => s + t.weight, 0);
      if (w > 0) {
        if (m.type === "prefix") {
          prefixWeight += w;
          prefixCount++;
        } else {
          suffixWeight += w;
          suffixCount++;
        }
      }
    }
    return {
      prefixWeight,
      suffixWeight,
      prefixCount,
      suffixCount,
      desecratedCount: allApplicableMods.desecrated.length,
    };
  }, [allApplicableMods, ilvl]);

  const toggleMod = (id: string) => {
    setExpandedMods((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    for (const r of computedRows) next[r.mod.id] = true;
    setExpandedMods(next);
  };

  const collapseAll = () => setExpandedMods({});

  return (
    <div className="space-y-4">
      {/* Control Panel */}
      <div className="poe-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#c89b54] shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f0d8a8] truncate">
                Mod Weight &amp; Probability Calculator
              </h2>
              <span className="hidden sm:inline-flex items-center rounded bg-[#c89b54]/15 border border-[#c89b54]/35 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e8c786] whitespace-nowrap">
                {ALL_SUBCLASSES.length} Classes
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#9e9689] mt-0.5">
              Browse all 1,628 PoE2DB 1.0 mod groups with exact tier weights, ilvl breakpoints, and live Chaos/Exalt hit odds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTier}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#171722] px-2.5 py-1.5 text-xs font-medium text-[#e8c786] hover:border-[#c89b54]/65 hover:bg-[#1e1d2a] transition-colors cursor-pointer whitespace-nowrap"
              title="Toggle between Craft of Exile (T1 = Best) and PoE 2 In-Game (Highest Tier = Best) numbering"
            >
              <span className="text-[#9e9689]">Tiers:</span>
              <span className="font-mono font-semibold">
                {effectiveTierMode === "coe" ? "T1 = Best (CoE)" : "PoE 2 In-Game"}
              </span>
            </button>

            {selectedBase && (
              <a
                href={`https://poe2db.tw/us/${selectedBase.poe2dbSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/30 bg-[#171722] px-2.5 py-1.5 text-xs font-medium text-[#d9c39a] hover:border-[#c89b54]/60 hover:text-[#f8e7c2] transition-colors whitespace-nowrap"
              >
                PoE2DB
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            {onPracticeBase && (
              <button
                type="button"
                onClick={() =>
                  selectedBase &&
                  onPracticeBase(selectedBase.id, ilvl, selectedSubClass)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#b8863b] via-[#c89b54] to-[#a97830] px-3.5 py-1.5 text-xs font-semibold text-[#0b0b10] shadow-lg shadow-[#c89b54]/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
              >
                Practice in Simulator
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="poe-divider" />

        {/* Category Tabs + All 34 SubClass Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {CATEGORY_TABS.map((tab) => {
                const active = activeCategoryTab === tab.id;
                const count = ALL_SUBCLASSES.filter(tab.match).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectCategoryTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#c89b54]/20 text-[#f3d9a4] border-[#c89b54]/60"
                        : "bg-[#12121b] text-[#9e9689] border-white/10 hover:text-[#e6dfd3] hover:border-white/20"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[10px] opacity-75">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Jump Dropdown for all 34 classes */}
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="mod-browser-class-jump"
                className="text-[11px] uppercase tracking-wider text-[#8e8679] whitespace-nowrap"
              >
                Class:
              </label>
              <select
                id="mod-browser-class-jump"
                value={selectedSubClass}
                onChange={(e) =>
                  handleSelectSubClass(e.target.value as ItemSubClass)
                }
                className="rounded-lg border border-[#c89b54]/30 bg-[#0d0d14] px-2.5 py-1 text-xs font-medium text-[#f0d8a8] focus:border-[#c89b54] focus:outline-none"
              >
                {ALL_SUBCLASSES.map((entry) => (
                  <option
                    key={entry.subClass}
                    value={entry.subClass}
                    className="bg-[#111118] text-[#e6dfd3]"
                  >
                    {entry.subClass}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SubClass Pills for Active Category */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-white/5 bg-[#0d0d14]/80 p-2">
            {subclassesInActiveTab.map((entry) => {
              const active = selectedSubClass === entry.subClass;
              return (
                <button
                  key={entry.subClass}
                  type="button"
                  onClick={() => handleSelectSubClass(entry.subClass)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#c89b54]/20 text-[#f3d9a4] border border-[#c89b54]/60 shadow-sm shadow-[#c89b54]/15"
                      : "bg-[#151520] text-[#a79f91] border border-transparent hover:border-white/10 hover:text-[#e6dfd3]"
                  }`}
                >
                  {entry.subClass}
                </button>
              );
            })}
          </div>
        </div>

        {/* Base selector + ilvl + Search + Pool Filter (Single Crisp Row at 1280px) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          {/* Base dropdown */}
          <div className="lg:col-span-3 space-y-1">
            <label className="block text-[11px] uppercase tracking-wider text-[#9e9689] font-medium">
              Representative Base ({basesForSubClass.length})
            </label>
            <select
              value={selectedBase?.id ?? ""}
              onChange={(e) => setSelectedBaseId(e.target.value)}
              className="w-full rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] px-2.5 py-2 text-xs sm:text-sm text-[#e6dfd3] focus:border-[#c89b54] focus:outline-none"
            >
              {basesForSubClass.map((b) => (
                <option key={b.id} value={b.id} className="bg-[#111118]">
                  {b.name} (Lv {b.reqLevel})
                </option>
              ))}
            </select>
          </div>

          {/* Item Level slider + quick presets */}
          <div className="lg:col-span-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#9e9689] font-medium">
              <span className="whitespace-nowrap">
                iLvl:{" "}
                <strong className="text-[#f0d8a8] font-mono text-xs">
                  {ilvl}
                </strong>
              </span>
              <div className="flex items-center gap-1">
                {[50, 65, 75, 81, 82, 86].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setIlvl(preset)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                      ilvl === preset
                        ? "bg-[#c89b54] text-[#09090d] font-bold"
                        : "bg-[#171722] text-[#a79f91] hover:text-[#f0d8a8]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={86}
                value={ilvl}
                onChange={(e) => setIlvl(Number(e.target.value))}
                className="w-full accent-[#c89b54] cursor-pointer"
              />
              <input
                type="number"
                min={1}
                max={86}
                value={ilvl}
                onChange={(e) => {
                  const v = Math.max(
                    1,
                    Math.min(86, Number(e.target.value) || 1)
                  );
                  setIlvl(v);
                }}
                className="w-14 shrink-0 rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] px-2 py-1.5 text-center font-mono text-xs text-[#f0d8a8] focus:border-[#c89b54] focus:outline-none"
              />
            </div>
          </div>

          {/* Search input */}
          <div className="lg:col-span-3 space-y-1">
            <label className="block text-[11px] uppercase tracking-wider text-[#9e9689] font-medium">
              Search Mods / Tiers
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#7c756a] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Physical, Spirit, +Level..."
                className="w-full rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] pl-8 pr-3 py-2 text-xs sm:text-sm text-[#e6dfd3] placeholder:text-[#666057] focus:border-[#c89b54] focus:outline-none"
              />
            </div>
          </div>

          {/* Affix pool filter */}
          <div className="lg:col-span-2 space-y-1">
            <label className="block text-[11px] uppercase tracking-wider text-[#9e9689] font-medium">
              Mod Pool
            </label>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "prefix", label: "Prefix" },
                  { id: "suffix", label: "Suffix" },
                  { id: "desecrated", label: "Abyssal" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSlotFilter(opt.id)}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    slotFilter === opt.id
                      ? opt.id === "desecrated"
                        ? "bg-[#52d681]/20 text-[#52d681] border border-[#52d681]/50"
                        : "bg-[#c89b54]/20 text-[#f3d9a4] border border-[#c89b54]/50"
                      : "bg-[#151520] text-[#9e9689] border border-transparent hover:text-[#e6dfd3]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ModTag Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#8e8679] mr-1">
            <Filter className="w-3 h-3" />
            Tags:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTag("all")}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              selectedTag === "all"
                ? "bg-[#c89b54]/20 text-[#f3d9a4] border-[#c89b54]/60"
                : "bg-[#14141e] text-[#9e9689] border-white/10 hover:text-[#e6dfd3]"
            }`}
          >
            All Tags
          </button>
          {availableTags.map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(active ? "all" : tag)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border capitalize transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? "ring-1 ring-[#e8c786] scale-[1.03] " +
                      (TAG_STYLES[tag] ??
                        "bg-[#c89b54]/20 text-[#f3d9a4] border-[#c89b54]/60")
                    : "bg-[#14141e] text-[#9e9689] border-white/10 hover:border-white/25 hover:text-[#e6dfd3]"
                }`}
              >
                {tag.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog Load Error Notice */}
      {catalogError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-950/40 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            {catalogError} Showing built-in fallback modifiers for{" "}
            <strong>{selectedSubClass}</strong>. Check the Diagnostics drawer for
            details.
          </span>
        </div>
      )}

      {/* Summary Metrics + Table Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#a79f91]">
          {catalogLoading && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#c89b54]/15 border border-[#c89b54]/40 px-2.5 py-1 text-[#f0d8a8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading {selectedSubClass} catalog...
            </span>
          )}
          <span className="rounded-md bg-[#14141f] border border-white/10 px-2.5 py-1 whitespace-nowrap">
            Prefixes:{" "}
            <strong className="text-[#f0d8a8] font-mono">
              {slotTotals.prefixCount}
            </strong>{" "}
            <span className="text-[#7c756a]">
              ({slotTotals.prefixWeight.toLocaleString()} wt)
            </span>
          </span>
          <span className="rounded-md bg-[#14141f] border border-white/10 px-2.5 py-1 whitespace-nowrap">
            Suffixes:{" "}
            <strong className="text-[#f0d8a8] font-mono">
              {slotTotals.suffixCount}
            </strong>{" "}
            <span className="text-[#7c756a]">
              ({slotTotals.suffixWeight.toLocaleString()} wt)
            </span>
          </span>
          <span className="rounded-md bg-[#52d681]/10 border border-[#52d681]/30 px-2.5 py-1 text-[#52d681] whitespace-nowrap">
            <Skull className="w-3 h-3 inline mr-1 -mt-0.5" />
            Abyssal Desecrated:{" "}
            <strong className="font-mono">{slotTotals.desecratedCount}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs whitespace-nowrap">
          <label className="inline-flex items-center gap-1.5 text-[#a79f91] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLockedTiers}
              onChange={(e) => setShowLockedTiers(e.target.checked)}
              className="accent-[#c89b54]"
            />
            Show ilvl-locked tiers
          </label>
          <span className="text-white/15">|</span>
          <button
            type="button"
            onClick={expandAll}
            className="text-[#c89b54] hover:text-[#f0d8a8] transition-colors cursor-pointer"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="text-[#9e9689] hover:text-[#e6dfd3] transition-colors cursor-pointer"
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Loading Skeleton or Two-Column Prefix / Suffix Mod Tables */}
      {catalogLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {["Prefixes", "Suffixes"].map((colTitle) => (
            <div
              key={colTitle}
              className="poe-card rounded-xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#14141f]/80">
                <div className="flex items-center gap-2 text-[#f0d8a8]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#c89b54]" />
                  <h3 className="font-display text-base font-semibold tracking-wide">
                    {colTitle}
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#8e8679]">
                  Fetching PoE2DB 1.0...
                </span>
              </div>
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-14 rounded-lg bg-white/[0.03] border border-white/5 animate-pulse"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <ModColumn
            title="Prefixes"
            accentClass="text-[#88b4ff] border-[#88b4ff]/25"
            rows={prefixRows}
            ilvl={ilvl}
            tierMode={effectiveTierMode}
            expandedMods={expandedMods}
            showLockedTiers={showLockedTiers}
            onToggleMod={toggleMod}
          />
          <ModColumn
            title="Suffixes"
            accentClass="text-[#e8c786] border-[#c89b54]/30"
            rows={suffixRows}
            ilvl={ilvl}
            tierMode={effectiveTierMode}
            expandedMods={expandedMods}
            showLockedTiers={showLockedTiers}
            onToggleMod={toggleMod}
          />
        </div>
      )}
    </div>
  );
}

interface ModColumnProps {
  title: string;
  accentClass: string;
  rows: ComputedModRow[];
  ilvl: number;
  tierMode: TierDisplayMode;
  expandedMods: Record<string, boolean>;
  showLockedTiers: boolean;
  onToggleMod: (id: string) => void;
}

function ModColumn({
  title,
  accentClass,
  rows,
  ilvl,
  tierMode,
  expandedMods,
  showLockedTiers,
  onToggleMod,
}: ModColumnProps) {
  return (
    <div className="poe-card rounded-xl overflow-hidden">
      <div
        className={`flex items-center justify-between px-4 py-3 border-b bg-[#14141f]/80 ${accentClass}`}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          <h3 className="font-display text-base font-semibold tracking-wide">
            {title}
          </h3>
        </div>
        <span className="font-mono text-xs text-[#9e9689]">
          {rows.length} mod groups
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#7c756a]">
          No {title.toLowerCase()} match the current filters.
        </div>
      ) : (
        <div className="divide-y divide-white/5">
          {rows.map((row) => {
            const {
              mod,
              eligibleTiers,
              lockedTiers,
              modChancePct,
              t1ChancePct,
              expectedAttempts,
              totalSlotWeight,
            } = row;
            const isExpanded = Boolean(expandedMods[mod.id]);
            const bestTier =
              eligibleTiers[0] ?? lockedTiers[lockedTiers.length - 1];
            const isCompletelyLocked = eligibleTiers.length === 0;
            const displayTiers = showLockedTiers
              ? [...eligibleTiers, ...lockedTiers].sort(
                  (a, b) => a.tier - b.tier
                )
              : eligibleTiers;

            return (
              <div
                key={mod.id}
                className={`transition-colors ${
                  isCompletelyLocked
                    ? "opacity-55 bg-[#0b0b11]"
                    : "hover:bg-white/[0.02]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleMod(mod.id)}
                  className="w-full text-left px-4 py-3 flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 text-[#8e8679] shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-[#c89b54]" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm font-medium leading-snug ${
                            mod.isDesecrated
                              ? "text-[#52d681]"
                              : "text-[#ece5d8]"
                          }`}
                        >
                          {bestTier
                            ? formatRangeTemplate(mod.template, bestTier.values)
                            : mod.template}
                        </span>
                        {mod.isDesecrated && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#52d681]/15 border border-[#52d681]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#52d681]">
                            <Skull className="w-2.5 h-2.5" />
                            {mod.lichSource ?? "Abyssal"}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-mono text-[10px] text-[#8e8679] mr-1">
                          {eligibleTiers.length}/{mod.tiers.length} tiers @ ilvl{" "}
                          {ilvl}
                        </span>
                        {mod.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`rounded px-1.5 py-0.5 text-[10px] border capitalize ${
                              TAG_STYLES[tag] ??
                              "bg-white/5 text-[#a79f91] border-white/10"
                            }`}
                          >
                            {tag.replace("_", " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Live Probability & Expected Attempts */}
                  <div className="shrink-0 text-right space-y-0.5">
                    {isCompletelyLocked ? (
                      <div className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400/80">
                        <Lock className="w-3 h-3" />
                        ilvl {Math.min(...mod.tiers.map((t) => t.ilvl))}+
                      </div>
                    ) : (
                      <>
                        <div className="font-mono text-sm font-semibold text-[#f0d8a8]">
                          {formatPct(modChancePct)}
                        </div>
                        <div className="font-mono text-[10px] text-[#9e9689]">
                          ~{formatAttempts(expectedAttempts)} tries
                        </div>
                        <div className="font-mono text-[10px] text-[#7c756a]">
                          Top: {formatPct(t1ChancePct)}
                        </div>
                      </>
                    )}
                  </div>
                </button>

                {/* Expandable Tier Breakdown Table */}
                {isExpanded && (
                  <div className="px-4 pb-3.5 pt-1">
                    <div className="rounded-lg border border-white/10 bg-[#0b0b12] overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#8e8679]">
                            <th className="py-2 px-2.5">Tier</th>
                            <th className="py-2 px-2.5">Name</th>
                            <th className="py-2 px-2.5 text-center">iLvl</th>
                            <th className="py-2 px-2.5">Values</th>
                            <th className="py-2 px-2.5 text-right">Weight</th>
                            <th className="py-2 px-2.5 text-right">Hit %</th>
                            <th className="py-2 px-2.5 text-right">
                              Avg Tries
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {displayTiers.map((tier) => {
                            const locked = tier.ilvl > ilvl;
                            const tierPct =
                              !locked && totalSlotWeight > 0
                                ? (tier.weight / totalSlotWeight) * 100
                                : 0;
                            const tierTries =
                              !locked && tier.weight > 0
                                ? totalSlotWeight / tier.weight
                                : 0;
                            const tierLabel = formatTierLabel(
                              { tier: tier.tier, totalTiers: mod.tiers.length },
                              tierMode
                            );

                            return (
                              <tr
                                key={tier.tier}
                                className={
                                  locked
                                    ? "opacity-45 bg-black/30"
                                    : tier.tier === 1
                                      ? "bg-[#c89b54]/[0.06]"
                                      : ""
                                }
                              >
                                <td className="py-1.5 px-2.5 font-mono font-semibold whitespace-nowrap">
                                  <span
                                    className={
                                      tier.tier === 1
                                        ? "text-[#f0d8a8]"
                                        : tier.tier === 2
                                          ? "text-[#c89b54]"
                                          : "text-[#9e9689]"
                                    }
                                  >
                                    {tierLabel}
                                  </span>
                                </td>
                                <td className="py-1.5 px-2.5 text-[#d7cfc2] whitespace-nowrap">
                                  {tier.name}
                                </td>
                                <td className="py-1.5 px-2.5 text-center font-mono whitespace-nowrap">
                                  <span
                                    className={
                                      locked
                                        ? "text-amber-400/90"
                                        : "text-[#9e9689]"
                                    }
                                  >
                                    {tier.ilvl}
                                  </span>
                                </td>
                                <td className="py-1.5 px-2.5 text-[#e6dfd3]">
                                  {formatRangeTemplate(
                                    mod.template,
                                    tier.values
                                  )}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono text-[#9e9689]">
                                  {tier.weight}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono text-[#f0d8a8] whitespace-nowrap">
                                  {locked ? (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-400/80">
                                      <Lock className="w-2.5 h-2.5" /> Locked
                                    </span>
                                  ) : (
                                    formatPct(tierPct)
                                  )}
                                </td>
                                <td className="py-1.5 px-2.5 text-right font-mono text-[#a79f91] whitespace-nowrap">
                                  {locked
                                    ? "—"
                                    : `~${formatAttempts(tierTries)}`}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
