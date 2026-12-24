"use client";

import React, { useMemo, useState } from "react";
import {
  Anvil,
  ArrowRight,
  BookOpen,
  Coins,
  Droplets,
  Flame,
  Gem,
  Lightbulb,
  Search,
  Skull,
  Sparkles,
  Wand2,
} from "lucide-react";
import { BASE_ITEMS } from "@/lib/poe2/bases";
import { CRAFTING_GUIDES } from "@/lib/poe2/guides";
import type { CraftingGuide, ItemSubClass } from "@/lib/poe2/types";

interface ExtendedCraftingGuide extends CraftingGuide {
  targetSubClass?: ItemSubClass;
  targetBaseLabel?: string;
}

export interface CraftingGuidesProps {
  onLoadBaseInSimulator: (
    baseId: string,
    ilvl: number,
    subClass?: ItemSubClass
  ) => void;
}

const V2_EXTRA_GUIDES: ExtendedCraftingGuide[] = [
  {
    id: "endgame_forgemark_bloodmark_reforge",
    title: "Forgemarks & Bloodmarks Reforging Mastery",
    subtitle:
      "Stack Perfect Forgemarks + 1 Bloodmark before hitting the Reforging Bench to lock Fractured & Bloodforged endgame cores",
    difficulty: "Endgame",
    estimatedBudget: "320–750 Exalts",
    targetBaseId: "dualstring_bow",
    targetSubClass: "Bow",
    targetBaseLabel: "Dualstring Bow / Expert Vaal Cuirass",
    targetIlvl: 82,
    tags: ["Forgemarks", "Bloodmark", "Reforging Bench", "Endgame", "Bow", "Body Armour"],
    summary:
      "In PoE 2 1.0, Forgemarks let you pre-stamp high-ilvl modifier anchors onto an unfractured Dualstring Bow or Expert Vaal Cuirass before triggering the Reforging Bench. Combining Perfect Forgemarks (ilvl 50+ floor) with a single Bloodmark creates a permanent Fractured + Bloodforged foundation you can finish with Omens and Abyssal Desecration.",
    steps: [
      {
        title: "Prepare an Unfractured ilvl 82+ Base",
        currency: "Quality (+20%) & Artificer's Orb",
        explanation:
          "Start with an uncorrupted, unfractured Dualstring Bow (or Expert Vaal Cuirass) at ilvl 82+. Forgemarks and Bloodmarks are blocked on items that already have a Fractured modifier, so always stamp your marks first.",
        tip: "Set a Checkpoint in the Simulator before stamping your Bloodmark so you can compare multiple Reforging Bench outcomes.",
      },
      {
        title: "Stack Perfect Forgemarks for High-Tier Floors",
        currency: "Perfect Forgemark (×2)",
        explanation:
          "Apply Perfect Forgemarks (min mod ilvl 50+) to queue high-tier anchors onto the item. Each Forgemark sits as an unfinished mark on the tooltip until you trigger the Reforging Bench.",
        tip: "Budget crafters can substitute Greater Forgemarks (ilvl 35+) on mid-tier bases, but endgame weapons strongly favor Perfect Forgemarks.",
      },
      {
        title: "Stamp a Single Bloodmark (Max 1 Per Item)",
        currency: "Bloodmark",
        explanation:
          "Apply 1 Bloodmark on top of your pending Forgemarks. You can only carry one Bloodmark per item, and it guarantees a potent crimson Bloodforged modifier when reforged.",
      },
      {
        title: "Trigger the Reforging Bench to Lock Anchors",
        currency: "Reforging Bench",
        explanation:
          "Use the Reforging Bench to consume all pending Forgemarks and your Bloodmark in one strike, transforming them into locked Fractured and Bloodforged modifiers on the Rare base.",
        tip: "If the reforged prefixes/suffixes miss your target synergy, restore your pre-bench Checkpoint or start a fresh base.",
      },
      {
        title: "Finish Open Slots with Omens & Abyssal Desecration",
        currency: "Perfect Exalted Orb & Preserved Jawbone / Rib",
        omen: "Omen of Homogenising Exaltation + Omen of Whittling",
        explanation:
          "Because your Forgemark anchors are locked, you can safely sculpt the remaining affixes with Sinistral/Dextral Exaltation, Omen of Whittling + Perfect Chaos, and a final Well of Souls Desecrated unveil.",
      },
    ],
  },
  {
    id: "intermediate_t15_waystone_juicing",
    title: "Endgame T15 Waystone & Tablet Juicing",
    subtitle:
      "Roll high Pack Size, Item Rarity, and safe Prefix/Suffix ratios on Tier 15 Waystones & Precursor Tablets",
    difficulty: "Intermediate",
    estimatedBudget: "12–40 Exalts",
    targetBaseId: "waystone_tier_15",
    targetSubClass: "Waystone",
    targetBaseLabel: "Waystone (Tier 15)",
    targetIlvl: 82,
    tags: ["Waystone", "Tablet", "Atlas", "Pack Size", "Rarity", "Omens"],
    summary:
      "Juicing Tier 15 Waystones is the fastest way to scale Atlas currency, Breach splinters, and Delirium Liquid Emotions. Use Alchemy/Regal upgrades paired with Omens of Chaotic Rarity and Chaotic Quantity to push pack size and rarity while avoiding build-bricking suffix combinations.",
    steps: [
      {
        title: "Upgrade Your T15 Waystone to 4+ Modifiers",
        currency: "Orb of Alchemy (or Transmute → Augment → Regal)",
        explanation:
          "Start with a Normal Waystone (Tier 15) and upgrade it to Rare. Check the rolled suffixes immediately for lethal build-breakers (such as Temporal Chains, Ele Weakness, or Monster Crit + Penetration stacks).",
        tip: "Prefixes grant monster density and loot upside; Suffixes add monster lethality and Waystone Drop Chance.",
      },
      {
        title: "Bias Rarity or Quantity Safely with Chaotic Omens",
        currency: "Chaos Orb / Greater Chaos Orb",
        omen: "Omen of Chaotic Rarity / Omen of Chaotic Quantity",
        explanation:
          "When rerolling a bad Waystone modifier, pair your Chaos Orb with an Omen of Chaotic Rarity or Chaotic Quantity (or Sinistral/Dextral Erasure in the workbench) to steer rolls toward high Item Rarity and Pack Size.",
      },
      {
        title: "Exalt to 6 Modifiers for Peak Pack Size",
        currency: "Exalted Orb (×2)",
        omen: "Omen of Greater Exaltation",
        explanation:
          "Fill the remaining open slots on strong 4-mod T15 Waystones to maximize Waystone Drop Chance and Pack Size multipliers before slotting them alongside juiced Precursor Tablets.",
      },
      {
        title: "Pair with Rolled Precursor Tablets",
        currency: "Orb of Transmutation & Orb of Augmentation",
        explanation:
          "Switch to the Tablet subclass in the Simulator to practice rolling +Monster Pack Size, +Item Quantity, and +Breach/Delirium density on your Atlas Tower Precursor Tablets before running the Waystone.",
      },
      {
        title: "Optional Vaal Slam for Tier 16 Upgrade",
        currency: "Vaal Orb",
        omen: "Omen of Corruption",
        explanation:
          "Once you have a healthy T15 Waystone pool, Vaal Orb your highest-rarity 6-mod Waystones to gamble for a corrupted Tier 16 upgrade (8-mod or +1 Tier). Keep a backup stash in case it bricks into an unrunnable suffix.",
      },
    ],
  },
];

