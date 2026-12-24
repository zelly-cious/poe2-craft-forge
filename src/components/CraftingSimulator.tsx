"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Undo2,
  RotateCcw,
  Copy,
  Check,
  Upload,
  BookmarkPlus,
  Search,
  Sparkles,
  Flame,
  ChevronDown,
  ChevronUp,
  Coins,
  ScrollText,
  X,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Gem,
  Dices,
  GitBranch,
  Trash2,
  History,
  FlaskConical,
  Layers,
  Loader2,
} from "lucide-react";
import type {
  AnointNotable,
  BaseItem,
  Checkpoint,
  CraftedItem,
  CraftingLogEntry,
  CurrencyDef,
  CurrencyGroup,
  CurrencyId,
  ItemCategory,
  ItemSubClass,
  OmenId,
  Poe2ClassCatalog,
  TierDisplayMode,
} from "@/lib/poe2/types";
import { BASE_ITEMS, RUNES } from "@/lib/poe2/bases";
import { ALL_SUBCLASSES } from "@/lib/poe2/catalog";
import { ANOINT_NOTABLES, LIQUID_EMOTIONS } from "@/lib/poe2/anoints";
import { CURRENCIES, OMENS, OMEN_MAP } from "@/lib/poe2/currencies";
import {
  createBaseItem,
  formatModifierText,
  formatTierLabel,
  socketRune,
} from "@/lib/poe2/engine";
import { exportPoe2ItemText } from "@/lib/poe2/parser";
import { ItemTooltip } from "@/components/ItemTooltip";
import { PoeIcon } from "@/components/PoeIcon";

export interface CraftingSimulatorProps {
  item: CraftedItem;
  onItemChange: (item: CraftedItem) => void;
  activeOmens: OmenId[];
  onToggleOmen: (id: OmenId) => void;
  onClearOmens: () => void;
  history: CraftingLogEntry[];
  onApplyCurrency: (id: CurrencyId, repeatCount?: number) => void;
  onRevealDesecrated: (idx: number) => void;
  onRerollDesecrated: () => void;
  onApplyAnoint: (notable: AnointNotable) => void;
  onUndo: () => void;
  onReset: () => void;
  onSaveCraft: (note?: string) => void;
  onOpenImport: () => void;
  totalCost: number;
  lastMessage: {
    text: string;
    ok: boolean;
    errorCode?: string;
    errorHint?: string;
  } | null;
  selectedSubClass: ItemSubClass;
  onSelectSubClass: (subClass: ItemSubClass) => void;
  classCatalog: Poe2ClassCatalog | null;
  catalogLoading: boolean;
  tierMode: TierDisplayMode;
  onToggleTierMode: () => void;
  checkpoints: Checkpoint[];
  onSaveCheckpoint: (name?: string) => void;
  onRestoreCheckpoint: (id: string) => void;
  onDeleteCheckpoint: (id: string) => void;
}

const CATEGORY_FILTERS: { id: "all" | ItemCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "weapon", label: "Weapon" },
  { id: "armour", label: "Armour" },
  { id: "offhand", label: "Off-hand" },
  { id: "jewellery", label: "Jewellery" },
  { id: "jewel", label: "Jewel" },
  { id: "waystone", label: "Waystone" },
  { id: "tablet", label: "Tablet" },
];

const CURRENCY_TABS: CurrencyGroup[] = [
  "Basic Orbs",
  "Tiered Orbs",
  "Meta & Finishing",
  "Essences",
  "Abyssal Bones",
  "Forgemarks & Bench",
  "Catalysts",
];

const QUICK_ILVLS = [65, 75, 81, 82];

const CHECKPOINT_PRESETS = ["Before Annul", "Before Vaal"];

const EMOTION_MAP = new Map(LIQUID_EMOTIONS.map((e) => [e.id, e]));

function formatExaltCost(cost: number): string {
  if (cost <= 0) return "Free";
  if (cost >= 100) return `${Math.round(cost)} Ex`;
  if (Number.isInteger(cost)) return `${cost} Ex`;
  return `${cost.toFixed(1)} Ex`;
}

function isEndgameBase(base: BaseItem): boolean {
  if (typeof base.isEndgame === "boolean") return base.isEndgame;
  if (
    base.category === "jewel" ||
    base.category === "waystone" ||
    base.category === "tablet"
  ) {
    return true;
  }
  return base.reqLevel >= 65;
}

