"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Coins,
  Dices,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Target,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { CURRENCIES, CURRENCY_MAP, OMEN_MAP, OMENS } from "@/lib/poe2/currencies";
import {
  DEFAULT_CUSTOM_RULES,
  runMonteCarloSimulation,
} from "@/lib/poe2/montecarlo";
import type {
  AffixType,
  CraftedItem,
  CurrencyId,
  DiagnosticEntry,
  ModDefinition,
  ModTier,
  MonteCarloConfig,
  MonteCarloResult,
  MonteCarloRuleCondition,
  MonteCarloRuleStep,
  MonteCarloStrategy,
  MonteCarloTargetMod,
  OmenId,
  TierDisplayMode,
} from "@/lib/poe2/types";
import { ItemTooltip } from "./ItemTooltip";

export interface MonteCarloViewProps {
  currentItem: CraftedItem;
  availableMods: ModDefinition[];
  tierMode: TierDisplayMode;
  onLoadItemInSimulator: (item: CraftedItem) => void;
  onReportError?: (entry: Omit<DiagnosticEntry, "id" | "timestamp">) => void;
}

interface StructuredError {
  code: string;
  message: string;
  hint: string;
}

const TRIAL_PRESETS = [250, 1000, 2500, 5000] as const;
const MAX_STEP_PRESETS = [40, 80, 150, 300] as const;

const STRATEGY_CARDS: {
  id: MonteCarloStrategy;
  name: string;
  tagline: string;
  description: string;
}[] = [
  {
    id: "preset_essence_exalt",
    name: "Essence + Exalt",
    tagline: "Deterministic starter",
    description:
      "Transmute → Essence (or Alchemy if none) → Exalt to 6 mods → Fresh Base reset on miss.",
  },
  {
    id: "preset_chaos_whittle",
    name: "Chaos + Whittling",
    tagline: "High-budget snipe",
    description:
      "Alchemy → Chaos loop, automatically activating Omen of Whittling whenever a non-target mod has the lowest ilvl.",
  },
  {
    id: "preset_omen_exalt",
    name: "Omen Targeted Exalt",
    tagline: "Slot-focused",
    description:
      "Transmute → Augment → Regal → Sinistral/Dextral Exaltation matched to missing prefix/suffix targets → Reset on miss.",
  },
  {
    id: "preset_alchemy_spam",
    name: "Alchemy Spam",
    tagline: "Budget volume",
    description:
      "Orb of Alchemy → Fresh Base reset loop until all target modifiers appear together.",
  },
  {
    id: "custom_rules",
    name: "Custom Rule Builder",
    tagline: "Step-by-step recipe",
    description:
      "Build your own ordered crafting pipeline with conditions, repeat limits, currencies, and Omens.",
  },
];

const CONDITION_LABELS: Record<MonteCarloRuleCondition, string> = {
  if_normal: "If Normal",
  if_magic: "If Magic",
  if_rare: "If Rare",
  if_open_prefix: "If Open Prefix",
  if_open_suffix: "If Open Suffix",
  if_mods_lt_4: "If Mods < 4",
  if_mods_lt_6: "If Mods < 6",
  if_missing_target: "If Missing Target",
  always: "Always",
};

const ALL_CONDITIONS: MonteCarloRuleCondition[] = [
  "if_normal",
  "if_magic",
  "if_rare",
  "if_open_prefix",
  "if_open_suffix",
  "if_mods_lt_4",
  "if_mods_lt_6",
  "if_missing_target",
  "always",
];

// Currencies relevant for Monte Carlo automation
const RULE_CURRENCIES = CURRENCIES.filter(
  (c) =>
    c.id !== "artificer" &&
    c.id !== "quality" &&
    c.id !== "divine"
);

const ESSENCE_CURRENCIES = CURRENCIES.filter((c) => c.group === "Essences");

// Curated Omens commonly paired in automated rules
const RULE_OMEN_IDS: OmenId[] = [
  "sinistral_alchemy",
  "dextral_alchemy",
  "sinistral_coronation",
  "dextral_coronation",
  "homogenising_coronation",
  "sinistral_exaltation",
  "dextral_exaltation",
  "greater_exaltation",
  "homogenising_exaltation",
  "whittling",
  "sinistral_erasure",
  "dextral_erasure",
  "sinistral_annulment",
  "dextral_annulment",
  "sinistral_crystallisation",
  "dextral_crystallisation",
];

function getRelevantOmenIds(currencyId: CurrencyId): OmenId[] {
  if (currencyId === "alchemy") {
    return ["sinistral_alchemy", "dextral_alchemy"];
  }
  if (
    currencyId === "regal" ||
    currencyId === "greater_regal" ||
    currencyId === "perfect_regal"
  ) {
    return ["sinistral_coronation", "dextral_coronation", "homogenising_coronation"];
  }
  if (
    currencyId === "exalted" ||
    currencyId === "greater_exalted" ||
    currencyId === "perfect_exalted"
  ) {
    return [
      "sinistral_exaltation",
      "dextral_exaltation",
      "greater_exaltation",
      "homogenising_exaltation",
    ];
  }
  if (
    currencyId === "chaos" ||
    currencyId === "greater_chaos" ||
    currencyId === "perfect_chaos"
  ) {
    return ["whittling", "sinistral_erasure", "dextral_erasure"];
  }
  if (currencyId === "annulment") {
    return ["sinistral_annulment", "dextral_annulment"];
  }
  if (currencyId.startsWith("perfect_essence_")) {
    return ["sinistral_crystallisation", "dextral_crystallisation"];
  }
  return [];
}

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

