import { CURRENCY_MAP } from "./currencies";
import {
  applyCurrency,
  createBaseItem,
  revealDesecratedChoice,
} from "./engine";
import { DESECRATED_MOD_POOL, MOD_POOL } from "./mods";
import type {
  AffixType,
  CraftedItem,
  CraftResult,
  CurrencyId,
  ModDefinition,
  MonteCarloConfig,
  MonteCarloHistogramBucket,
  MonteCarloResult,
  MonteCarloRuleCondition,
  MonteCarloRuleStep,
  MonteCarloTargetMod,
  OmenId,
  RolledModifier,
} from "./types";

export interface MonteCarloPoolOverride {
  mods?: ModDefinition[];
  desecratedMods?: ModDefinition[];
}

export interface MonteCarloRunOptions {
  pool?: MonteCarloPoolOverride;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export const DEFAULT_CUSTOM_RULES: MonteCarloRuleStep[] = [
  {
    id: "rule_transmute",
    currencyId: "transmutation",
    omens: [],
    condition: "if_normal",
    maxRepeats: 1,
  },
  {
    id: "rule_augment",
    currencyId: "augmentation",
    omens: [],
    condition: "if_magic",
    maxRepeats: 1,
  },
  {
    id: "rule_regal",
    currencyId: "regal",
    omens: [],
    condition: "if_magic",
    maxRepeats: 1,
  },
  {
    id: "rule_exalt",
    currencyId: "exalted",
    omens: [],
    condition: "if_mods_lt_6",
    maxRepeats: 3,
  },
  {
    id: "rule_reset",
    currencyId: "scour_reset",
    omens: [],
    condition: "if_missing_target",
    maxRepeats: 1,
  },
];

type ApplyCurrencyWithOptionalPool = (
  item: CraftedItem,
  currencyId: CurrencyId,
  activeOmens: OmenId[],
  pool?: MonteCarloPoolOverride
) => CraftResult;

function applyCurrencySafe(
  item: CraftedItem,
  currencyId: CurrencyId,
  activeOmens: OmenId[],
  pool?: MonteCarloPoolOverride
): CraftResult {
  if (pool && (pool.mods || pool.desecratedMods)) {
    return (applyCurrency as ApplyCurrencyWithOptionalPool)(
      item,
      currencyId,
      activeOmens,
      pool
    );
  }
  return applyCurrency(item, currencyId, activeOmens);
}

interface TrialState {
  item: CraftedItem;
  costEx: number;
  steps: number;
  usage: Record<string, number>;
}

function getAllMods(item: CraftedItem): RolledModifier[] {
  return [...item.prefixes, ...item.suffixes];
}

function isTargetSatisfied(
  mods: RolledModifier[],
  target: MonteCarloTargetMod
): boolean {
  return mods.some(
    (m) => m.modId === target.modId && m.tier <= target.maxTierCoe
  );
}

function meetsAllTargets(
  item: CraftedItem,
  targets: MonteCarloTargetMod[]
): boolean {
  if (targets.length === 0) return false;
  const mods = getAllMods(item);
  for (const t of targets) {
    if (!isTargetSatisfied(mods, t)) return false;
  }
  return true;
}

function countSatisfiedTargets(
  item: CraftedItem,
  targets: MonteCarloTargetMod[]
): number {
  const mods = getAllMods(item);
  let count = 0;
  for (const t of targets) {
    if (isTargetSatisfied(mods, t)) count++;
  }
  return count;
}

function buildTargetSlotMap(
  targets: MonteCarloTargetMod[],
  pool?: MonteCarloPoolOverride
): Map<string, AffixType> {
  const map = new Map<string, AffixType>();
  const sources: ModDefinition[] = [
    ...(pool?.mods ?? []),
    ...(pool?.desecratedMods ?? []),
    ...MOD_POOL,
    ...DESECRATED_MOD_POOL,
  ];
  const byId = new Map<string, ModDefinition>();
  for (const m of sources) {
    if (!byId.has(m.id)) {
      byId.set(m.id, m);
    }
  }
  for (const t of targets) {
    const def = byId.get(t.modId);
    if (def) {
      map.set(t.modId, def.type);
    }
  }
  return map;
}

function autoRevealIfPending(
  state: TrialState,
  targets: MonteCarloTargetMod[]
): void {
  const pending = state.item.unrevealedDesecrated;
  if (!pending || pending.options.length === 0) return;

  const existingMods = getAllMods(state.item);
  const missingTargets = targets.filter(
    (t) => !isTargetSatisfied(existingMods, t)
  );

  let bestIndex = 0;
  let bestScore = -1;

  for (let i = 0; i < pending.options.length; i++) {
    const opt = pending.options[i];
    const matchedTarget = missingTargets.find(
      (t) => t.modId === opt.modId && opt.tier <= t.maxTierCoe
    );
    if (matchedTarget) {
      const score = 1000 - opt.tier;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    } else if (bestScore < 0) {
      // Prefer lower tier number (better tier) as fallback
      const score = 100 - opt.tier;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
  }

  const res = revealDesecratedChoice(state.item, bestIndex);
  if (res.success) {
    state.item = res.item;
  }
}

function stepCurrency(
  state: TrialState,
  currencyId: CurrencyId,
  omens: OmenId[],
  targets: MonteCarloTargetMod[],
  pool?: MonteCarloPoolOverride
): boolean {
  const res = applyCurrencySafe(state.item, currencyId, omens, pool);
  if (!res.success) return false;

  state.item = res.item;
  state.costEx += res.costExaltEq;
  state.steps += 1;
  state.usage[currencyId] = (state.usage[currencyId] ?? 0) + 1;
  for (const omenId of res.omensConsumed) {
    state.usage[omenId] = (state.usage[omenId] ?? 0) + 1;
  }

  if (state.item.unrevealedDesecrated) {
    autoRevealIfPending(state, targets);
  }
  return true;
}

function checkRuleCondition(
  condition: MonteCarloRuleCondition,
  item: CraftedItem,
  targets: MonteCarloTargetMod[]
): boolean {
  const totalMods = item.prefixes.length + item.suffixes.length;
  const maxPerSlot = item.rarity === "Magic" ? 1 : item.rarity === "Rare" ? 3 : 0;

  switch (condition) {
    case "always":
      return true;
    case "if_normal":
      return item.rarity === "Normal";
    case "if_magic":
      return item.rarity === "Magic";
    case "if_rare":
      return item.rarity === "Rare";
    case "if_open_prefix":
      return maxPerSlot > 0 && item.prefixes.length < maxPerSlot;
    case "if_open_suffix":
      return maxPerSlot > 0 && item.suffixes.length < maxPerSlot;
    case "if_mods_lt_4":
      return totalMods < 4;
    case "if_mods_lt_6":
      return totalMods < 6;
    case "if_missing_target":
      return !meetsAllTargets(item, targets);
    default:
      return false;
  }
}

function shouldUseWhittling(
  item: CraftedItem,
  targets: MonteCarloTargetMod[]
): boolean {
  if (item.rarity !== "Rare") return false;
  const satisfiedCount = countSatisfiedTargets(item, targets);
  if (satisfiedCount === 0) return false;

  const removable = getAllMods(item).filter((m) => !m.fractured);
  if (removable.length <= 1) return false;

  let minIlvl = Infinity;
  for (const m of removable) {
    if (m.ilvl < minIlvl) minIlvl = m.ilvl;
  }

  const lowestMods = removable.filter((m) => m.ilvl === minIlvl);
  // Use Omen of Whittling when none of the lowest-ilvl mods are desired target mods
  return lowestMods.every(
    (m) => !targets.some((t) => t.modId === m.modId && m.tier <= t.maxTierCoe)
  );
}

function runSingleTrial(
  config: MonteCarloConfig,
  targetSlotMap: Map<string, AffixType>,
  pool?: MonteCarloPoolOverride
): {
  success: boolean;
  costEx: number;
  steps: number;
  usage: Record<string, number>;
  item: CraftedItem;
} {
  const state: TrialState = {
    item: createBaseItem(config.base, config.ilvl),
    costEx: 0,
    steps: 0,
    usage: {},
  };

  const maxSteps = Math.max(1, Math.min(2000, Math.floor(config.maxStepsPerTrial || 80)));
  const targets = config.targets;
  const essenceDef = config.essenceId ? CURRENCY_MAP[config.essenceId] : undefined;
  const isPerfectEssence = Boolean(essenceDef?.isPerfectEssence);

  switch (config.strategy) {
    case "preset_essence_exalt": {
      while (state.steps < maxSteps && !meetsAllTargets(state.item, targets)) {
        const beforeSteps = state.steps;
        const { rarity, prefixes, suffixes } = state.item;

        if (rarity === "Normal") {
          if (config.essenceId && !isPerfectEssence) {
            if (!stepCurrency(state, "transmutation", [], targets, pool)) {
              if (!stepCurrency(state, "alchemy", [], targets, pool)) break;
            }
          } else {
            if (!stepCurrency(state, "alchemy", [], targets, pool)) break;
          }
        } else if (rarity === "Magic") {
          if (config.essenceId && !isPerfectEssence) {
            const ok = stepCurrency(state, config.essenceId, [], targets, pool);
            if (!ok) {
              if (!stepCurrency(state, "regal", [], targets, pool)) break;
            }
          } else {
            if (!stepCurrency(state, "regal", [], targets, pool)) break;
          }
        } else if (rarity === "Rare") {
          // If user chose a Perfect Essence and we haven't applied one yet on this craft
          const hasEssenceMod = getAllMods(state.item).some((m) => m.essence);
          if (config.essenceId && isPerfectEssence && !hasEssenceMod) {
            stepCurrency(state, config.essenceId, [], targets, pool);
          }

          if (meetsAllTargets(state.item, targets) || state.steps >= maxSteps) {
            break;
          }

          const totalMods = prefixes.length + suffixes.length;
          if (totalMods < 6) {
            const ok = stepCurrency(state, "exalted", [], targets, pool);
            if (!ok) {
              if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
            }
          } else {
            if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
          }
        } else {
          if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
        }

        if (state.steps === beforeSteps) break;
      }
      break;
    }

    case "preset_chaos_whittle": {
      while (state.steps < maxSteps && !meetsAllTargets(state.item, targets)) {
        const beforeSteps = state.steps;
        const { rarity } = state.item;

        if (rarity === "Normal") {
          if (!stepCurrency(state, "alchemy", [], targets, pool)) break;
        } else if (rarity === "Magic") {
          if (!stepCurrency(state, "regal", [], targets, pool)) break;
        } else if (rarity === "Rare") {
          const omens: OmenId[] = shouldUseWhittling(state.item, targets)
            ? ["whittling"]
            : [];
          const ok = stepCurrency(state, "chaos", omens, targets, pool);
          if (!ok) {
            if (omens.length > 0) {
              if (!stepCurrency(state, "chaos", [], targets, pool)) break;
            } else {
              break;
            }
          }
        } else {
          if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
        }

        if (state.steps === beforeSteps) break;
      }
      break;
    }

    case "preset_omen_exalt": {
      while (state.steps < maxSteps && !meetsAllTargets(state.item, targets)) {
        const beforeSteps = state.steps;
        const { rarity, prefixes, suffixes } = state.item;

        const existingMods = getAllMods(state.item);
        const missingTargets = targets.filter(
          (t) => !isTargetSatisfied(existingMods, t)
        );
        const needPrefix = missingTargets.some(
          (t) => targetSlotMap.get(t.modId) === "prefix"
        );
        const needSuffix = missingTargets.some(
          (t) => targetSlotMap.get(t.modId) === "suffix"
        );

        if (rarity === "Normal") {
          if (!stepCurrency(state, "transmutation", [], targets, pool)) break;
        } else if (rarity === "Magic") {
          if (prefixes.length + suffixes.length < 2) {
            if (!stepCurrency(state, "augmentation", [], targets, pool)) {
              if (!stepCurrency(state, "regal", [], targets, pool)) break;
            }
          } else {
            const regalOmens: OmenId[] =
              needPrefix && !needSuffix
                ? ["sinistral_coronation"]
                : needSuffix && !needPrefix
                  ? ["dextral_coronation"]
                  : [];
            const ok = stepCurrency(state, "regal", regalOmens, targets, pool);
            if (!ok) {
              if (!stepCurrency(state, "regal", [], targets, pool)) break;
            }
          }
        } else if (rarity === "Rare") {
          const totalMods = prefixes.length + suffixes.length;
          const prefixBlocked = needPrefix && prefixes.length >= 3;
          const suffixBlocked = needSuffix && suffixes.length >= 3;

          if (totalMods >= 6 || prefixBlocked || suffixBlocked) {
            if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
          } else {
            let exaltOmens: OmenId[] = [];
            if (needPrefix && !needSuffix && prefixes.length < 3) {
              exaltOmens = ["sinistral_exaltation"];
            } else if (needSuffix && !needPrefix && suffixes.length < 3) {
              exaltOmens = ["dextral_exaltation"];
            } else if (needPrefix && prefixes.length < 3) {
              exaltOmens = ["sinistral_exaltation"];
            } else if (needSuffix && suffixes.length < 3) {
              exaltOmens = ["dextral_exaltation"];
            }

            const ok = stepCurrency(state, "exalted", exaltOmens, targets, pool);
            if (!ok) {
              const fallbackOk =
                exaltOmens.length > 0 &&
                stepCurrency(state, "exalted", [], targets, pool);
              if (!fallbackOk) {
                if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
              }
            }
          }
        } else {
          if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
        }

        if (state.steps === beforeSteps) break;
      }
      break;
    }

    case "preset_alchemy_spam": {
      while (state.steps < maxSteps && !meetsAllTargets(state.item, targets)) {
        const beforeSteps = state.steps;
        if (state.item.rarity === "Normal") {
          if (!stepCurrency(state, "alchemy", [], targets, pool)) break;
        } else {
          if (!stepCurrency(state, "scour_reset", [], targets, pool)) break;
        }
        if (state.steps === beforeSteps) break;
      }
      break;
    }

    case "custom_rules": {
      const rules =
        config.customRules && config.customRules.length > 0
          ? config.customRules
          : DEFAULT_CUSTOM_RULES;

      while (state.steps < maxSteps && !meetsAllTargets(state.item, targets)) {
        let progressed = false;

        for (const rule of rules) {
          if (state.steps >= maxSteps || meetsAllTargets(state.item, targets)) {
            break;
          }
          const maxRepeats = Math.max(
            1,
            Math.min(50, Math.floor(rule.maxRepeats || 1))
          );

          for (let r = 0; r < maxRepeats; r++) {
            if (state.steps >= maxSteps || meetsAllTargets(state.item, targets)) {
              break;
            }
            if (!checkRuleCondition(rule.condition, state.item, targets)) {
              break;
            }
            const ok = stepCurrency(
              state,
              rule.currencyId,
              rule.omens ?? [],
              targets,
              pool
            );
            if (ok) {
              progressed = true;
            } else {
              break;
            }
          }
        }

        if (!progressed) break;
      }
      break;
    }
  }

  return {
    success: meetsAllTargets(state.item, targets),
    costEx: Number(state.costEx.toFixed(2)),
    steps: state.steps,
    usage: state.usage,
    item: state.item,
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function formatExShort(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  if (value >= 100) return `${Math.round(value)}`;
  if (Number.isInteger(value)) return `${value}`;
  return value.toFixed(1);
}

function buildHistogram(
  sortedCosts: number[],
  bucketCount = 10
): MonteCarloHistogramBucket[] {
  if (sortedCosts.length === 0) return [];

  const min = sortedCosts[0];
  const max = sortedCosts[sortedCosts.length - 1];

  if (max - min < 0.01) {
    return [
      {
        bucketLabel: `${formatExShort(min)} Ex`,
        count: sortedCosts.length,
        minEx: Number(min.toFixed(2)),
        maxEx: Number(max.toFixed(2)),
      },
    ];
  }

  const width = (max - min) / bucketCount;
  const buckets: MonteCarloHistogramBucket[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const bMin = min + i * width;
    const bMax = i === bucketCount - 1 ? max : min + (i + 1) * width;
    buckets.push({
      bucketLabel: `${formatExShort(bMin)}–${formatExShort(bMax)}`,
      count: 0,
      minEx: Number(bMin.toFixed(2)),
      maxEx: Number(bMax.toFixed(2)),
    });
  }

  for (const cost of sortedCosts) {
    let idx = Math.floor((cost - min) / width);
    if (idx >= bucketCount) idx = bucketCount - 1;
    if (idx < 0) idx = 0;
    buckets[idx].count += 1;
  }

  return buckets;
}

export async function runMonteCarloSimulation(
  config: MonteCarloConfig,
  options?: MonteCarloRunOptions
): Promise<MonteCarloResult> {
  if (!config.targets || config.targets.length === 0) {
    throw new Error(
      "At least one target modifier is required to run a Monte Carlo simulation."
    );
  }

  const totalTrials = Math.max(1, Math.min(50000, Math.floor(config.trials || 250)));
  const chunkSize = 50;
  const targetSlotMap = buildTargetSlotMap(config.targets, options?.pool);

  const startTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  let trialsRun = 0;
  let successes = 0;
  let totalSteps = 0;
  let totalCostEx = 0;
  const trialCosts: number[] = [];
  const totalUsage: Record<string, number> = {};
  let sampleSuccessItem: CraftedItem | undefined;

  while (trialsRun < totalTrials) {
    if (options?.signal?.aborted) {
      break;
    }

    const chunkEnd = Math.min(trialsRun + chunkSize, totalTrials);
    for (let i = trialsRun; i < chunkEnd; i++) {
      const outcome = runSingleTrial(config, targetSlotMap, options?.pool);
      trialsRun += 1;
      totalSteps += outcome.steps;
      totalCostEx += outcome.costEx;
      trialCosts.push(outcome.costEx);

      if (outcome.success) {
        successes += 1;
        if (!sampleSuccessItem) {
          sampleSuccessItem = outcome.item;
        }
      }

      for (const [key, qty] of Object.entries(outcome.usage)) {
        totalUsage[key] = (totalUsage[key] ?? 0) + qty;
      }
    }

    options?.onProgress?.(trialsRun, totalTrials);

    if (trialsRun < totalTrials && !options?.signal?.aborted) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  const endTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const durationMs = Math.max(1, Math.round(endTime - startTime));

  const sortedCosts = [...trialCosts].sort((a, b) => a - b);
  const avgCostEx =
    trialsRun > 0 ? Number((totalCostEx / trialsRun).toFixed(2)) : 0;
  const medianCostEx = Number(percentile(sortedCosts, 0.5).toFixed(2));
  const p90CostEx = Number(percentile(sortedCosts, 0.9).toFixed(2));
  const minCostEx =
    sortedCosts.length > 0 ? Number(sortedCosts[0].toFixed(2)) : 0;
  const maxCostEx =
    sortedCosts.length > 0
      ? Number(sortedCosts[sortedCosts.length - 1].toFixed(2))
      : 0;
  const avgSteps =
    trialsRun > 0 ? Number((totalSteps / trialsRun).toFixed(2)) : 0;
  const successRatePct =
    trialsRun > 0 ? Number(((successes / trialsRun) * 100).toFixed(2)) : 0;

  const currencyUsageAvg: Record<string, number> = {};
  if (trialsRun > 0) {
    for (const [key, totalQty] of Object.entries(totalUsage)) {
      currencyUsageAvg[key] = Number((totalQty / trialsRun).toFixed(2));
    }
  }

  const histogram = buildHistogram(sortedCosts, 10);

  return {
    trialsRun,
    successes,
    successRatePct,
    avgCostEx,
    medianCostEx,
    p90CostEx,
    minCostEx,
    maxCostEx,
    avgSteps,
    currencyUsageAvg,
    histogram,
    durationMs,
    sampleSuccessItem,
  };
}