export function CraftingSimulator({
  item,
  onItemChange,
  activeOmens,
  onToggleOmen,
  onClearOmens,
  history,
  onApplyCurrency,
  onRevealDesecrated,
  onRerollDesecrated,
  onApplyAnoint,
  onUndo,
  onReset,
  onSaveCraft,
  onOpenImport,
  totalCost,
  lastMessage,
  selectedSubClass,
  onSelectSubClass,
  classCatalog,
  catalogLoading,
  tierMode,
  onToggleTierMode,
  checkpoints,
  onSaveCheckpoint,
  onRestoreCheckpoint,
  onDeleteCheckpoint,
}: CraftingSimulatorProps) {
  const [baseSearch, setBaseSearch] = useState("");
  const [baseCategory, setBaseCategory] = useState<"all" | ItemCategory>("all");
  const [endgameOnly, setEndgameOnly] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [altHeld, setAltHeld] = useState(false);
  const [selectedSocket, setSelectedSocket] = useState(0);
  const [activeCurrencyTab, setActiveCurrencyTab] =
    useState<CurrencyGroup>("Basic Orbs");
  const [hoveredCurrency, setHoveredCurrency] = useState<CurrencyDef | null>(
    null
  );
  const [omensExpanded, setOmensExpanded] = useState(true);
  const [omenSearch, setOmenSearch] = useState("");
  const [copiedText, setCopiedText] = useState(false);
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [checkpointName, setCheckpointName] = useState("");
  const [anointSearch, setAnointSearch] = useState("");
  const [selectedAnointId, setSelectedAnointId] = useState<string>(
    ANOINT_NOTABLES[0]?.id ?? ""
  );
  const [dismissedMessage, setDismissedMessage] = useState<{
    text: string;
    ok: boolean;
    errorCode?: string;
    errorHint?: string;
  } | null>(null);
  const [localError, setLocalError] = useState<{
    code: string;
    message: string;
    hint: string;
  } | null>(null);

  // Keyboard shortcuts: Hold Alt for Advanced Mod Descriptions, Ctrl/Cmd+Z for Undo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        setAltHeld(true);
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "z"
      ) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          target?.isContentEditable
        ) {
          return;
        }
        if (history.length > 0) {
          e.preventDefault();
          onUndo();
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        setAltHeld(false);
      }
    };
    const handleBlur = () => setAltHeld(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [history.length, onUndo]);

  const safeSelectedSocket =
    item.sockets > 0 ? Math.min(selectedSocket, item.sockets - 1) : 0;

  const visibleSubClasses = useMemo(() => {
    if (baseCategory === "all") return ALL_SUBCLASSES;
    return ALL_SUBCLASSES.filter((entry) => entry.category === baseCategory);
  }, [baseCategory]);

  const handleCategoryChange = (cat: "all" | ItemCategory) => {
    setBaseCategory(cat);
    if (cat !== "all") {
      const inCat = ALL_SUBCLASSES.filter((s) => s.category === cat);
      const currentInCat = inCat.some((s) => s.subClass === selectedSubClass);
      if (!currentInCat && inCat[0]) {
        onSelectSubClass(inCat[0].subClass);
      }
    }
  };

  const catalogBases = useMemo(() => {
    if (classCatalog && classCatalog.bases.length > 0) {
      return classCatalog.bases;
    }
    const fallbackForSubClass = BASE_ITEMS.filter(
      (b) => b.subClass === selectedSubClass
    );
    return fallbackForSubClass.length > 0 ? fallbackForSubClass : BASE_ITEMS;
  }, [classCatalog, selectedSubClass]);

  const filteredBases = useMemo(() => {
    const q = baseSearch.trim().toLowerCase();
    return catalogBases.filter((b) => {
      if (endgameOnly && !isEndgameBase(b)) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.subClass.toLowerCase().includes(q) ||
        (b.implicit?.template.toLowerCase().includes(q) ?? false)
      );
    });
  }, [catalogBases, baseSearch, endgameOnly]);

  const filteredAnoints = useMemo(() => {
    const q = anointSearch.trim().toLowerCase();
    if (!q) return ANOINT_NOTABLES;
    return ANOINT_NOTABLES.filter((n) => {
      if (n.name.toLowerCase().includes(q)) return true;
      if (n.effects.some((eff) => eff.toLowerCase().includes(q))) return true;
      return n.emotions.some((emId) => {
        const em = EMOTION_MAP.get(emId);
        return (
          emId.toLowerCase().includes(q) ||
          (em?.name.toLowerCase().includes(q) ?? false)
        );
      });
    });
  }, [anointSearch]);

  const selectedAnointNotable = useMemo(() => {
    return (
      ANOINT_NOTABLES.find((n) => n.id === selectedAnointId) ??
      filteredAnoints[0] ??
      ANOINT_NOTABLES[0]
    );
  }, [selectedAnointId, filteredAnoints]);

  const tabCurrencies = useMemo(
    () => CURRENCIES.filter((c) => c.group === activeCurrencyTab),
    [activeCurrencyTab]
  );

  const filteredOmens = useMemo(() => {
    const q = omenSearch.trim().toLowerCase();
    if (!q) return OMENS;
    return OMENS.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.appliesTo.toLowerCase().includes(q) ||
        o.effect.toLowerCase().includes(q)
    );
  }, [omenSearch]);

  const handleCopyItemText = async () => {
    try {
      const text = exportPoe2ItemText(item);
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable in this browser context.");
      }
      await navigator.clipboard.writeText(text);
      setLocalError(null);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch (err) {
      setLocalError({
        code: "CLIPBOARD_WRITE_FAILED",
        message:
          err instanceof Error
            ? err.message
            : "Browser blocked writing item text to the clipboard.",
        hint: "Ensure this tab is focused and clipboard permissions are allowed, or use HTTPS/localhost.",
      });
    }
  };

  const getCraftingFixHint = (msg: string): string => {
    const lower = msg.toLowerCase();
    if (lower.includes("corrupt")) {
      return "Corrupted items are permanently locked. Click Reset (or restore a Checkpoint) to continue.";
    }
    if (lower.includes("unrevealed") || lower.includes("desecrat")) {
      return "Pick one of the 3 Abyssal modifiers in the Well of Souls panel below (or reroll with Abyssal Echoes) before applying another orb.";
    }
    if (lower.includes("normal")) {
      return "Use an Orb of Transmutation or Orb of Alchemy on a Normal base first.";
    }
    if (lower.includes("magic")) {
      return "Upgrade a Normal item with Transmutation, or use a Regal/Essence to promote Magic to Rare.";
    }
    if (lower.includes("rare")) {
      return "Upgrade this item to Rare first using an Orb of Alchemy, Regal Orb, or Normal Essence.";
    }
    if (
      lower.includes("full") ||
      lower.includes("max") ||
      lower.includes("prefix") ||
      lower.includes("suffix")
    ) {
      return "Remove an affix with an Orb of Annulment (optionally with Sinistral/Dextral Annulment) or swap one with Chaos/Perfect Essence.";
    }
    if (lower.includes("ilvl") || lower.includes("item level")) {
      return "Raise the Item Level slider on the left (e.g. to 81 or 82) so higher-tier modifiers become eligible.";
    }
    return "Check the item rarity, open prefix/suffix slots, and hovered currency restriction before trying again.";
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCraft(saveNote.trim() || undefined);
    setSaveNote("");
    setShowSavePrompt(false);
  };

  const handleSaveCheckpointSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCheckpoint(checkpointName.trim() || undefined);
    setCheckpointName("");
  };

  const isWeapon = item.base.category === "weapon";
  const isAmulet = item.base.subClass === "Amulet";
  const effectiveShowAdvanced = showAdvanced || altHeld;
  const hasUnrevealed = Boolean(item.unrevealedDesecrated);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
      {/* ==================== LEFT COLUMN: Base Selector, ilvl, Checkpoints, Anoint, Runes ==================== */}
      <aside className="space-y-4 lg:col-span-3">
        {/* Base Item Selector */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              Base Item
            </h2>
            <div className="flex items-center gap-1.5">
              {catalogLoading && (
                <Loader2 className="h-3 w-3 animate-spin text-[#c89b54]" />
              )}
              <span className="text-[11px] font-mono text-zinc-400">
                {filteredBases.length} bases
              </span>
            </div>
          </div>

          {/* Category Filter Strip (Single-line horizontally scrollable) */}
          <div className="mb-2 flex flex-nowrap gap-1 overflow-x-auto pb-1.5 whitespace-nowrap">
            {CATEGORY_FILTERS.map((cat) => {
              const active = baseCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                    active
                      ? "border-[#c89b54]/70 bg-[#c89b54]/20 text-[#f5df8c]"
                      : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* SubClass Selector Dropdown + Endgame Toggle */}
          <div className="mb-2 flex items-center gap-1.5">
            <select
              aria-label="Item SubClass"
              value={selectedSubClass}
              onChange={(e) =>
                onSelectSubClass(e.target.value as ItemSubClass)
              }
              className="min-w-0 flex-1 rounded-lg border border-zinc-700/80 bg-zinc-950/90 px-2 py-1.5 text-xs text-zinc-100 focus:border-[#c89b54]/70 focus:outline-none"
            >
              {visibleSubClasses.map((entry) => (
                <option key={entry.subClass} value={entry.subClass}>
                  {entry.subClass}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setEndgameOnly((v) => !v)}
              title={
                endgameOnly
                  ? "Showing Endgame bases only — click to show all bases"
                  : "Showing all bases — click to filter to Endgame bases"
              }
              className={`shrink-0 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                endgameOnly
                  ? "border-[#c89b54]/80 bg-[#c89b54]/20 text-[#f5df8c]"
                  : "border-zinc-700/80 bg-zinc-950/80 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
              }`}
            >
              {endgameOnly ? "Endgame" : "All Bases"}
            </button>
          </div>

          {/* Search Input */}
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={baseSearch}
              onChange={(e) => setBaseSearch(e.target.value)}
              placeholder={`Search ${selectedSubClass} bases...`}
              className="w-full rounded-lg border border-zinc-700/70 bg-zinc-950/90 py-1.5 pr-7 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#c89b54]/70 focus:outline-none"
            />
            {baseSearch && (
              <button
                type="button"
                onClick={() => setBaseSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Scrollable Base List */}
          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {catalogLoading && filteredBases.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#c89b54]" />
                <span>Loading {selectedSubClass} catalog...</span>
              </div>
            ) : filteredBases.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-500">
                No matching base items.
                {endgameOnly && " Try switching to All Bases."}
              </p>
            ) : (
              filteredBases.map((base) => {
                const selected = item.base.id === base.id;
                return (
                  <button
                    key={base.id}
                    type="button"
                    onClick={() =>
                      onItemChange(createBaseItem(base, item.ilvl))
                    }
                    className={`w-full rounded-lg border px-2 py-1.5 text-left transition ${
                      selected
                        ? "border-[#c89b54]/80 bg-[#c89b54]/15 shadow-[inset_0_0_12px_rgba(200,155,84,0.12)]"
                        : "border-zinc-800/80 bg-zinc-950/60 hover:border-[#c89b54]/40 hover:bg-zinc-900/70"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <PoeIcon
                        src={base.iconUrl}
                        alt={base.name}
                        size={24}
                        accent={selected ? "#e8c786" : "#a1a1aa"}
                        className="rounded border border-zinc-800/80 bg-zinc-950/90 p-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`truncate text-xs font-medium ${
                              selected ? "text-[#f5df8c]" : "text-zinc-200"
                            }`}
                          >
                            {base.name}
                          </span>
                          <span className="shrink-0 rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            Lv {base.reqLevel}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                          <span className="truncate">
                            {base.implicit
                              ? base.implicit.template
                              : base.subClass}
                          </span>
                          {base.maxSockets > 0 && (
                            <span className="shrink-0">
                              {base.maxSockets}S
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Item Level Control */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#c89b54]" />
              Item Level
            </h2>
            <span className="rounded border border-[#c89b54]/40 bg-[#c89b54]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#f5df8c]">
              ilvl {item.ilvl}
            </span>
          </div>

          <input
            type="range"
            min={1}
            max={86}
            value={item.ilvl}
            onChange={(e) =>
              onItemChange({ ...item, ilvl: Number(e.target.value) })
            }
            className="w-full accent-[#c89b54] cursor-pointer"
          />

          <div className="mt-2 flex items-center justify-between gap-1.5">
            {QUICK_ILVLS.map((lvl) => {
              const active = item.ilvl === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onItemChange({ ...item, ilvl: lvl })}
                  className={`flex-1 rounded border py-1 font-mono text-[11px] font-medium transition ${
                    active
                      ? "border-[#c89b54]/80 bg-[#c89b54]/20 text-[#f5df8c]"
                      : "border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </section>

        {/* Checkpoints / Branching Snapshots */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              <GitBranch className="h-3.5 w-3.5 text-[#c89b54]" />
              Checkpoints
            </h2>
            <span className="font-mono text-[11px] text-zinc-400">
              {checkpoints.length} saved
            </span>
          </div>

          <form
            onSubmit={handleSaveCheckpointSubmit}
            className="mb-2 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={checkpointName}
              onChange={(e) => setCheckpointName(e.target.value)}
              placeholder="Snapshot name..."
              className="min-w-0 flex-1 rounded-lg border border-zinc-700/80 bg-zinc-950/90 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#c89b54]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-[#c89b54]/60 bg-[#c89b54]/20 px-2.5 py-1.5 text-[11px] font-semibold text-[#f5df8c] transition hover:bg-[#c89b54]/30"
            >
              Save
            </button>
          </form>

          {/* Quick Checkpoint Presets */}
          <div className="mb-2.5 flex flex-wrap gap-1">
            {CHECKPOINT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onSaveCheckpoint(preset)}
                className="rounded border border-zinc-800 bg-zinc-950/70 px-2 py-0.5 text-[10px] text-zinc-400 transition hover:border-[#c89b54]/50 hover:text-[#e8c786]"
              >
                + {preset}
              </button>
            ))}
          </div>

          {checkpoints.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              Save a snapshot before risky Annuls, Chaos, or Vaal Orbs to branch
              and restore anytime.
            </p>
          ) : (
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-1.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-zinc-200">
                      {cp.name}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {cp.item.rarity} · {cp.stepsCount} steps ·{" "}
                      {formatExaltCost(cp.totalCost)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onRestoreCheckpoint(cp.id)}
                      title="Restore this checkpoint"
                      className="inline-flex items-center gap-1 rounded border border-[#c89b54]/45 bg-[#c89b54]/15 px-2 py-0.5 text-[10px] font-medium text-[#f5df8c] transition hover:bg-[#c89b54]/25"
                    >
                      <History className="h-3 w-3" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCheckpoint(cp.id)}
                      aria-label={`Delete checkpoint ${cp.name}`}
                      className="rounded border border-zinc-800 p-1 text-zinc-500 transition hover:border-red-500/50 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Delirium Anointing Panel (Amulets Only) */}
        {isAmulet && (
          <section className="poe-card rounded-xl border-[#b4b4ff]/35 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-widest text-[#b4b4ff]">
                <FlaskConical className="h-3.5 w-3.5 text-[#a88bff]" />
                Delirium Anointing
              </h2>
              <span className="font-mono text-[10px] text-zinc-400">
                {ANOINT_NOTABLES.length} notables
              </span>
            </div>

            {item.anoint && (
              <div className="mb-2 rounded-lg border border-[#b4b4ff]/35 bg-[#b4b4ff]/10 px-2.5 py-1.5 text-[11px] text-[#d3d3ff]">
                Current:{" "}
                <span className="font-semibold text-[#b4b4ff]">
                  Allocates {item.anoint.name}
                </span>
              </div>
            )}

            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={anointSearch}
                onChange={(e) => setAnointSearch(e.target.value)}
                placeholder="Search notables, effects, emotions..."
                className="w-full rounded-lg border border-zinc-700/70 bg-zinc-950/90 py-1.5 pr-7 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#b4b4ff]/70 focus:outline-none"
              />
              {anointSearch && (
                <button
                  type="button"
                  onClick={() => setAnointSearch("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  aria-label="Clear anoint search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {filteredAnoints.map((notable) => {
                const isSelected = selectedAnointNotable?.id === notable.id;
                const isCurrent = item.anoint?.id === notable.id;
                return (
                  <button
                    key={notable.id}
                    type="button"
                    onClick={() => setSelectedAnointId(notable.id)}
                    className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                      isSelected
                        ? "border-[#b4b4ff]/75 bg-[#b4b4ff]/15"
                        : "border-zinc-800/80 bg-zinc-950/65 hover:border-zinc-700 hover:bg-zinc-900/75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#d3d3ff]">
                        {notable.name}
                      </span>
                      {isCurrent && (
                        <span className="rounded border border-[#b4b4ff]/45 bg-[#b4b4ff]/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#d3d3ff]">
                          Active
                        </span>
                      )}
                    </div>

                    {/* 3 Liquid Emotions */}
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {notable.emotions.map((emId, idx) => {
                        const em = EMOTION_MAP.get(emId);
                        return (
                          <span
                            key={`${emId}-${idx}`}
                            className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-900/90 px-1.5 py-0.5 text-[10px] text-zinc-300"
                          >
                            <PoeIcon
                              src={em?.iconUrl}
                              alt={em?.name ?? emId}
                              size={12}
                              accent={em?.accent ?? "#a88bff"}
                            />
                            <span className="capitalize">{emId}</span>
                          </span>
                        );
                      })}
                    </div>

                    {/* Effects */}
                    <div className="mt-1 space-y-0.5 text-[10px] leading-snug text-zinc-400">
                      {notable.effects.map((eff, idx) => (
                        <div key={idx}>{eff}</div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedAnointNotable && (
              <button
                type="button"
                disabled={item.corrupted}
                onClick={() => onApplyAnoint(selectedAnointNotable)}
                className="mt-2.5 w-full rounded-lg border border-[#b4b4ff]/60 bg-[#b4b4ff]/20 px-3 py-1.5 text-xs font-semibold text-[#e3e3ff] transition hover:bg-[#b4b4ff]/30 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Anoint Amulet — {selectedAnointNotable.name}
              </button>
            )}
          </section>
        )}

        {/* Rune / Soul Core Socketer */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              <Gem className="h-3.5 w-3.5 text-[#c89b54]" />
              Runes &amp; Soul Cores
            </h2>
            <span className="font-mono text-[11px] text-zinc-400">
              {item.sockets}/{item.base.maxSockets} sockets
            </span>
          </div>

          {item.base.maxSockets === 0 ? (
            <p className="text-xs text-zinc-500">
              This base type ({item.base.subClass}) cannot have Rune sockets.
            </p>
          ) : item.sockets === 0 ? (
            <p className="text-xs text-zinc-400">
              No sockets yet. Apply an{" "}
              <span className="text-[#e8c786]">Artificer&apos;s Orb</span> from
              Meta &amp; Finishing to unlock Rune sockets.
            </p>
          ) : (
            <div className="space-y-2.5">
              {/* Socket Slot Selector */}
              <div className="flex items-center gap-1.5">
                {Array.from({ length: item.sockets }).map((_, idx) => {
                  const rune = item.socketedRunes[idx] ?? null;
                  const active = safeSelectedSocket === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedSocket(idx)}
                      className={`flex-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? "border-[#c89b54]/80 bg-[#c89b54]/20 text-[#f5df8c]"
                          : "border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      Socket {idx + 1}
                      {rune ? " •" : ""}
                    </button>
                  );
                })}
                {item.socketedRunes[safeSelectedSocket] && (
                  <button
                    type="button"
                    onClick={() =>
                      onItemChange(socketRune(item, safeSelectedSocket, null))
                    }
                    title="Clear selected socket"
                    className="rounded-md border border-zinc-700/70 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-400 hover:border-red-500/50 hover:text-red-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Rune List */}
              <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
                {RUNES.map((rune) => {
                  const isSocketedHere =
                    item.socketedRunes[safeSelectedSocket]?.id === rune.id;
                  return (
                    <button
                      key={rune.id}
                      type="button"
                      onClick={() =>
                        onItemChange(socketRune(item, safeSelectedSocket, rune))
                      }
                      className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                        isSocketedHere
                          ? "border-[#c89b54]/80 bg-[#c89b54]/15"
                          : "border-zinc-800/80 bg-zinc-950/60 hover:border-zinc-700 hover:bg-zinc-900/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                          <PoeIcon
                            src={rune.iconUrl}
                            alt={rune.name}
                            size={18}
                            fallbackLabel={
                              rune.kind === "Soul Core" ? "SC" : "R"
                            }
                            accent={rune.accent}
                          />
                          <span>{rune.name}</span>
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {rune.kind}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-400">
                        {isWeapon ? rune.weaponEffect : rune.armourEffect}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </aside>

      {/* ==================== CENTER COLUMN: Toolbar, Tooltip, Desecrated Picker, Log ==================== */}
      <main className="space-y-3.5 lg:col-span-5">
        {/* Quick Action Toolbar */}
        <div className="poe-card flex flex-wrap items-center justify-between gap-2 rounded-xl p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTierMode}
              title={
                tierMode === "coe"
                  ? "Craft of Exile Tier Mode (T1 = Best). Click to switch to PoE 2 in-game tier numbering."
                  : "PoE 2 In-Game Tier Mode (Highest T = Best). Click to switch to T1 = Best."
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                tierMode === "coe"
                  ? "border-[#c89b54]/60 bg-[#c89b54]/15 text-[#f5df8c]"
                  : "border-sky-500/50 bg-sky-500/15 text-sky-200"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{tierMode === "coe" ? "T1=Best" : "PoE2"}</span>
            </button>

            <button
              type="button"
              onClick={onUndo}
              disabled={history.length === 0}
              title="Undo last step (Ctrl+Z)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#c89b54]/60 hover:text-[#f5df8c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
              <span className="hidden sm:inline font-mono text-[10px] text-zinc-500">
                Ctrl+Z
              </span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-red-500/50 hover:text-red-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleCopyItemText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-900/90 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-[#c89b54]/60 hover:text-[#f5df8c]"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy PoE2</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/45 bg-[#c89b54]/10 px-2.5 py-1.5 text-xs font-medium text-[#e8c786] transition hover:border-[#e8c786]/70 hover:bg-[#c89b54]/20"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSavePrompt((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>

        {/* Optional Save Note Inline Bar */}
        {showSavePrompt && (
          <form
            onSubmit={handleConfirmSave}
            className="poe-card flex items-center gap-2 rounded-xl border-[#c89b54]/50 p-2.5"
          >
            <input
              type="text"
              value={saveNote}
              onChange={(e) => setSaveNote(e.target.value)}
              placeholder="Optional craft note (e.g. T1 Phys + Desecrated Crit)..."
              autoFocus
              className="flex-1 rounded-lg border border-zinc-700/80 bg-zinc-950/90 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#c89b54]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#c89b54] px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-[#e8c786]"
            >
              Save to Stash
            </button>
            <button
              type="button"
              onClick={() => setShowSavePrompt(false)}
              className="rounded-lg border border-zinc-700 px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        {/* Local Error Troubleshooting Banner (e.g. Clipboard failure) */}
        {localError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/55 bg-red-950/45 p-3 text-xs text-red-100"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-red-200">
                      Action Failed
                    </span>
                    <code className="rounded border border-red-500/40 bg-red-950/80 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
                      {localError.code}
                    </code>
                  </div>
                  <p className="leading-snug text-red-100/90">
                    {localError.message}
                  </p>
                  <p className="text-[11px] text-amber-200/90">
                    <span className="font-semibold text-amber-300">
                      Suggested fix:
                    </span>{" "}
                    {localError.hint}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLocalError(null)}
                aria-label="Dismiss error"
                className="rounded p-0.5 text-red-300/70 hover:bg-red-900/50 hover:text-red-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Live Status Toast / Structured Crafting Error Troubleshooting Panel */}
        {lastMessage &&
          dismissedMessage !== lastMessage &&
          (lastMessage.ok ? (
            <div className="flex items-start justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span className="leading-snug">{lastMessage.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissedMessage(lastMessage)}
                aria-label="Dismiss message"
                className="rounded p-0.5 text-emerald-300/70 hover:bg-emerald-900/40 hover:text-emerald-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div
              role="alert"
              className="rounded-xl border border-red-500/55 bg-red-950/45 p-3 text-xs text-red-100"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-red-200">
                        Crafting Action Rejected
                      </span>
                      <code className="rounded border border-red-500/40 bg-red-950/80 px-1.5 py-0.5 font-mono text-[10px] text-red-300">
                        {lastMessage.errorCode || "CRAFTING_RULE_BLOCKED"}
                      </code>
                    </div>
                    <p className="leading-snug text-red-100/90">
                      {lastMessage.text}
                    </p>
                    <p className="text-[11px] text-amber-200/90">
                      <span className="font-semibold text-amber-300">
                        Suggested fix:
                      </span>{" "}
                      {lastMessage.errorHint ||
                        getCraftingFixHint(lastMessage.text)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedMessage(lastMessage)}
                  aria-label="Dismiss error"
                  className="rounded p-0.5 text-red-300/70 hover:bg-red-900/50 hover:text-red-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

        {/* Abyssal Desecrated Reveal Panel */}
        {item.unrevealedDesecrated && (
          <section className="rounded-xl border border-[#52d681]/60 bg-gradient-to-b from-[#0f2419]/95 to-[#0a140f]/98 p-4 shadow-[0_0_30px_rgba(82,214,129,0.16)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-[#66e595]">
                  <Flame className="h-4 w-4 text-[#52d681]" />
                  Well of Souls — Choose 1 Abyssal{" "}
                  {item.unrevealedDesecrated.slot === "prefix"
                    ? "Prefix"
                    : "Suffix"}
                </h3>
                <p className="text-[11px] text-emerald-200/70">
                  Desecrated via {item.unrevealedDesecrated.boneName}. Select a
                  modifier to lock onto your item.
                </p>
              </div>

              {item.unrevealedDesecrated.rerollsLeft > 0 && (
                <button
                  type="button"
                  onClick={onRerollDesecrated}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/60 bg-purple-600/25 px-3 py-1.5 text-xs font-semibold text-purple-200 shadow-[0_0_15px_rgba(168,139,255,0.25)] transition hover:bg-purple-600/40"
                >
                  <Dices className="h-3.5 w-3.5" />
                  <span>
                    Abyssal Echoes Reroll (
                    {item.unrevealedDesecrated.rerollsLeft})
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {item.unrevealedDesecrated.options.map((opt, idx) => (
                <button
                  key={`${opt.modId}-${idx}`}
                  type="button"
                  onClick={() => onRevealDesecrated(idx)}
                  className="group w-full rounded-lg border border-[#52d681]/35 bg-zinc-950/85 p-3 text-left transition hover:border-[#52d681] hover:bg-[#10291c]/90"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#66e595] group-hover:text-emerald-200">
                      {formatModifierText(opt.template, opt.rolledValues)}
                    </span>
                    <span className="shrink-0 rounded border border-[#52d681]/40 bg-[#52d681]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#66e595]">
                      {formatTierLabel(opt, tierMode)} · ilvl {opt.ilvl}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-zinc-400">
                    <span>{opt.tierName}</span>
                    <span className="text-[#52d681] opacity-80 group-hover:opacity-100">
                      Click to Reveal →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Authentic PoE 2 Item Tooltip */}
        <ItemTooltip
          item={item}
          tierMode={tierMode}
          showAdvanced={effectiveShowAdvanced}
          onToggleAdvanced={() => setShowAdvanced((v) => !v)}
          onSocketClick={(idx) => setSelectedSocket(idx)}
        />

        {/* Currency Cost Tracker & Crafting Log */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
            <h2 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              <ScrollText className="h-3.5 w-3.5 text-[#c89b54]" />
              Crafting Log
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-zinc-400">
                Steps:{" "}
                <span className="font-mono font-semibold text-zinc-200">
                  {history.length}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-[#c89b54]/40 bg-[#c89b54]/15 px-2 py-0.5 font-mono font-semibold text-[#f5df8c]">
                <Coins className="h-3 w-3 text-[#c89b54]" />
                {formatExaltCost(totalCost)}
              </span>
            </div>
          </div>

          {history.length === 0 ? (
            <p className="py-3 text-center text-xs text-zinc-500">
              No crafting actions yet. Arm an Omen or click a Currency Orb on
              the right to begin.
            </p>
          ) : (
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {[...history].reverse().map((entry, revIdx) => (
                <div
                  key={entry.id}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950/75 px-2.5 py-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-200">
                      <span className="mr-1.5 font-mono text-[10px] text-zinc-500">
                        #{history.length - revIdx}
                      </span>
                      {entry.action}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[#e8c786]">
                      +{formatExaltCost(entry.costExaltEq)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {entry.details}
                  </p>
                  {entry.omensConsumed.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {entry.omensConsumed.map((omenId) => (
                        <span
                          key={omenId}
                          className="rounded border border-purple-500/40 bg-purple-500/15 px-1.5 py-0.5 text-[10px] text-purple-200"
                        >
                          {OMEN_MAP[omenId]?.name ?? omenId}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* ==================== RIGHT COLUMN: Active Omens Tray + 7-Group Currency Stash ==================== */}
      <aside className="space-y-4 lg:col-span-4">
        {/* Active Omens Tray */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOmensExpanded((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              <Sparkles className="h-4 w-4 text-purple-400" />
              <h2 className="font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
                Meta-Crafting Omens
              </h2>
              {activeOmens.length > 0 && (
                <span className="rounded-full border border-purple-400/60 bg-purple-500/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-purple-200">
                  {activeOmens.length} Armed
                </span>
              )}
            </button>

            <div className="flex items-center gap-1.5">
              {activeOmens.length > 0 && (
                <button
                  type="button"
                  onClick={onClearOmens}
                  className="rounded border border-zinc-700/80 px-2 py-0.5 text-[10px] text-zinc-400 transition hover:border-red-500/50 hover:text-red-300"
                >
                  Clear All
                </button>
              )}
              <button
                type="button"
                onClick={() => setOmensExpanded((v) => !v)}
                className="rounded border border-zinc-800 p-1 text-zinc-400 hover:text-zinc-200"
                aria-label={omensExpanded ? "Collapse Omens" : "Expand Omens"}
              >
                {omensExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Armed Omens Summary Strip (always visible when > 0) */}
          {activeOmens.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {activeOmens.map((id) => {
                const omen = OMEN_MAP[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onToggleOmen(id)}
                    title="Click to disarm"
                    className="inline-flex items-center gap-1.5 rounded-md border border-purple-400/70 bg-gradient-to-r from-purple-600/25 to-[#c89b54]/25 px-2 py-0.5 text-[11px] font-medium text-purple-100 shadow-[0_0_12px_rgba(168,139,255,0.2)] transition hover:border-red-400/70"
                  >
                    <PoeIcon
                      src={omen?.iconUrl}
                      alt={omen?.name ?? id}
                      size={14}
                      accent={omen?.accent ?? "#a88bff"}
                    />
                    <span>{omen?.name ?? id}</span>
                    <X className="h-3 w-3 opacity-75" />
                  </button>
                );
              })}
            </div>
          )}

          {omensExpanded && (
            <div className="mt-3 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={omenSearch}
                  onChange={(e) => setOmenSearch(e.target.value)}
                  placeholder="Filter Omens (e.g. Exalted, Chaos, Whittling)..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950/90 py-1.5 pr-7 pl-8 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-purple-400/60 focus:outline-none"
                />
                {omenSearch && (
                  <button
                    type="button"
                    onClick={() => setOmenSearch("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {filteredOmens.map((omen) => {
                  const isActive = activeOmens.includes(omen.id);
                  return (
                    <button
                      key={omen.id}
                      type="button"
                      onClick={() => onToggleOmen(omen.id)}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                        isActive
                          ? "border-[#e8c786] bg-gradient-to-r from-purple-900/45 via-[#2e2038]/60 to-[#3a2a12]/50 shadow-[0_0_16px_rgba(200,155,84,0.22)]"
                          : "border-zinc-800/80 bg-zinc-950/65 hover:border-purple-400/45 hover:bg-zinc-900/75"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <PoeIcon
                          src={omen.iconUrl}
                          alt={omen.name}
                          size={22}
                          accent={omen.accent}
                          className="mt-0.5 rounded border border-zinc-800/80 bg-zinc-950/80 p-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`truncate text-xs font-semibold ${
                                isActive ? "text-[#f5df8c]" : "text-zinc-200"
                              }`}
                            >
                              {omen.name}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                              {formatExaltCost(omen.costExaltEq)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-purple-300/80">
                              {omen.appliesTo}
                            </span>
                            {isActive && (
                              <span className="font-semibold uppercase tracking-wider text-[#e8c786]">
                                Armed
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                            {omen.effect}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 7-Group Tabbed Currency Stash */}
        <section className="poe-card rounded-xl p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-semibold uppercase tracking-widest text-[#e8c786]">
              Currency Stash
            </h2>
            <span className="font-mono text-[10px] text-zinc-500">
              Shift+Click ×5
            </span>
          </div>

          {/* Single-line horizontally scrollable tab bar for all 7 CurrencyGroups */}
          <div className="mb-3 flex flex-nowrap gap-1 overflow-x-auto whitespace-nowrap border-b border-zinc-800/80 pb-2">
            {CURRENCY_TABS.map((tab) => {
              const active = activeCurrencyTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveCurrencyTab(tab)}
                  className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    active
                      ? "border-[#c89b54]/80 bg-[#c89b54]/20 text-[#f5df8c]"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Currency Cards Grid */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {tabCurrencies.map((currency) => {
              const isReset = currency.id === "scour_reset";
              const blockedByCorrupt = item.corrupted && !isReset;
              const blockedByUnrevealed = hasUnrevealed && !isReset;
              const disabled = blockedByCorrupt || blockedByUnrevealed;

              return (
                <button
                  key={currency.id}
                  type="button"
                  disabled={disabled}
                  onClick={(e) =>
                    onApplyCurrency(currency.id, e.shiftKey ? 5 : 1)
                  }
                  onMouseEnter={() => setHoveredCurrency(currency)}
                  onMouseLeave={() => setHoveredCurrency(null)}
                  title={`${currency.name} — ${currency.description} (Shift+Click to apply up to 5×)`}
                  className={`group relative flex flex-col justify-between rounded-lg border p-2.5 text-left transition ${
                    disabled
                      ? "cursor-not-allowed border-zinc-800/60 bg-zinc-950/40 opacity-45"
                      : "border-zinc-800/90 bg-zinc-950/80 hover:-translate-y-0.5 hover:border-[#c89b54]/75 hover:bg-zinc-900/90 hover:shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <PoeIcon
                        src={currency.iconUrl}
                        alt={currency.name}
                        size={24}
                        accent={currency.accent}
                        className="rounded border border-zinc-800/70 bg-black/50 p-0.5"
                      />
                      <span className="truncate text-xs font-semibold text-zinc-100 group-hover:text-[#f5df8c]">
                        {currency.shortName}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-medium text-[#e8c786]">
                      {formatExaltCost(currency.costExaltEq)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                    <span className="rounded bg-zinc-900/90 px-1.5 py-0.5 text-[10px] text-zinc-400 border border-zinc-800">
                      {currency.restriction}
                    </span>
                    {currency.minModIlvl && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300 border border-amber-500/30">
                        ilvl ≥ {currency.minModIlvl}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Currency Hover Description Strip */}
          <div className="mt-3 rounded-lg border border-zinc-800/90 bg-zinc-950/90 p-2.5 min-h-[64px]">
            {hoveredCurrency ? (
              <div className="flex items-start gap-2.5">
                <PoeIcon
                  src={hoveredCurrency.iconUrl}
                  alt={hoveredCurrency.name}
                  size={28}
                  accent={hoveredCurrency.accent}
                  className="mt-0.5 rounded border border-zinc-800 bg-black/50 p-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="truncate text-xs font-semibold"
                      style={{ color: hoveredCurrency.accent }}
                    >
                      {hoveredCurrency.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                      ~{formatExaltCost(hoveredCurrency.costExaltEq)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-300">
                    {hoveredCurrency.description}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[11px] leading-snug text-zinc-500">
                Hover over any currency orb, Essence, Abyssal Bone, Forgemark, or
                Catalyst to inspect its exact Path of Exile 2 1.0 crafting rule.
                Hold <span className="font-mono text-zinc-300">Shift</span> and
                click to spam-apply up to 5×.
              </p>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}

export default CraftingSimulator;