function formatTierThresholdLabel(
  coeTier: number,
  totalTiers: number,
  tierMode: TierDisplayMode
): string {
  if (tierMode === "poe2") {
    const poe2Tier = Math.max(1, totalTiers - coeTier + 1);
    if (coeTier === 1) return `T${totalTiers} only (Best)`;
    return `T${poe2Tier}–T${totalTiers}`;
  }
  if (coeTier === 1) return "T1 only (Best)";
  return `T1–T${coeTier}`;
}

function formatSingleTierBadge(
  coeTier: number,
  totalTiers: number,
  tierMode: TierDisplayMode
): string {
  if (tierMode === "poe2") {
    const poe2Tier = Math.max(1, totalTiers - coeTier + 1);
    return `T${poe2Tier}`;
  }
  return `T${coeTier}`;
}

function formatEx(value: number): string {
  if (!Number.isFinite(value)) return "0 Ex";
  if (value >= 1000) return `${(value / 1000).toFixed(2)}k Ex`;
  if (value >= 100) return `${value.toFixed(1)} Ex`;
  return `${value.toFixed(2)} Ex`;
}

function makeRuleId(): string {
  return `rule_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function MonteCarloView({
  currentItem,
  availableMods,
  tierMode,
  onLoadItemInSimulator,
  onReportError,
}: MonteCarloViewProps) {
  const baseKey = `${currentItem.base.id}:${currentItem.ilvl}`;
  const [ilvlOverride, setIlvlOverride] = useState<{
    baseKey: string;
    value: number;
  } | null>(null);
  const simIlvl =
    ilvlOverride?.baseKey === baseKey ? ilvlOverride.value : currentItem.ilvl;
  const setSimIlvl = useCallback(
    (nextIlvl: number) => {
      setIlvlOverride({ baseKey, value: nextIlvl });
    },
    [baseKey]
  );

  const [targetsState, setTargetsState] = useState<{
    baseId: string;
    items: MonteCarloTargetMod[];
  }>({ baseId: currentItem.base.id, items: [] });
  const targets = useMemo(
    () =>
      targetsState.baseId === currentItem.base.id ? targetsState.items : [],
    [targetsState, currentItem.base.id]
  );
  const setTargets = useCallback(
    (
      updater:
        | MonteCarloTargetMod[]
        | ((prev: MonteCarloTargetMod[]) => MonteCarloTargetMod[])
    ) => {
      setTargetsState((prev) => {
        const current =
          prev.baseId === currentItem.base.id ? prev.items : [];
        const nextItems =
          typeof updater === "function" ? updater(current) : updater;
        return { baseId: currentItem.base.id, items: nextItems };
      });
    },
    [currentItem.base.id]
  );

  const [modSearch, setModSearch] = useState<string>("");
  const [affixFilter, setAffixFilter] = useState<"all" | AffixType>("all");

  const [strategy, setStrategy] =
    useState<MonteCarloStrategy>("preset_essence_exalt");
  const [essenceId, setEssenceId] = useState<CurrencyId | "">("");
  const [customRules, setCustomRules] = useState<MonteCarloRuleStep[]>(() =>
    DEFAULT_CUSTOM_RULES.map((r) => ({ ...r, omens: [...r.omens] }))
  );

  const [trials, setTrials] = useState<number>(1000);
  const [maxStepsPerTrial, setMaxStepsPerTrial] = useState<number>(80);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [resultState, setResultState] = useState<{
    baseId: string;
    data: MonteCarloResult | null;
    stoppedEarly: boolean;
  }>({ baseId: currentItem.base.id, data: null, stoppedEarly: false });
  const result =
    resultState.baseId === currentItem.base.id ? resultState.data : null;
  const stoppedEarly =
    resultState.baseId === currentItem.base.id
      ? resultState.stoppedEarly
      : false;
  const setResult = useCallback(
    (data: MonteCarloResult | null, wasStopped = false) => {
      setResultState({
        baseId: currentItem.base.id,
        data,
        stoppedEarly: wasStopped,
      });
    },
    [currentItem.base.id]
  );

  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [errorBanner, setErrorBanner] = useState<StructuredError | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Abort simulation on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Eligible mods for this item subclass & ilvl
  const eligibleMods = useMemo(() => {
    const bySubClass = availableMods.filter((m) =>
      m.applicableTo.includes(currentItem.base.subClass)
    );
    const source = bySubClass.length > 0 ? bySubClass : availableMods;
    return source
      .filter((m) => !m.isDesecrated)
      .filter((m) => m.tiers.some((t) => t.ilvl <= simIlvl))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === "prefix" ? -1 : 1;
        return a.template.localeCompare(b.template);
      });
  }, [availableMods, currentItem.base.subClass, simIlvl]);

  const modById = useMemo(() => {
    const map = new Map<string, ModDefinition>();
    for (const m of availableMods) {
      map.set(m.id, m);
    }
    return map;
  }, [availableMods]);

  const filteredMods = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return eligibleMods.filter((m) => {
      if (affixFilter !== "all" && m.type !== affixFilter) return false;
      if (!q) return true;
      return (
        m.template.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q)) ||
        m.group.toLowerCase().includes(q) ||
        m.tiers.some((t) => t.name.toLowerCase().includes(q))
      );
    });
  }, [eligibleMods, affixFilter, modSearch]);

  const reportError = useCallback(
    (code: string, message: string, hint: string, details?: string) => {
      setErrorBanner({ code, message, hint });
      onReportError?.({
        severity: "error",
        source: "montecarlo",
        code,
        message,
        details,
        hint,
      });
    },
    [onReportError]
  );

  const handleAddTarget = useCallback(
    (mod: ModDefinition) => {
      setErrorBanner(null);
      setTargets((prev) => {
        if (prev.length >= 4) return prev;
        if (prev.some((t) => t.modId === mod.id)) return prev;

        const prefixCount = prev.filter(
          (t) => modById.get(t.modId)?.type === "prefix"
        ).length;
        const suffixCount = prev.filter(
          (t) => modById.get(t.modId)?.type === "suffix"
        ).length;

        if (mod.type === "prefix" && prefixCount >= 3) return prev;
        if (mod.type === "suffix" && suffixCount >= 3) return prev;

        const eligibleTiers = mod.tiers
          .filter((t) => t.ilvl <= simIlvl)
          .sort((a, b) => a.tier - b.tier);
        const defaultMaxTier =
          eligibleTiers[Math.min(1, eligibleTiers.length - 1)]?.tier ??
          eligibleTiers[0]?.tier ??
          1;

        return [...prev, { modId: mod.id, maxTierCoe: defaultMaxTier }];
      });
    },
    [modById, setTargets, simIlvl]
  );

  const handleRemoveTarget = useCallback(
    (modId: string) => {
      setTargets((prev) => prev.filter((t) => t.modId !== modId));
    },
    [setTargets]
  );

  const handleChangeTargetTier = useCallback(
    (modId: string, maxTierCoe: number) => {
      setTargets((prev) =>
        prev.map((t) => (t.modId === modId ? { ...t, maxTierCoe } : t))
      );
    },
    [setTargets]
  );

  // Custom Rule Builder handlers
  const handleAddRuleStep = useCallback(() => {
    setCustomRules((prev) => [
      ...prev,
      {
        id: makeRuleId(),
        currencyId: "exalted",
        omens: [],
        condition: "if_mods_lt_6",
        maxRepeats: 1,
      },
    ]);
  }, []);

  const handleRemoveRuleStep = useCallback((id: string) => {
    setCustomRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleMoveRuleStep = useCallback((index: number, delta: -1 | 1) => {
    setCustomRules((prev) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  }, []);

  const handleUpdateRuleStep = useCallback(
    (id: string, patch: Partial<MonteCarloRuleStep>) => {
      setCustomRules((prev) =>
        prev.map((r) => {
          if (r.id !== id) return r;
          const next = { ...r, ...patch };
          // Clear incompatible omens if currency changed
          if (patch.currencyId && patch.currencyId !== r.currencyId) {
            const allowed = new Set(getRelevantOmenIds(patch.currencyId));
            next.omens = next.omens.filter((o) => allowed.has(o));
          }
          return next;
        })
      );
    },
    []
  );

  const handleToggleRuleOmen = useCallback((stepId: string, omenId: OmenId) => {
    setCustomRules((prev) =>
      prev.map((r) => {
        if (r.id !== stepId) return r;
        const exists = r.omens.includes(omenId);
        if (exists) {
          return { ...r, omens: r.omens.filter((o) => o !== omenId) };
        }
        const clickedGroup = OMEN_MAP[omenId]?.exclusiveGroup;
        const filtered = clickedGroup
          ? r.omens.filter((o) => OMEN_MAP[o]?.exclusiveGroup !== clickedGroup)
          : r.omens;
        return { ...r, omens: [...filtered, omenId] };
      })
    );
  }, []);

  const handleResetCustomRules = useCallback(() => {
    setCustomRules(
      DEFAULT_CUSTOM_RULES.map((r) => ({ ...r, omens: [...r.omens] }))
    );
  }, []);

  const handleRunSimulation = useCallback(async () => {
    setErrorBanner(null);

    if (targets.length === 0) {
      reportError(
        "MC_NO_TARGETS",
        "No target modifiers selected.",
        "Search and add 1–4 desired prefixes or suffixes in the Target Mod Picker on the left before running the simulation."
      );
      return;
    }

    if (strategy === "custom_rules" && customRules.length === 0) {
      reportError(
        "MC_EMPTY_RULES",
        "Custom Rule Builder has no crafting steps.",
        "Add at least one crafting step or click 'Reset Template' to restore the default pipeline."
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setProgress({ done: 0, total: trials });
    setHoveredBucketIdx(null);

    const config: MonteCarloConfig = {
      base: currentItem.base,
      ilvl: simIlvl,
      targets,
      strategy,
      customRules: strategy === "custom_rules" ? customRules : undefined,
      trials,
      maxStepsPerTrial,
      essenceId:
        strategy === "preset_essence_exalt" && essenceId
          ? essenceId
          : undefined,
    };

    try {
      const simResult = await runMonteCarloSimulation(config, {
        pool: { mods: availableMods },
        onProgress: (done, total) => {
          setProgress({ done, total });
        },
        signal: controller.signal,
      });

      setResult(simResult, controller.signal.aborted);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unknown simulation failure";
      reportError(
        "MC_SIMULATION_FAILED",
        `Simulation failed: ${msg}`,
        "Verify your target mods are eligible for this base item and ilvl, then try again.",
        err instanceof Error ? err.stack : undefined
      );
    } finally {
      setIsRunning(false);
    }
  }, [
    availableMods,
    currentItem.base,
    customRules,
    essenceId,
    maxStepsPerTrial,
    reportError,
    setResult,
    simIlvl,
    strategy,
    targets,
    trials,
  ]);

  const handleStopSimulation = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const usageRows = useMemo(() => {
    if (!result) return [];
    return Object.entries(result.currencyUsageAvg)
      .filter(([, avgQty]) => avgQty > 0)
      .map(([key, avgQty]) => {
        const cur = CURRENCY_MAP[key as CurrencyId];
        const omen = OMEN_MAP[key as OmenId];
        const name = cur?.name ?? omen?.name ?? key;
        const unitCost = cur?.costExaltEq ?? omen?.costExaltEq ?? 0;
        const accent = cur?.accent ?? omen?.accent ?? "#d4a853";
        const kind: "Currency" | "Omen" = omen && !cur ? "Omen" : "Currency";
        return {
          key,
          name,
          kind,
          accent,
          avgQty,
          exPerTrial: Number((avgQty * unitCost).toFixed(2)),
        };
      })
      .sort((a, b) => b.exPerTrial - a.exPerTrial || b.avgQty - a.avgQty);
  }, [result]);

  const maxBucketCount = useMemo(() => {
    if (!result || result.histogram.length === 0) return 1;
    return Math.max(1, ...result.histogram.map((b) => b.count));
  }, [result]);

  const progressPct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : 0;

  const selectedPrefixCount = targets.filter(
    (t) => modById.get(t.modId)?.type === "prefix"
  ).length;
  const selectedSuffixCount = targets.filter(
    (t) => modById.get(t.modId)?.type === "suffix"
  ).length;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl border border-[#c89b54]/30 bg-gradient-to-r from-[#1a1510] via-[#151318] to-[#11131a] p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#c89b54]/40 bg-[#c89b54]/15 text-[#f0c76e]">
              <Dices className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-wide text-[#f3e3be]">
                Monte Carlo &amp; Auto-Craft Simulator
              </h2>
              <p className="text-xs text-zinc-400">
                Simulate thousands of PoE 2 crafting trials in non-blocking chunks to
                estimate success odds, expected Exalt cost, P90 worst-case budget,
                and currency consumption.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-zinc-700/70 bg-zinc-900/80 px-3 py-1.5 text-xs">
            <span className="text-zinc-400">Tier Notation:</span>
            <span className="font-semibold text-[#f0c76e]">
              {tierMode === "poe2" ? "PoE 2 In-Game (High = Best)" : "CoE (T1 = Best)"}
            </span>
          </div>
        </div>
      </div>

      {/* Structured Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-950/40 p-3.5 text-sm text-rose-100 shadow-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-rose-300">
                    {errorBanner.code}
                  </span>
                  <span className="font-medium text-rose-100">
                    {errorBanner.message}
                  </span>
                </div>
                <p className="text-xs text-rose-200/85">
                  <span className="font-semibold text-rose-300">Fix: </span>
                  {errorBanner.hint}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="rounded p-1 text-rose-300 hover:bg-rose-500/20 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT PANEL: Configuration */}
        <div className="space-y-4 xl:col-span-5">
          {/* 1. Target Item & ilvl Summary */}
          <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
                <Layers className="h-3.5 w-3.5" />
                Target Base &amp; Item Level
              </h3>
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-300">
                {eligibleMods.length} eligible mods
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/70 px-3 py-2.5">
              <div>
                <div className="text-sm font-semibold text-zinc-100">
                  {currentItem.base.name}
                </div>
                <div className="text-xs text-zinc-400">
                  {currentItem.base.subClass} ·{" "}
                  <span className="capitalize">{currentItem.base.category}</span>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <span>ilvl</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={simIlvl}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) {
                      setSimIlvl(Math.max(1, Math.min(100, Math.floor(val))));
                    }
                  }}
                  className="w-16 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-center font-mono text-xs text-[#f0c76e] focus:border-[#c89b54] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* 2. Target Mod Picker */}
          <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
                <Target className="h-3.5 w-3.5" />
                Target Modifiers ({targets.length}/4)
              </h3>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <span className="rounded bg-sky-950/70 px-1.5 py-0.5 text-sky-300">
                  {selectedPrefixCount}/3 P
                </span>
                <span className="rounded bg-amber-950/70 px-1.5 py-0.5 text-amber-300">
                  {selectedSuffixCount}/3 S
                </span>
              </div>
            </div>

            {/* Selected Targets */}
            {targets.length > 0 ? (
              <div className="mb-3 space-y-2">
                {targets.map((target) => {
                  const mod = modById.get(target.modId);
                  if (!mod) return null;
                  const eligibleTiers = mod.tiers
                    .filter((t) => t.ilvl <= simIlvl)
                    .sort((a, b) => a.tier - b.tier);
                  const totalTiers = mod.tiers.length;
                  const selectedTierObj: ModTier | undefined =
                    eligibleTiers.find((t) => t.tier === target.maxTierCoe) ??
                    eligibleTiers[0];

                  return (
                    <div
                      key={target.modId}
                      className="rounded-lg border border-[#c89b54]/35 bg-[#1b1710]/80 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                mod.type === "prefix"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {mod.type}
                            </span>
                            <span className="truncate text-xs font-medium text-zinc-100">
                              {selectedTierObj
                                ? formatRangeTemplate(
                                    mod.template,
                                    selectedTierObj.values
                                  )
                                : mod.template}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-zinc-400">
                              Min Tier:
                            </span>
                            <select
                              value={target.maxTierCoe}
                              onChange={(e) =>
                                handleChangeTargetTier(
                                  target.modId,
                                  Number(e.target.value)
                                )
                              }
                              className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-[#f0c76e] focus:border-[#c89b54] focus:outline-none"
                            >
                              {eligibleTiers.map((t) => (
                                <option key={t.tier} value={t.tier}>
                                  {formatTierThresholdLabel(
                                    t.tier,
                                    totalTiers,
                                    tierMode
                                  )}{" "}
                                  — {formatRangeTemplate(mod.template, t.values)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveTarget(target.modId)}
                          className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                          aria-label={`Remove ${mod.template}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mb-3 rounded-lg border border-dashed border-zinc-700/80 bg-zinc-950/50 px-3 py-3 text-center text-xs text-zinc-400">
                Pick 1–4 desired modifiers below to define a winning craft.
              </div>
            )}

            {/* Search & Filter */}
            <div className="mb-2 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  value={modSearch}
                  onChange={(e) => setModSearch(e.target.value)}
                  placeholder="Search mod text, tag, or tier name..."
                  className="w-full rounded-lg border border-zinc-700/80 bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#c89b54] focus:outline-none"
                />
              </div>
              <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-[11px]">
                {(["all", "prefix", "suffix"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAffixFilter(tab)}
                    className={`rounded-md px-2 py-1 capitalize transition ${
                      affixFilter === tab
                        ? "bg-[#c89b54]/25 font-semibold text-[#f3d48c]"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Mod List */}
            <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
              {filteredMods.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500">
                  No matching modifiers for {currentItem.base.subClass} at ilvl{" "}
                  {simIlvl}.
                </div>
              ) : (
                filteredMods.slice(0, 80).map((mod) => {
                  const alreadyAdded = targets.some((t) => t.modId === mod.id);
                  const slotFull =
                    (mod.type === "prefix" && selectedPrefixCount >= 3) ||
                    (mod.type === "suffix" && selectedSuffixCount >= 3);
                  const disabled = alreadyAdded || targets.length >= 4 || slotFull;
                  const bestTier = [...mod.tiers]
                    .filter((t) => t.ilvl <= simIlvl)
                    .sort((a, b) => a.tier - b.tier)[0];

                  return (
                    <div
                      key={mod.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-1.5 hover:border-zinc-700"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`shrink-0 rounded px-1 py-0.5 text-[10px] font-semibold uppercase ${
                              mod.type === "prefix"
                                ? "bg-sky-500/15 text-sky-300"
                                : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {mod.type === "prefix" ? "P" : "S"}
                          </span>
                          <span className="truncate text-xs text-zinc-200">
                            {bestTier
                              ? formatRangeTemplate(mod.template, bestTier.values)
                              : mod.template}
                          </span>
                        </div>
                        {bestTier && (
                          <div className="mt-0.5 text-[10px] text-zinc-500">
                            Best:{" "}
                            {formatSingleTierBadge(
                              bestTier.tier,
                              mod.tiers.length,
                              tierMode
                            )}{" "}
                            (ilvl {bestTier.ilvl}) · {mod.tiers.length} tiers
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleAddTarget(mod)}
                        className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          alreadyAdded
                            ? "bg-emerald-500/15 text-emerald-300"
                            : disabled
                              ? "cursor-not-allowed bg-zinc-800/60 text-zinc-600"
                              : "bg-[#c89b54]/20 text-[#f3d48c] hover:bg-[#c89b54]/35"
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Added
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            Add
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 3. Strategy Selector & Custom Rule Builder */}
          <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4">
            <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
              <Wrench className="h-3.5 w-3.5" />
              Crafting Strategy
            </h3>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STRATEGY_CARDS.map((card) => {
                const active = strategy === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setStrategy(card.id)}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      card.id === "custom_rules" ? "sm:col-span-2" : ""
                    } ${
                      active
                        ? "border-[#c89b54] bg-[#c89b54]/15 shadow-sm"
                        : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          active ? "text-[#f5d88e]" : "text-zinc-200"
                        }`}
                      >
                        {card.name}
                      </span>
                      <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
                        {card.tagline}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-zinc-400">
                      {card.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Optional Essence Picker for Essence + Exalt */}
            {strategy === "preset_essence_exalt" && (
              <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <label className="block text-[11px] font-medium text-zinc-300">
                  Optional Essence (leave blank for Orb of Alchemy)
                </label>
                <select
                  value={essenceId}
                  onChange={(e) =>
                    setEssenceId(e.target.value as CurrencyId | "")
                  }
                  className="mt-1.5 w-full rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-[#c89b54] focus:outline-none"
                >
                  <option value="">None — Use Orb of Alchemy</option>
                  {ESSENCE_CURRENCIES.map((ess) => (
                    <option key={ess.id} value={ess.id}>
                      {ess.name} ({ess.costExaltEq} Ex)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Custom Step-by-Step Rule Builder */}
            {strategy === "custom_rules" && (
              <div className="mt-3 space-y-2.5 rounded-lg border border-[#c89b54]/30 bg-zinc-950/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f3d48c]">
                    Step-by-Step Rule Pipeline ({customRules.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetCustomRules}
                      className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-600 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Template
                    </button>
                    <button
                      type="button"
                      onClick={handleAddRuleStep}
                      className="flex items-center gap-1 rounded bg-[#c89b54]/25 px-2 py-1 text-[11px] font-medium text-[#f5d88e] hover:bg-[#c89b54]/40"
                    >
                      <Plus className="h-3 w-3" />
                      Add Step
                    </button>
                  </div>
                </div>

                {customRules.length === 0 ? (
                  <div className="rounded border border-dashed border-zinc-800 py-4 text-center text-xs text-zinc-500">
                    No steps yet. Click &ldquo;Add Step&rdquo; or &ldquo;Template&rdquo;.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {customRules.map((step, idx) => {
                      const relevantOmens = getRelevantOmenIds(step.currencyId);
                      const fallbackOmens =
                        relevantOmens.length > 0 ? relevantOmens : [];
                      return (
                        <div
                          key={step.id}
                          className="rounded-lg border border-zinc-800 bg-[#12131a] p-2.5"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-zinc-400">
                              Step #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveRuleStep(idx, -1)}
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                                aria-label="Move step up"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === customRules.length - 1}
                                onClick={() => handleMoveRuleStep(idx, 1)}
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30"
                                aria-label="Move step down"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveRuleStep(step.id)}
                                className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                                aria-label="Remove step"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                            <div className="sm:col-span-5">
                              <label className="mb-0.5 block text-[10px] text-zinc-500">
                                Currency
                              </label>
                              <select
                                value={step.currencyId}
                                onChange={(e) =>
                                  handleUpdateRuleStep(step.id, {
                                    currencyId: e.target.value as CurrencyId,
                                  })
                                }
                                className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-100 focus:border-[#c89b54] focus:outline-none"
                              >
                                {RULE_CURRENCIES.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.shortName} ({c.costExaltEq} Ex)
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-5">
                              <label className="mb-0.5 block text-[10px] text-zinc-500">
                                Condition
                              </label>
                              <select
                                value={step.condition}
                                onChange={(e) =>
                                  handleUpdateRuleStep(step.id, {
                                    condition: e.target
                                      .value as MonteCarloRuleCondition,
                                  })
                                }
                                className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-100 focus:border-[#c89b54] focus:outline-none"
                              >
                                {ALL_CONDITIONS.map((cond) => (
                                  <option key={cond} value={cond}>
                                    {CONDITION_LABELS[cond]}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-0.5 block text-[10px] text-zinc-500">
                                Repeats
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={25}
                                value={step.maxRepeats}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isNaN(v)) {
                                    handleUpdateRuleStep(step.id, {
                                      maxRepeats: Math.max(
                                        1,
                                        Math.min(25, Math.floor(v))
                                      ),
                                    });
                                  }
                                }}
                                className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-center font-mono text-[11px] text-zinc-100 focus:border-[#c89b54] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Relevant Omens */}
                          {fallbackOmens.length > 0 && (
                            <div className="mt-2">
                              <div className="mb-1 text-[10px] text-zinc-500">
                                Active Omens for this step:
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {fallbackOmens.map((omenId) => {
                                  const omen =
                                    OMEN_MAP[omenId] ??
                                    OMENS.find((o) => o.id === omenId);
                                  if (!omen) return null;
                                  const enabled = step.omens.includes(omenId);
                                  return (
                                    <button
                                      key={omenId}
                                      type="button"
                                      onClick={() =>
                                        handleToggleRuleOmen(step.id, omenId)
                                      }
                                      title={`${omen.name} (${omen.costExaltEq} Ex): ${omen.effect}`}
                                      className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                                        enabled
                                          ? "border-[#c89b54] bg-[#c89b54]/25 font-medium text-[#f5d88e]"
                                          : "border-zinc-700/80 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                                      }`}
                                    >
                                      {omen.name.replace(/^Omen of (the )?/i, "")}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Keep RULE_OMEN_IDS referenced for full catalog consistency */}
                <p className="text-[10px] text-zinc-500">
                  Loops in order up to Max Steps/Trial until all target mods hit.{" "}
                  {RULE_OMEN_IDS.length} Omens supported.
                </p>
              </div>
            )}
          </div>

          {/* 4. Trial Controls & Run/Stop Button */}
          <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
                  Simulation Trials
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRIAL_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setTrials(n)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        trials === n
                          ? "border-[#c89b54] bg-[#c89b54]/20 text-[#f5d88e]"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      {n.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
                  Max Steps / Trial
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {MAX_STEP_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setMaxStepsPerTrial(n)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                        maxStepsPerTrial === n
                          ? "border-[#c89b54] bg-[#c89b54]/20 text-[#f5d88e]"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isRunning ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleStopSimulation}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/60 bg-rose-600/25 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-600/40"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop Simulation ({progress.done.toLocaleString()} /{" "}
                  {progress.total.toLocaleString()})
                </button>
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#b8863b] via-[#e3b963] to-[#f7dc94] transition-all duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-400">
                    <span>Running async chunks (60fps safe)...</span>
                    <span className="font-mono text-[#f0c76e]">
                      {progressPct}%
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRunSimulation}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#d8ae63]/60 bg-gradient-to-r from-[#8f6729] via-[#b88839] to-[#8f6729] px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-md transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                Run Simulation ({trials.toLocaleString()} Trials)
              </button>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Analytics & Sample Output */}
        <div className="space-y-4 xl:col-span-7">
          {!result ? (
            <div className="flex min-h-[460px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-[#111218] p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#c89b54]/30 bg-[#c89b54]/10 text-[#e3c178]">
                <BarChart3 className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-zinc-200">
                Ready to Simulate Your Craft
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
                Select 1–4 target modifiers on the left, choose a PoE 2 crafting
                strategy (or build your own step-by-step recipe), and click{" "}
                <span className="font-semibold text-[#f0c76e]">
                  Run Simulation
                </span>{" "}
                to compute cost distributions, P90 worst-case estimates, and a
                loadable winning item.
              </p>
            </div>
          ) : (
            <>
              {stoppedEarly && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200">
                  Simulation stopped early after{" "}
                  <span className="font-semibold">
                    {result.trialsRun.toLocaleString()}
                  </span>{" "}
                  trials. Showing partial results below.
                </div>
              )}

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-3">
                  <div className="text-[11px] text-zinc-400">Success Rate</div>
                  <div
                    className={`mt-1 text-xl font-bold ${
                      result.successRatePct >= 50
                        ? "text-emerald-400"
                        : result.successRatePct > 0
                          ? "text-amber-300"
                          : "text-rose-400"
                    }`}
                  >
                    {result.successRatePct.toFixed(1)}%
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    {result.successes.toLocaleString()} /{" "}
                    {result.trialsRun.toLocaleString()} trials
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-3">
                  <div className="text-[11px] text-zinc-400">Average Cost</div>
                  <div className="mt-1 text-xl font-bold text-[#f5d88e]">
                    {formatEx(result.avgCostEx)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    Min {formatEx(result.minCostEx)}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-3">
                  <div className="text-[11px] text-zinc-400">Median (P50)</div>
                  <div className="mt-1 text-xl font-bold text-sky-300">
                    {formatEx(result.medianCostEx)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    50th percentile
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-3">
                  <div className="text-[11px] text-zinc-400">P90 Worst-Case</div>
                  <div className="mt-1 text-xl font-bold text-orange-300">
                    {formatEx(result.p90CostEx)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    Max {formatEx(result.maxCostEx)}
                  </div>
                </div>

                <div className="col-span-2 rounded-xl border border-zinc-800 bg-[#121319] p-3 sm:col-span-1">
                  <div className="text-[11px] text-zinc-400">Avg Steps</div>
                  <div className="mt-1 text-xl font-bold text-zinc-100">
                    {result.avgSteps.toFixed(1)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    {result.durationMs} ms run
                  </div>
                </div>
              </div>

              {/* Interactive Cost Distribution Histogram */}
              <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Cost Distribution Histogram (Exalted Equivalent)
                  </h3>
                  {hoveredBucketIdx !== null &&
                  result.histogram[hoveredBucketIdx] ? (
                    <div className="rounded-md border border-[#c89b54]/40 bg-[#1c1710] px-2.5 py-1 text-[11px] text-[#f5d88e]">
                      <span className="font-semibold">
                        {result.histogram[hoveredBucketIdx].minEx.toFixed(1)}–
                        {result.histogram[hoveredBucketIdx].maxEx.toFixed(1)} Ex
                      </span>
                      :{" "}
                      {result.histogram[hoveredBucketIdx].count.toLocaleString()}{" "}
                      trials (
                      {result.trialsRun > 0
                        ? (
                            (result.histogram[hoveredBucketIdx].count /
                              result.trialsRun) *
                            100
                          ).toFixed(1)
                        : "0.0"}
                      %)
                    </div>
                  ) : (
                    <span className="text-[11px] text-zinc-500">
                      Hover a bar for exact bucket breakdown
                    </span>
                  )}
                </div>

                {result.histogram.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    No cost data recorded.
                  </div>
                ) : (
                  <div className="relative">
                    <div className="flex h-48 items-end gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 pb-3 pt-6">
                      {result.histogram.map((bucket, idx) => {
                        const heightPct = Math.max(
                          bucket.count > 0 ? 4 : 0,
                          Math.round((bucket.count / maxBucketCount) * 100)
                        );
                        const isHovered = hoveredBucketIdx === idx;
                        const sharePct =
                          result.trialsRun > 0
                            ? ((bucket.count / result.trialsRun) * 100).toFixed(1)
                            : "0";

                        return (
                          <div
                            key={`${bucket.bucketLabel}_${idx}`}
                            onMouseEnter={() => setHoveredBucketIdx(idx)}
                            onMouseLeave={() => setHoveredBucketIdx(null)}
                            className="group relative flex h-full flex-1 flex-col items-center justify-end"
                          >
                            {/* Floating Tooltip */}
                            {isHovered && (
                              <div className="pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-md border border-[#c89b54]/60 bg-zinc-950 px-2 py-1 text-[10px] text-zinc-100 shadow-lg">
                                <div className="font-semibold text-[#f5d88e]">
                                  {bucket.minEx.toFixed(1)}–
                                  {bucket.maxEx.toFixed(1)} Ex
                                </div>
                                <div>
                                  {bucket.count.toLocaleString()} trials (
                                  {sharePct}%)
                                </div>
                              </div>
                            )}

                            <div
                              className={`w-full rounded-t-md transition-all duration-150 ${
                                isHovered
                                  ? "bg-gradient-to-t from-[#c89b54] to-[#fae09e] shadow-[0_0_12px_rgba(232,199,134,0.35)]"
                                  : "bg-gradient-to-t from-[#7c5c26]/90 to-[#d4a853]/90"
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* X-Axis Labels */}
                    <div className="mt-1.5 flex gap-1.5 px-3">
                      {result.histogram.map((bucket, idx) => (
                        <div
                          key={`lbl_${idx}`}
                          className="flex-1 truncate text-center font-mono text-[10px] text-zinc-500"
                          title={`${bucket.bucketLabel} Ex`}
                        >
                          {bucket.bucketLabel}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Grid: Currency Consumption + Sample Winning Craft */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Average Currency Consumption */}
                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4 lg:col-span-5">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
                    <Coins className="h-3.5 w-3.5" />
                    Avg Currency / Trial
                  </h3>

                  {usageRows.length === 0 ? (
                    <div className="py-6 text-center text-xs text-zinc-500">
                      No currency consumed.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {usageRows.map((row) => (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: row.accent }}
                            />
                            <span className="truncate text-zinc-200">
                              {row.name}
                            </span>
                            {row.kind === "Omen" && (
                              <span className="shrink-0 rounded bg-purple-500/20 px-1 py-0.5 text-[9px] font-semibold uppercase text-purple-300">
                                Omen
                              </span>
                            )}
                          </div>
                          <div className="shrink-0 text-right font-mono">
                            <span className="font-semibold text-zinc-100">
                              ×{row.avgQty.toFixed(2)}
                            </span>
                            <span className="ml-1.5 text-[10px] text-zinc-500">
                              ({row.exPerTrial.toFixed(1)} Ex)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sample Winning Craft */}
                <div className="rounded-xl border border-zinc-800 bg-[#121319] p-4 lg:col-span-7">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#e3c178]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Sample Winning Craft
                    </h3>
                    {result.sampleSuccessItem && (
                      <button
                        type="button"
                        onClick={() =>
                          onLoadItemInSimulator(result.sampleSuccessItem!)
                        }
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                      >
                        Load Winning Craft into Simulator
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {result.sampleSuccessItem ? (
                    <ItemTooltip
                      item={result.sampleSuccessItem}
                      tierMode={tierMode}
                      showAdvanced
                      compact
                    />
                  ) : (
                    <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400">
                      <p className="font-medium text-zinc-300">
                        0 winning crafts hit within {maxStepsPerTrial} steps/trial.
                      </p>
                      <p className="mt-1.5 text-zinc-500">
                        Try increasing Max Steps per Trial, relaxing a target&apos;s
                        minimum tier, or switching to Chaos + Whittling / Essence +
                        Exalt.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
