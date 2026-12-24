"use client";

import React from "react";
import {
  ExternalLink,
  Lock,
  Sparkles,
  Flame,
  Info,
  CircleDot,
  Droplet,
  Hammer,
} from "lucide-react";
import type {
  ComputedBaseStatLine,
  CraftedItem,
  ItemRarity,
  RolledModifier,
  TierDisplayMode,
} from "@/lib/poe2/types";
import {
  computeAugmentedBaseStats,
  computeItemSummary,
  formatModifierText,
  formatTierLabel,
} from "@/lib/poe2/engine";
import { PoeIcon } from "@/components/PoeIcon";

export interface ItemTooltipProps {
  item: CraftedItem;
  showAdvanced?: boolean;
  onToggleAdvanced?: () => void;
  onSocketClick?: (index: number) => void;
  compact?: boolean;
  tierMode?: TierDisplayMode;
}

const RARITY_STYLES: Record<
  ItemRarity,
  {
    frameBorder: string;
    headerBg: string;
    headerBorder: string;
    titleColor: string;
    accentColor: string;
    badgeBg: string;
  }
> = {
  Normal: {
    frameBorder: "border-zinc-500/45",
    headerBg:
      "bg-gradient-to-b from-zinc-700/40 via-zinc-800/55 to-zinc-900/90",
    headerBorder: "border-zinc-500/40",
    titleColor: "text-[#c8c8c8]",
    accentColor: "#c8c8c8",
    badgeBg: "bg-zinc-700/40 text-zinc-200 border-zinc-500/40",
  },
  Magic: {
    frameBorder: "border-[#6068d8]/60",
    headerBg:
      "bg-gradient-to-b from-[#232b6e]/75 via-[#181f4f]/80 to-[#0e1129]/95",
    headerBorder: "border-[#737cff]/45",
    titleColor: "text-[#8888ff]",
    accentColor: "#8888ff",
    badgeBg: "bg-[#232b6e]/50 text-[#a5a8ff] border-[#737cff]/40",
  },
  Rare: {
    frameBorder: "border-[#c89b54]/70",
    headerBg:
      "bg-gradient-to-b from-[#544019]/75 via-[#352811]/85 to-[#1a1409]/95",
    headerBorder: "border-[#d8ae63]/55",
    titleColor: "text-[#ffff77]",
    accentColor: "#e8c786",
    badgeBg: "bg-[#4a3715]/60 text-[#f5df8c] border-[#c89b54]/50",
  },
  Unique: {
    frameBorder: "border-[#af6025]/80",
    headerBg:
      "bg-gradient-to-b from-[#5c2c0e]/80 via-[#3b1c09]/85 to-[#1c0d05]/95",
    headerBorder: "border-[#c97434]/55",
    titleColor: "text-[#e3863d]",
    accentColor: "#af6025",
    badgeBg: "bg-[#5c2c0e]/60 text-[#f0a56b] border-[#af6025]/55",
  },
};

function formatRanges(ranges: [number, number][]): string {
  if (!ranges || ranges.length === 0) return "";
  return ranges
    .map(([min, max]) => (min === max ? `[${min}]` : `[${min}–${max}]`))
    .join(" / ");
}