const ALL_GUIDES: ExtendedCraftingGuide[] = [
  ...CRAFTING_GUIDES,
  ...V2_EXTRA_GUIDES,
];

const DIFFICULTY_STYLES: Record<CraftingGuide["difficulty"], string> = {
  Beginner: "bg-emerald-950/70 text-emerald-300 border-emerald-500/40",
  Intermediate: "bg-amber-950/70 text-amber-300 border-amber-500/40",
  Endgame: "bg-rose-950/70 text-rose-300 border-rose-500/40",
};

export function CraftingGuides({ onLoadBaseInSimulator }: CraftingGuidesProps) {
  const [section, setSection] = useState<"recipes" | "cheatsheet">("recipes");
  const [difficulty, setDifficulty] = useState<
    "All" | CraftingGuide["difficulty"]
  >("All");
  const [search, setSearch] = useState<string>("");
  const [selectedGuideId, setSelectedGuideId] = useState<string>(
    ALL_GUIDES[0]?.id ?? ""
  );

  const baseMap = useMemo(() => {
    const map = new Map(BASE_ITEMS.map((b) => [b.id, b]));
    return map;
  }, []);

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_GUIDES.filter((g) => {
      if (difficulty !== "All" && g.difficulty !== difficulty) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)) ||
        g.steps.some(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.currency.toLowerCase().includes(q) ||
            (s.omen?.toLowerCase().includes(q) ?? false)
        )
      );
    });
  }, [difficulty, search]);

  const activeGuide: ExtendedCraftingGuide | undefined = useMemo(() => {
    return (
      filteredGuides.find((g) => g.id === selectedGuideId) ??
      filteredGuides[0] ??
      ALL_GUIDES[0]
    );
  }, [filteredGuides, selectedGuideId]);

  const activeBase = activeGuide
    ? baseMap.get(activeGuide.targetBaseId)
    : undefined;

  const handleLoadGuideBase = (guide: ExtendedCraftingGuide) => {
    const subClass =
      guide.targetSubClass ?? baseMap.get(guide.targetBaseId)?.subClass;
    onLoadBaseInSimulator(guide.targetBaseId, guide.targetIlvl, subClass);
  };

  return (
    <div className="space-y-5">
      {/* Top Sub-Navigation & Header */}
      <div className="poe-card rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#c89b54]" />
            <h2 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-[#f0d8a8]">
              PoE 2 1.0 Crafting Guides &amp; Recipes
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#9e9689] mt-0.5">
            Step-by-step deterministic workflows using Tiered Orbs, Perfect
            Essences, Omens, Forgemarks, Catalysts, and Abyssal Desecration.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] p-1 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSection("recipes")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              section === "recipes"
                ? "bg-[#c89b54]/20 text-[#f3d9a4] border border-[#c89b54]/50"
                : "text-[#9e9689] hover:text-[#e6dfd3] border border-transparent"
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            Crafting Recipes ({ALL_GUIDES.length})
          </button>
          <button
            type="button"
            onClick={() => setSection("cheatsheet")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              section === "cheatsheet"
                ? "bg-[#c89b54]/20 text-[#f3d9a4] border border-[#c89b54]/50"
                : "text-[#9e9689] hover:text-[#e6dfd3] border border-transparent"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            1.0 Mechanics Cheat Sheet
          </button>
        </div>
      </div>

      {section === "cheatsheet" ? (
        <CraftingCheatSheet />
      ) : (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["All", "Beginner", "Intermediate", "Endgame"] as const).map(
                (diff) => {
                  const active = difficulty === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficulty(diff)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-[#c89b54]/20 text-[#f3d9a4] border-[#c89b54]/60"
                          : "bg-[#12121b] text-[#9e9689] border-white/10 hover:text-[#e6dfd3]"
                      }`}
                    >
                      {diff}
                    </button>
                  );
                }
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#7c756a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipes, Omens, Forgemarks..."
                className="w-full rounded-lg border border-[#c89b54]/25 bg-[#0d0d14] pl-9 pr-3 py-1.5 text-sm text-[#e6dfd3] placeholder:text-[#666057] focus:border-[#c89b54] focus:outline-none"
              />
            </div>
          </div>

          {/* Master-Detail Split Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Guide Cards List */}
            <div className="lg:col-span-5 space-y-3">
              {filteredGuides.length === 0 ? (
                <div className="poe-card rounded-xl p-6 text-center text-sm text-[#8e8679]">
                  No guides match your filter.
                </div>
              ) : (
                filteredGuides.map((guide) => {
                  const selected = activeGuide?.id === guide.id;
                  const targetBase = baseMap.get(guide.targetBaseId);
                  return (
                    <button
                      key={guide.id}
                      type="button"
                      onClick={() => setSelectedGuideId(guide.id)}
                      className={`w-full text-left rounded-xl p-4 border transition-all cursor-pointer ${
                        selected
                          ? "bg-gradient-to-br from-[#1d1a14] via-[#151521] to-[#111119] border-[#c89b54]/70 shadow-lg shadow-[#c89b54]/10"
                          : "poe-card hover:border-[#c89b54]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            DIFFICULTY_STYLES[guide.difficulty]
                          }`}
                        >
                          {guide.difficulty}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#d9c39a]">
                          <Coins className="w-3 h-3 text-[#c89b54]" />
                          {guide.estimatedBudget}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold text-[#f3dfb8] leading-snug">
                        {guide.title}
                      </h3>
                      <p className="text-xs text-[#a79f91] mt-1 line-clamp-2">
                        {guide.subtitle}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/5">
                        <span className="text-[11px] text-[#c89b54] font-medium">
                          {guide.targetBaseLabel ??
                            targetBase?.name ??
                            guide.targetBaseId}{" "}
                          <span className="font-mono text-[#8e8679]">
                            (ilvl {guide.targetIlvl})
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#8e8679]">
                          {guide.steps.length} steps
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Detailed Step-by-Step Walkthrough Viewer */}
            {activeGuide && (
              <div className="lg:col-span-7 poe-card rounded-xl overflow-hidden">
                <div className="p-5 sm:p-6 bg-gradient-to-b from-[#1a1814]/80 to-transparent border-b border-[#c89b54]/20 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                          DIFFICULTY_STYLES[activeGuide.difficulty]
                        }`}
                      >
                        {activeGuide.difficulty}
                      </span>
                      <span className="rounded-md bg-[#171722] border border-white/10 px-2.5 py-0.5 font-mono text-[11px] text-[#d9c39a]">
                        Budget: {activeGuide.estimatedBudget}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLoadGuideBase(activeGuide)}
                      className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#b8863b] via-[#c89b54] to-[#a97830] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0b0b10] shadow-lg shadow-[#c89b54]/20 hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Load Target Base in Simulator
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-[#f6e3bc]">
                      {activeGuide.title}
                    </h3>
                    <p className="text-sm text-[#c89b54] mt-0.5">
                      {activeGuide.subtitle}
                    </p>
                    <p className="text-sm text-[#cfc7b9] mt-2.5 leading-relaxed">
                      {activeGuide.summary}
                    </p>
                  </div>

                  {/* Target Base Strip */}
                  <div className="rounded-lg border border-[#c89b54]/25 bg-[#0d0d14]/90 p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[10px] uppercase tracking-widest text-[#8e8679]">
                        Target Crafting Base
                      </div>
                      <div className="text-sm font-semibold text-[#f0d8a8]">
                        {activeGuide.targetBaseLabel ??
                          activeBase?.name ??
                          activeGuide.targetBaseId}{" "}
                        <span className="text-xs font-normal text-[#9e9689]">
                          (
                          {activeGuide.targetSubClass ??
                            activeBase?.subClass ??
                            "Base"}
                          )
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#171722] border border-white/10 px-2 py-1 font-mono text-xs text-[#e8c786]">
                        ilvl {activeGuide.targetIlvl}+
                      </span>
                      {activeGuide.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-white/5 border border-white/10 px-2 py-0.5 text-[11px] text-[#b4ab9d]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Steps Timeline */}
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="text-xs uppercase tracking-widest text-[#8e8679] font-semibold">
                    Step-by-Step Walkthrough
                  </div>

                  <ol className="space-y-4">
                    {activeGuide.steps.map((step, idx) => (
                      <li
                        key={idx}
                        className="relative rounded-xl border border-white/10 bg-[#0d0d15]/90 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c89b54]/20 border border-[#c89b54]/50 font-mono text-xs font-bold text-[#f0d8a8]">
                              {idx + 1}
                            </span>
                            <h4 className="text-sm sm:text-base font-semibold text-[#f0e6d5]">
                              {step.title}
                            </h4>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-amber-950/60 border border-[#c89b54]/40 px-2 py-0.5 text-[11px] font-medium text-[#f0d8a8]">
                              {step.currency}
                            </span>
                            {step.omen && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-purple-950/70 border border-purple-400/40 px-2 py-0.5 text-[11px] font-medium text-purple-200">
                                <Sparkles className="w-3 h-3 text-purple-300" />
                                {step.omen}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-[#c7bfb2] leading-relaxed pl-8.5">
                          {step.explanation}
                        </p>

                        {step.tip && (
                          <div className="ml-8.5 rounded-lg border border-[#c89b54]/25 bg-[#c89b54]/[0.06] px-3 py-2 flex items-start gap-2 text-xs text-[#e3cfa6]">
                            <Lightbulb className="w-3.5 h-3.5 text-[#e8c786] shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-[#f3d9a4]">
                                Pro Tip:
                              </strong>{" "}
                              {step.tip}
                            </span>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleLoadGuideBase(activeGuide)}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#c89b54]/50 bg-[#c89b54]/15 px-4 py-2 text-xs sm:text-sm font-semibold text-[#f3d9a4] hover:bg-[#c89b54]/25 transition-colors cursor-pointer"
                    >
                      Practice this Craft in Simulator
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CraftingCheatSheet() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Tiered Orbs Comparison */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#f0d8a8]">
          <Coins className="w-4 h-4 text-[#c89b54]" />
          <h3 className="font-display text-base font-semibold">
            Tiered Orbs: Normal vs Greater vs Perfect
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          In PoE 2 1.0, Greater and Perfect orbs enforce a minimum modifier
          level floor, cutting low-tier junk out of the weight pool.
        </p>
        <div className="rounded-lg border border-white/10 bg-[#0b0b12] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-[#8e8679]">
                <th className="py-2 px-3">Orb Tier</th>
                <th className="py-2 px-3">Min Mod iLvl</th>
                <th className="py-2 px-3">Best Use Case</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-[#d7cfc2]">
              <tr>
                <td className="py-2 px-3 font-semibold text-[#c8c8c8]">
                  Normal Orbs
                </td>
                <td className="py-2 px-3 font-mono text-[#9e9689]">ilvl 1+</td>
                <td className="py-2 px-3">
                  Cheap early progression, filling throwaway bases.
                </td>
              </tr>
              <tr className="bg-[#8888ff]/[0.04]">
                <td className="py-2 px-3 font-semibold text-[#9bb4ff]">
                  Greater Orbs
                </td>
                <td className="py-2 px-3 font-mono text-[#9bb4ff]">
                  ilvl 35–55+
                </td>
                <td className="py-2 px-3">
                  Mid-budget Regal/Exalt/Chaos slams eliminating bottom tiers.
                </td>
              </tr>
              <tr className="bg-[#c89b54]/[0.06]">
                <td className="py-2 px-3 font-semibold text-[#f0d8a8]">
                  Perfect Orbs
                </td>
                <td className="py-2 px-3 font-mono text-[#f0d8a8]">
                  ilvl 50–70+
                </td>
                <td className="py-2 px-3">
                  Endgame meta-crafts paired with Homogenising or Whittling
                  Omens.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Essences vs Perfect Essences */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#c4b5fd]">
          <Flame className="w-4 h-4 text-[#a88bff]" />
          <h3 className="font-display text-base font-semibold">
            Essences vs Perfect Essences
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          Essences work differently in PoE 2 than in PoE 1 — they upgrade or
          surgically swap mods instead of full-rerolling Rares.
        </p>
        <div className="space-y-2.5 text-xs">
          <div className="rounded-lg border border-indigo-400/20 bg-indigo-950/20 p-3 space-y-1">
            <div className="font-semibold text-indigo-200">
              Normal &amp; Greater Essences
            </div>
            <p className="text-[#c5bdb0]">
              Upgrade a <span className="text-[#8888ff] font-medium">Magic</span>{" "}
              item to <span className="text-[#ffff77] font-medium">Rare</span>{" "}
              while guaranteeing a modifier matching the Essence&apos;s tag
              (e.g., Physical, Speed, Life). Ideal after hitting 1–2 great Magic
              mods.
            </p>
          </div>
          <div className="rounded-lg border border-purple-400/30 bg-purple-950/25 p-3 space-y-1">
            <div className="font-semibold text-purple-200">
              Perfect Essences (Endgame)
            </div>
            <p className="text-[#c5bdb0]">
              Apply directly to a{" "}
              <span className="text-[#ffff77] font-medium">Rare</span> item:
              removes 1 random non-fractured modifier and adds a guaranteed
              high-tier signature mod. Pair with{" "}
              <span className="text-purple-300 font-medium">
                Omen of Sinistral / Dextral Crystallisation
              </span>{" "}
              to control whether a Prefix or Suffix is removed!
            </p>
          </div>
        </div>
      </div>

      {/* 3. Forgemarks & Bloodmarks */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#f5c878]">
          <Anvil className="w-4 h-4 text-[#e09f3e]" />
          <h3 className="font-display text-base font-semibold">
            Forgemarks &amp; Bloodmarks (Reforging Bench)
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          Stamp pending Forgemarks onto unfractured gear, then commit them at
          the Reforging Bench to forge locked Fractured &amp; Bloodforged
          anchors.
        </p>
        <ul className="space-y-2 text-xs text-[#cfc7b9]">
          <li className="rounded-lg border border-[#c89b54]/25 bg-[#c89b54]/[0.06] px-3 py-2">
            <strong className="text-[#f0d8a8]">Forgemark Tiers:</strong> Normal
            (<span className="font-mono">ilvl 1+</span>), Greater (
            <span className="font-mono">ilvl 35+</span>), and Perfect (
            <span className="font-mono">ilvl 50+</span>) enforce minimum tier
            floors when reforged into Fractured modifiers.
          </li>
          <li className="rounded-lg border border-rose-500/30 bg-rose-950/25 px-3 py-2">
            <strong className="text-rose-300">Bloodmark (Max 1):</strong> Only{" "}
            <em>one</em> Bloodmark may be stamped per item. At the Reforging
            Bench it produces a high-tier{" "}
            <span className="text-rose-200 font-medium">Bloodforged</span>{" "}
            anchor alongside your Forgemarks.
          </li>
          <li className="rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-2">
            <strong className="text-[#e8c786]">Fracture Rule:</strong> Cannot be
            applied to items that already have a Fractured modifier — always
            stamp and Reforge before any Fracturing Orb steps.
          </li>
        </ul>
      </div>

      {/* 4. Breach Catalysts + Catalysing Exaltation */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#e8a8ff]">
          <Gem className="w-4 h-4 text-[#c77dff]" />
          <h3 className="font-display text-base font-semibold">
            Breach Catalysts + Catalysing Exaltation
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          13 Breach Catalysts add tag-specific quality to Rings, Amulets, and
          Jewels — boosting matching rolls or fueling targeted Exalt slams.
        </p>
        <div className="space-y-2 text-xs text-[#cfc7b9]">
          <div className="rounded-lg border border-purple-400/25 bg-purple-950/20 px-3 py-2">
            <strong className="text-purple-200">Quality Caps:</strong> Each
            Catalyst adds <span className="font-mono">+5%</span> quality up to{" "}
            <span className="font-mono">20%</span> on Rings, Amulets &amp;
            Jewels — and up to <span className="font-mono text-[#f0d8a8]">50%</span>{" "}
            on <strong className="text-[#f0d8a8]">Breach Rings</strong>.
            Switching Catalyst type resets quality to 5%.
          </div>
          <div className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-950/25 px-3 py-2">
            <strong className="text-fuchsia-200">
              Omen of Catalysing Exaltation:
            </strong>{" "}
            Consumes your active Catalyst quality on your next Exalted Orb to
            multiply matching tag modifier weight by{" "}
            <span className="font-mono text-fuchsia-100">
              1 + quality × 0.25
            </span>
            × (up to <span className="font-mono font-semibold">6×</span> at 20%,
            or <span className="font-mono font-semibold">13.5×</span> on a 50%
            Breach Ring!).
          </div>
        </div>
      </div>

      {/* 5. Delirium Liquid Emotions (Amulet Anointing) */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#b4b4ff]">
          <Droplets className="w-4 h-4 text-[#9aa8ff]" />
          <h3 className="font-display text-base font-semibold">
            Delirium Liquid Emotions (Amulet Anointing)
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          Combine 3 Distilled Liquid Emotions (from Ire up to Isolation) to
          permanently allocate a Passive Skill Tree Notable onto any
          non-corrupted Amulet.
        </p>
        <div className="space-y-2 text-xs text-[#cfc7b9]">
          <div className="rounded-lg border border-indigo-400/25 bg-indigo-950/25 px-3 py-2">
            <strong className="text-[#b4b4ff]">10 Emotion Tiers:</strong> Ire →
            Guilt → Greed → Paranoia → Envy → Disgust → Despair → Fear →
            Suffering → Isolation. Higher-tier combinations unlock build-defining
            keystones and notables.
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-2">
            <strong className="text-[#e8c786]">Anoint Order:</strong> Anointing
            can be overwritten freely with a new 3-emotion recipe at any time —{" "}
            <em>until</em> you Vaal Orb the Amulet. Always anoint before
            corrupting!
          </div>
        </div>
      </div>

      {/* 6. Abyssal Desecration */}
      <div className="poe-card rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#52d681]">
          <Skull className="w-4 h-4 text-[#52d681]" />
          <h3 className="font-display text-base font-semibold">
            Abyssal Desecration (Bones &amp; Well of Souls)
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          Desecrated modifiers add exclusive Lich-themed affixes (Ulaman,
          Amanamu, Kurgal) via a 1-of-3 reveal choice.
        </p>
        <ul className="space-y-2 text-xs text-[#cfc7b9]">
          <li className="rounded-lg border border-[#52d681]/20 bg-[#52d681]/[0.05] px-3 py-2">
            <strong className="text-[#52d681]">Preserved Bones:</strong>{" "}
            <span className="text-[#e6dfd3]">Jawbone</span> (Weapons),{" "}
            <span className="text-[#e6dfd3]">Rib</span> (Armour),{" "}
            <span className="text-[#e6dfd3]">Collarbone</span> (Jewellery),{" "}
            <span className="text-[#e6dfd3]">Cranium</span> (Jewels).
          </li>
          <li className="rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-2">
            <strong className="text-[#f0d8a8]">
              Sinistral / Dextral Necromancy:
            </strong>{" "}
            Forces the Desecrated modifier into a Prefix (Sinistral) or Suffix
            (Dextral) slot.
          </li>
          <li className="rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-2">
            <strong className="text-[#f0d8a8]">
              Omen of Abyssal Echoes &amp; Lich Omens:
            </strong>{" "}
            Abyssal Echoes grants 1 free reroll; Sovereign / Liege /
            Blackblooded target Ulaman, Amanamu, or Kurgal mods specifically.
          </li>
          <li className="rounded-lg border border-white/10 bg-[#0d0d14] px-3 py-2">
            <strong className="text-[#f0d8a8]">Omen of Light:</strong> Makes
            your next Orb of Annulment remove <em>only</em> the Desecrated mod —
            letting you safely retry until you hit the exact Lich mod!
          </li>
        </ul>
      </div>

      {/* 7. Essential Meta-Crafting Omens */}
      <div className="poe-card rounded-xl p-5 space-y-3 lg:col-span-2">
        <div className="flex items-center gap-2 text-[#f0d8a8]">
          <Sparkles className="w-4 h-4 text-[#c89b54]" />
          <h3 className="font-display text-base font-semibold">
            Key Meta-Crafting Omens Reference
          </h3>
        </div>
        <p className="text-xs text-[#9e9689]">
          Activate Omens in your inventory before clicking an orb. Remember:{" "}
          <strong>Sinistral = Prefix</strong>,{" "}
          <strong>Dextral = Suffix</strong>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {[
            {
              name: "Omen of Whittling",
              orb: "Chaos Orb",
              desc: "Removes the lowest-ilvl non-fractured modifier on the item.",
            },
            {
              name: "Homogenising Exaltation",
              orb: "Exalted Orb",
              desc: "Added mod must share at least one tag with existing mods.",
            },
            {
              name: "Catalysing Exaltation",
              orb: "Exalted Orb",
              desc: "Consumes Breach Catalyst quality to heavily weight matching tag mods.",
            },
            {
              name: "Greater Exaltation",
              orb: "Exalted Orb",
              desc: "Adds 2 modifiers instead of 1 (great for finishing open slots).",
            },
            {
              name: "Sinistral / Dextral Erasure",
              orb: "Chaos Orb",
              desc: "Chaos Orb removes only a Prefix (Sinistral) or Suffix (Dextral).",
            },
            {
              name: "Sinistral / Dextral Annulment",
              orb: "Annulment",
              desc: "Safely strips only a Prefix or Suffix without touching the other half.",
            },
            {
              name: "Omen of Sanctification",
              orb: "Divine Orb",
              desc: "Rerolls Rare values with a 0.8×–1.2× Sanctified multiplier.",
            },
            {
              name: "Omen of Putrefaction",
              orb: "Abyssal Bone",
              desc: "Replaces non-fractured mods with up to 6 Desecrated mods & corrupts.",
            },
            {
              name: "Omen of Corruption",
              orb: "Vaal Orb",
              desc: "Removes the 'no change' outcome from Vaal corruption.",
            },
          ].map((o) => (
            <div
              key={o.name}
              className="rounded-lg border border-white/10 bg-[#0d0d14] p-2.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[#e8c786]">{o.name}</span>
              </div>
              <div className="font-mono text-[10px] text-purple-300">
                {o.orb}
              </div>
              <p className="text-[11px] text-[#a79f91] leading-snug">
                {o.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