function formatCatalystTagLabel(tag: string): string {
  return tag
    .split("_")
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

function getBaseStatValueClass(stat: ComputedBaseStatLine): string {
  if (stat.elementalKind === "fire") return "font-mono font-medium text-[#ff7340]";
  if (stat.elementalKind === "cold") return "font-mono font-medium text-[#5fb3ff]";
  if (stat.elementalKind === "lightning") return "font-mono font-medium text-[#ffd84d]";
  if (stat.elementalKind === "chaos") return "font-mono font-medium text-[#d84fd8]";
  if (stat.augmented) return "font-mono font-medium text-[#8888ff]";
  return "font-mono text-zinc-200";
}

function getModColorClass(mod: RolledModifier): string {
  if (mod.fractured) return "text-[#c9b37e]";
  if (mod.bloodforged) return "text-[#f6a183]";
  if (mod.desecrated) return "text-[#52d681]";
  if (mod.essence) return "text-[#a88bff]";
  return "text-[#8888ff]";
}

function getModOriginBadge(mod: RolledModifier): {
  label: string;
  className: string;
} | null {
  if (mod.fractured) {
    return {
      label: "Fractured",
      className:
        "bg-[#c9b37e]/15 text-[#d8c38e] border border-[#c9b37e]/40",
    };
  }
  if (mod.bloodforged) {
    return {
      label: "Bloodforged",
      className:
        "bg-gradient-to-r from-red-900/50 to-amber-700/35 text-[#fca5a5] border border-red-500/50 shadow-[0_0_8px_rgba(220,38,38,0.22)]",
    };
  }
  if (mod.desecrated) {
    return {
      label: "Desecrated",
      className:
        "bg-[#52d681]/15 text-[#66e595] border border-[#52d681]/40",
    };
  }
  if (mod.essence) {
    return {
      label: "Essence",
      className:
        "bg-[#a88bff]/15 text-[#c0aaff] border border-[#a88bff]/40",
    };
  }
  return null;
}

export function ItemTooltip({
  item,
  showAdvanced = false,
  onToggleAdvanced,
  onSocketClick,
  compact = false,
  tierMode = "coe",
}: ItemTooltipProps) {
  const style = RARITY_STYLES[item.rarity];
  const baseStatLines = computeAugmentedBaseStats(item);
  const summary = computeItemSummary(item);
  const isTwoLineHeader = item.rarity === "Rare" || item.rarity === "Unique";
  const poe2dbUrl = `https://poe2db.tw/us/${encodeURIComponent(item.base.poe2dbSlug)}`;
  const isWeapon = item.base.category === "weapon";

  const renderModRow = (
    mod: RolledModifier,
    slotIndex: number,
    slotPrefix: "P" | "S"
  ) => {
    const text = formatModifierText(mod.template, mod.rolledValues);
    const colorClass = getModColorClass(mod);
    const originBadge = getModOriginBadge(mod);
    const rangesText = formatRanges(mod.ranges);
    const tierLabel = formatTierLabel(mod, tierMode);

    return (
      <div
        key={`${mod.modId}-${slotPrefix}-${slotIndex}`}
        className={`${compact ? "py-0.5" : "py-1"} transition-colors`}
      >
        {showAdvanced && (
          <div className="mb-0.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] leading-tight">
            <span
              className={`rounded px-1.5 py-0.5 font-mono font-semibold ${
                slotPrefix === "P"
                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/35"
                  : "bg-sky-500/15 text-sky-300 border border-sky-500/35"
              }`}
            >
              {slotPrefix}
              {slotIndex + 1} {tierLabel}
            </span>
            {mod.tierName && (
              <span className="text-zinc-400 italic">
                &ldquo;{mod.tierName}&rdquo;
              </span>
            )}
            <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-zinc-400 border border-zinc-700/70">
              ilvl {mod.ilvl}
            </span>
            {rangesText && (
              <span className="font-mono text-zinc-400">{rangesText}</span>
            )}
            {originBadge && (
              <span
                className={`rounded px-1.5 py-0.5 font-medium ${originBadge.className}`}
              >
                {originBadge.label}
              </span>
            )}
          </div>
        )}

        <div
          className={`flex flex-wrap items-center justify-center gap-1.5 text-center leading-snug ${
            compact ? "text-xs" : "text-[13px]"
          } ${colorClass}`}
        >
          {mod.fractured && (
            <Lock
              className="h-3 w-3 shrink-0 text-[#c9b37e]"
              aria-label="Fractured"
            />
          )}
          {mod.bloodforged && (
            <Droplet
              className="h-3 w-3 shrink-0 text-[#ef4444]"
              aria-label="Bloodforged"
            />
          )}
          {mod.desecrated && (
            <Flame
              className="h-3 w-3 shrink-0 text-[#52d681]"
              aria-label="Desecrated"
            />
          )}
          {mod.essence && (
            <Sparkles
              className="h-3 w-3 shrink-0 text-[#a88bff]"
              aria-label="Essence"
            />
          )}
          <span>{text}</span>
          {mod.bloodforged && !showAdvanced && (
            <span className="rounded border border-red-500/45 bg-gradient-to-r from-red-900/45 to-amber-700/35 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#fca5a5]">
              Bloodforged
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`poe-tooltip-frame relative w-full overflow-hidden rounded-lg border ${style.frameBorder} select-text`}
    >
      {/* Rarity Header Bar */}
      <div
        className={`relative border-b ${style.headerBorder} ${style.headerBg} ${
          compact ? "px-3 py-2" : "px-4 py-3"
        } text-center`}
      >
        {/* Subtle corner filigree diamonds */}
        <span
          className="pointer-events-none absolute top-1.5 left-2 h-1.5 w-1.5 rotate-45 opacity-70"
          style={{ backgroundColor: style.accentColor }}
        />
        <span
          className="pointer-events-none absolute top-1.5 right-2 h-1.5 w-1.5 rotate-45 opacity-70"
          style={{ backgroundColor: style.accentColor }}
        />

        <div
          className={`flex items-center justify-center gap-2.5 ${
            onToggleAdvanced ? "px-9" : "px-2"
          }`}
        >
          <PoeIcon
            src={item.base.iconUrl}
            alt={item.base.name}
            size={compact ? 26 : 34}
            accent={style.accentColor}
            className="rounded border border-white/10 bg-black/40 p-0.5 shadow-sm"
          />

          <div className="min-w-0 text-center">
            {isTwoLineHeader ? (
              <>
                <h3
                  className={`font-display font-semibold tracking-wide truncate ${
                    compact ? "text-sm" : "text-base"
                  } ${style.titleColor}`}
                >
                  {item.customName || item.base.name}
                </h3>
                <p
                  className={`font-display tracking-wide opacity-90 truncate ${
                    compact ? "text-xs" : "text-sm"
                  } ${style.titleColor}`}
                >
                  {item.base.name}
                </p>
              </>
            ) : (
              <h3
                className={`font-display font-semibold tracking-wide truncate ${
                  compact ? "text-sm" : "text-base"
                } ${style.titleColor}`}
              >
                {item.rarity === "Magic" && item.customName
                  ? item.customName
                  : item.base.name}
              </h3>
            )}
          </div>
        </div>

        {/* Advanced Toggle Pill (if provided) */}
        {onToggleAdvanced && (
          <button
            type="button"
            onClick={onToggleAdvanced}
            title="Toggle Advanced Modifier Descriptions (or hold Alt)"
            className={`absolute top-2 right-2.5 flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition ${
              showAdvanced
                ? "border-[#e8c786]/70 bg-[#c89b54]/25 text-[#f5df8c]"
                : "border-zinc-600/60 bg-zinc-900/75 text-zinc-400 hover:border-[#c89b54]/50 hover:text-zinc-200"
            }`}
          >
            <Info className="h-3 w-3" />
            <span>Alt</span>
          </button>
        )}
      </div>

      {/* Body */}
      <div
        className={`${
          compact ? "px-3 py-2.5 space-y-2" : "px-4 py-3 space-y-2.5"
        }`}
      >
        {/* Base Class & Dynamic Augmented Stats */}
        <div className="space-y-0.5 text-center text-xs">
          <div className="text-[11px] uppercase tracking-wider text-zinc-400">
            {item.base.subClass}
          </div>

          {item.quality > 0 && (
            <div className="text-zinc-400">
              Quality:{" "}
              <span className="font-mono font-medium text-[#8888ff]">
                +{item.quality}% (augmented)
              </span>
            </div>
          )}

          {item.catalyst && item.catalyst.quality > 0 && (
            <div className="text-zinc-400">
              {formatCatalystTagLabel(item.catalyst.tag)} Modifiers Quality:{" "}
              <span className="font-mono font-medium text-[#8888ff]">
                +{item.catalyst.quality}% (augmented)
              </span>
            </div>
          )}

          {baseStatLines.map((stat) => (
            <div
              key={`${stat.label}-${stat.elementalKind ?? "base"}`}
              className="text-zinc-400"
            >
              {stat.label}:{" "}
              <span className={getBaseStatValueClass(stat)}>{stat.value}</span>
              {stat.augmented && !stat.elementalKind && (
                <span className="ml-1 text-[10px] text-[#8888ff]/75">
                  (augmented)
                </span>
              )}
            </div>
          ))}

          <div className="pt-0.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
            <span>
              Item Level:{" "}
              <span className="font-mono font-semibold text-zinc-200">
                {item.ilvl}
              </span>
            </span>
            <span>
              Requires Level{" "}
              <span className="font-mono text-zinc-200">
                {item.base.reqLevel}
              </span>
            </span>
          </div>
        </div>

        {/* Rune Sockets */}
        {item.base.maxSockets > 0 && (
          <>
            <div className="poe-divider" />
            <div className="flex flex-col items-center gap-1.5">
              {item.sockets > 0 ? (
                <>
                  <div className="flex items-center justify-center gap-2.5">
                    {Array.from({ length: item.sockets }).map((_, idx) => {
                      const rune = item.socketedRunes[idx] ?? null;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSocketClick?.(idx)}
                          title={
                            rune
                              ? `${rune.name}: ${
                                  isWeapon
                                    ? rune.weaponEffect
                                    : rune.armourEffect
                                } (Click to change)`
                              : `Empty Rune Socket #${idx + 1} (Click to socket)`
                          }
                          className={`group relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all ${
                            rune
                              ? "shadow-[0_0_12px_rgba(200,155,84,0.3)] hover:scale-105"
                              : "border-zinc-600/80 bg-zinc-950/90 hover:border-[#c89b54]/80"
                          } ${onSocketClick ? "cursor-pointer" : "cursor-default"}`}
                          style={
                            rune
                              ? {
                                  borderColor: rune.accent,
                                  background: `radial-gradient(circle at 35% 35%, ${rune.accent}44, #0a0a10 75%)`,
                                }
                              : undefined
                          }
                        >
                          {rune ? (
                            <PoeIcon
                              src={rune.iconUrl}
                              alt={rune.name}
                              size={20}
                              fallbackLabel={
                                rune.kind === "Soul Core" ? "SC" : "R"
                              }
                              accent={rune.accent}
                            />
                          ) : (
                            <CircleDot className="h-3.5 w-3.5 text-zinc-600 group-hover:text-[#c89b54]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {/* Socketed Rune Effects */}
                  {item.socketedRunes.some((r) => r !== null) && (
                    <div className="space-y-0.5 text-center">
                      {item.socketedRunes.map((rune, idx) => {
                        if (!rune) return null;
                        return (
                          <div
                            key={`${rune.id}-${idx}`}
                            className="text-[11px] leading-snug"
                            style={{ color: rune.accent }}
                          >
                            {isWeapon ? rune.weaponEffect : rune.armourEffect}{" "}
                            <span className="text-zinc-500">({rune.name})</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[11px] text-zinc-500">
                  Rune Sockets: 0 / {item.base.maxSockets}
                </div>
              )}
            </div>
          </>
        )}

        {/* Vaal Enchant & Delirium Anoint */}
        {(item.enchant || item.anoint) && (
          <>
            <div className="poe-divider" />
            <div className="space-y-1 text-center">
              {item.enchant && (
                <div
                  className={`font-medium text-[#b4b4ff] ${
                    compact ? "text-xs" : "text-[13px]"
                  }`}
                >
                  {item.enchant}
                </div>
              )}
              {item.anoint && (
                <div
                  title={item.anoint.effects.join(" | ")}
                  className="group space-y-0.5"
                >
                  <div
                    className={`font-medium text-[#b4b4ff] ${
                      compact ? "text-xs" : "text-[13px]"
                    }`}
                  >
                    Allocates {item.anoint.name}
                  </div>
                  {item.anoint.effects.length > 0 && (
                    <div className="space-y-0.5 text-[10px] leading-snug text-[#b4b4ff]/70">
                      {item.anoint.effects.map((eff, idx) => (
                        <div key={idx}>{eff}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Implicit */}
        {item.implicitRolled && (
          <>
            <div className="poe-divider" />
            <div className="text-center">
              {showAdvanced && item.implicitRolled.ranges.length > 0 && (
                <div className="mb-0.5 text-[10px] font-mono text-zinc-400">
                  Implicit {formatRanges(item.implicitRolled.ranges)}
                </div>
              )}
              <div
                className={`text-[#8888ff] ${
                  compact ? "text-xs" : "text-[13px]"
                }`}
              >
                {formatModifierText(
                  item.implicitRolled.template,
                  item.implicitRolled.rolledValues
                )}
              </div>
            </div>
          </>
        )}

        {/* Explicit Prefixes & Suffixes */}
        <div className="poe-divider" />
        <div className="space-y-0.5">
          {item.prefixes.length === 0 &&
          item.suffixes.length === 0 &&
          !item.unrevealedDesecrated &&
          (!item.forgemarks || item.forgemarks.length === 0) ? (
            <div className="py-2 text-center text-xs italic text-zinc-500">
              No explicit modifiers — apply a currency orb to begin crafting.
            </div>
          ) : (
            <>
              {item.prefixes.map((mod, idx) => renderModRow(mod, idx, "P"))}
              {item.suffixes.map((mod, idx) => renderModRow(mod, idx, "S"))}

              {/* Pending Forgemarks */}
              {item.forgemarks && item.forgemarks.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {item.forgemarks.map((fm) => (
                    <div
                      key={fm.id}
                      className="flex items-center justify-center gap-1.5 rounded border border-dashed border-amber-400/65 bg-amber-500/10 px-2.5 py-1.5 text-center text-[11px] font-medium text-amber-200"
                    >
                      <Hammer className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        Unfinished {fm.label || "Forgemark"} (ilvl{" "}
                        {fm.minModIlvl}+) — Reforge at Bench
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {item.unrevealedDesecrated && (
                <div className="mt-1.5 rounded border border-[#52d681]/45 bg-[#52d681]/10 px-2.5 py-1.5 text-center text-xs font-medium text-[#66e595] animate-pulse">
                  Unrevealed Desecrated{" "}
                  {item.unrevealedDesecrated.slot === "prefix"
                    ? "Prefix"
                    : "Suffix"}{" "}
                  ({item.unrevealedDesecrated.boneName})
                </div>
              )}
            </>
          )}
        </div>

        {/* Corrupted / Sanctified Status */}
        {(item.corrupted || item.sanctified) && (
          <>
            <div className="poe-divider" />
            <div className="flex items-center justify-center gap-3">
              {item.corrupted && (
                <span className="font-display text-xs font-bold uppercase tracking-widest text-[#e03131] drop-shadow-[0_0_8px_rgba(224,49,49,0.5)]">
                  Corrupted
                </span>
              )}
              {item.sanctified && (
                <span className="font-display text-xs font-bold uppercase tracking-widest text-[#e8c786]">
                  Sanctified
                </span>
              )}
            </div>
          </>
        )}

        {/* Computed Item Summary Strip */}
        {summary.length > 0 && (
          <>
            <div className="poe-divider" />
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              {summary.map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-center gap-1 rounded border border-[#c89b54]/25 bg-zinc-900/90 px-2 py-0.5 text-[11px]"
                >
                  <span className="text-zinc-400">{stat.label}</span>
                  <span className="font-mono font-semibold text-[#e8c786]">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Footer: Affix Slots + PoE2DB Link */}
        <div className="flex items-center justify-between border-t border-zinc-800/80 pt-2 text-[11px] text-zinc-400">
          <div className="flex items-center gap-2 font-mono">
            <span>
              P{" "}
              <span
                className={
                  item.prefixes.length >= 3
                    ? "text-amber-300 font-semibold"
                    : "text-zinc-200"
                }
              >
                {item.prefixes.length}
              </span>
              /3
            </span>
            <span className="text-zinc-600">·</span>
            <span>
              S{" "}
              <span
                className={
                  item.suffixes.length >= 3
                    ? "text-sky-300 font-semibold"
                    : "text-zinc-200"
                }
              >
                {item.suffixes.length}
              </span>
              /3
            </span>
          </div>

          <a
            href={poe2dbUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#c89b54] transition hover:text-[#e8c786]"
          >
            <span>View on PoE2DB</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

export default ItemTooltip;
