import type {
  AffixType,
  BaseItem,
  CraftedItem,
  CraftResult,
  CurrencyId,
  ItemCategory,
  ItemSubClass,
  ModDefinition,
  ModTag,
  ModTier,
  OmenId,
  RolledModifier,
  RuneItem,
} from "./types";
import { MOD_POOL, DESECRATED_MOD_POOL } from "./mods";
import { CURRENCY_MAP, OMEN_MAP } from "./currencies";

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

let itemIdCounter = 1;

function generateItemId(): string {
  return `craft_${itemIdCounter++}`;
}

function getDecimalPlaces(num: number): number {
  const s = String(num);
  const idx = s.indexOf(".");
  return idx === -1 ? 0 : s.length - idx - 1;
}

function rollValueInRange(min: number, max: number): number {
  if (min >= max) return min;
  if (Number.isInteger(min) && Number.isInteger(max)) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  const decimals = Math.max(getDecimalPlaces(min), getDecimalPlaces(max), 1);
  const factor = Math.pow(10, decimals);
  const scaledMin = Math.round(min * factor);
  const scaledMax = Math.round(max * factor);
  const rolled = Math.floor(Math.random() * (scaledMax - scaledMin + 1)) + scaledMin;
  return Number((rolled / factor).toFixed(decimals));
}

function rollValues(ranges: [number, number][]): number[] {
  return ranges.map(([min, max]) => rollValueInRange(min, max));
}

function cloneModifier(m: RolledModifier): RolledModifier {
  return {
    ...m,
    rolledValues: [...m.rolledValues],
    ranges: m.ranges.map(([a, b]) => [a, b] as [number, number]),
    tags: [...m.tags],
  };
}

function cloneItem(item: CraftedItem): CraftedItem {
  return {
    ...item,
    base: {
      ...item.base,
      stats: { ...item.base.stats },
      implicit: item.base.implicit
        ? {
            ...item.base.implicit,
            values: item.base.implicit.values.map(([a, b]) => [a, b] as [number, number]),
            tags: [...item.base.implicit.tags],
          }
        : undefined,
    },
    implicitRolled: item.implicitRolled
      ? {
          template: item.implicitRolled.template,
          rolledValues: [...item.implicitRolled.rolledValues],
          ranges: item.implicitRolled.ranges.map(([a, b]) => [a, b] as [number, number]),
        }
      : undefined,
    prefixes: item.prefixes.map(cloneModifier),
    suffixes: item.suffixes.map(cloneModifier),
    unrevealedDesecrated: item.unrevealedDesecrated
      ? {
          ...item.unrevealedDesecrated,
          options: item.unrevealedDesecrated.options.map(cloneModifier),
        }
      : undefined,
    socketedRunes: item.socketedRunes.map((r) => (r ? { ...r } : null)),
  };
}

function weightedPick<T>(entries: { item: T; weight: number }[]): T | null {
  let total = 0;
  for (const e of entries) {
    if (e.weight > 0) total += e.weight;
  }
  if (total <= 0) return null;

  let roll = Math.random() * total;
  for (const e of entries) {
    if (e.weight <= 0) continue;
    roll -= e.weight;
    if (roll <= 0) return e.item;
  }
  return entries[entries.length - 1]?.item ?? null;
}

function makeRolledModifier(
  mod: ModDefinition,
  tier: ModTier,
  flags?: { fractured?: boolean; desecrated?: boolean; essence?: boolean }
): RolledModifier {
  return {
    modId: mod.id,
    group: mod.group,
    type: mod.type,
    tier: tier.tier,
    tierName: tier.name,
    ilvl: tier.ilvl,
    template: mod.template,
    rolledValues: rollValues(tier.values),
    ranges: tier.values.map(([a, b]) => [a, b] as [number, number]),
    tags: [...mod.tags],
    ...(flags?.fractured ? { fractured: true } : {}),
    ...(flags?.desecrated || mod.isDesecrated ? { desecrated: true } : {}),
    ...(flags?.essence ? { essence: true } : {}),
  };
}

function buildMagicName(item: CraftedItem): string {
  const prefix = item.prefixes[0];
  const suffix = item.suffixes[0];
  let name = item.base.name;
  if (prefix?.tierName) {
    name = `${prefix.tierName} ${name}`;
  }
  if (suffix?.tierName) {
    const suf = suffix.tierName.toLowerCase().startsWith("of ")
      ? suffix.tierName
      : `of ${suffix.tierName}`;
    name = `${name} ${suf}`;
  }
  return name;
}

function getMaxPerSlot(rarity: CraftedItem["rarity"]): number {
  return rarity === "Magic" ? 1 : 3;
}

function getItemModTags(item: CraftedItem): ModTag[] {
  const tagSet = new Set<ModTag>();
  for (const m of [...item.prefixes, ...item.suffixes]) {
    for (const t of m.tags) {
      if (t !== "desecrated") {
        tagSet.add(t);
      }
    }
  }
  return Array.from(tagSet);
}

function calcTotalCost(currencyId: CurrencyId, omensConsumed: OmenId[]): number {
  const baseCost = CURRENCY_MAP[currencyId]?.costExaltEq ?? 0;
  let omenCost = 0;
  for (const o of omensConsumed) {
    omenCost += OMEN_MAP[o]?.costExaltEq ?? 0;
  }
  return Number((baseCost + omenCost).toFixed(2));
}

function fail(item: CraftedItem, message: string): CraftResult {
  return {
    success: false,
    item,
    message,
    omensConsumed: [],
    costExaltEq: 0,
  };
}

function addRolledMod(item: CraftedItem, mod: RolledModifier): void {
  if (mod.type === "prefix") {
    item.prefixes.push(mod);
  } else {
    item.suffixes.push(mod);
  }
}

function pickAndAddMod(
  item: CraftedItem,
  slot: AffixType | undefined,
  options?: {
    minIlvl?: number;
    requiredTag?: ModTag;
    homogeniseTags?: ModTag[];
    desecratedOnly?: boolean;
    essence?: boolean;
    preferHighTier?: boolean;
    forcedModId?: string;
  }
): RolledModifier | null {
  const maxSlot = getMaxPerSlot(item.rarity);
  const canPrefix = item.prefixes.length < maxSlot;
  const canSuffix = item.suffixes.length < maxSlot;

  if (slot === "prefix" && !canPrefix) return null;
  if (slot === "suffix" && !canSuffix) return null;
  if (!slot && !canPrefix && !canSuffix) return null;

  let effectiveSlot = slot;
  if (!effectiveSlot) {
    if (canPrefix && !canSuffix) effectiveSlot = "prefix";
    else if (!canPrefix && canSuffix) effectiveSlot = "suffix";
  }

  let candidates = getEligibleMods(item, effectiveSlot, {
    minIlvl: options?.minIlvl,
    requiredTag: options?.requiredTag,
    homogeniseTags: options?.homogeniseTags,
    desecratedOnly: options?.desecratedOnly,
  });

  if (options?.forcedModId) {
    const forced = candidates.filter((c) => c.mod.id === options.forcedModId);
    if (forced.length > 0) {
      candidates = forced;
    }
  }

  if (candidates.length === 0) return null;

  if (options?.preferHighTier) {
    // Keep only the top 1-2 best tiers per mod (lowest tier number)
    const bestTierByMod = new Map<string, number>();
    for (const c of candidates) {
      const prev = bestTierByMod.get(c.mod.id);
      if (prev === undefined || c.tier.tier < prev) {
        bestTierByMod.set(c.mod.id, c.tier.tier);
      }
    }
    const topCandidates = candidates.filter((c) => {
      const best = bestTierByMod.get(c.mod.id) ?? 1;
      return c.tier.tier <= best + 1;
    });
    if (topCandidates.length > 0) {
      candidates = topCandidates;
    }
  }

  const picked = weightedPick(
    candidates.map((c) => ({ item: c, weight: c.tier.weight }))
  );
  if (!picked) return null;

  const rolled = makeRolledModifier(picked.mod, picked.tier, {
    desecrated: options?.desecratedOnly,
    essence: options?.essence,
  });
  addRolledMod(item, rolled);
  return rolled;
}

function rollDesecratedOptions(
  item: CraftedItem,
  slot: AffixType,
  excludeModIds: Set<string> = new Set()
): RolledModifier[] {
  const desecratedCandidates = getEligibleMods(item, slot, { desecratedOnly: true });
  const fallbackCandidates = getEligibleMods(item, slot);

  // Group eligible tiers by mod.id so we pick 3 distinct modifiers
  const buildModMap = (list: { mod: ModDefinition; tier: ModTier }[]) => {
    const map = new Map<string, { mod: ModDefinition; tiers: ModTier[]; totalWeight: number }>();
    for (const entry of list) {
      const existing = map.get(entry.mod.id);
      if (existing) {
        existing.tiers.push(entry.tier);
        existing.totalWeight += entry.tier.weight;
      } else {
        map.set(entry.mod.id, {
          mod: entry.mod,
          tiers: [entry.tier],
          totalWeight: entry.tier.weight,
        });
      }
    }
    return map;
  };

  const primaryMap = buildModMap(desecratedCandidates);
  const secondaryMap = buildModMap(fallbackCandidates);
  const chosen: RolledModifier[] = [];
  const usedGroups = new Set<string>([
    ...item.prefixes.map((m) => m.group),
    ...item.suffixes.map((m) => m.group),
  ]);

  const pickFromMap = (
    map: Map<string, { mod: ModDefinition; tiers: ModTier[]; totalWeight: number }>,
    skipExcluded: boolean
  ) => {
    while (chosen.length < 3) {
      const pool = Array.from(map.values()).filter(
        (entry) =>
          !usedGroups.has(entry.mod.group) &&
          (!skipExcluded || !excludeModIds.has(entry.mod.id))
      );
      if (pool.length === 0) break;

      const pickedMod = weightedPick(
        pool.map((entry) => ({ item: entry, weight: entry.totalWeight }))
      );
      if (!pickedMod) break;

      const pickedTier = weightedPick(
        pickedMod.tiers.map((t) => ({ item: t, weight: t.weight }))
      );
      if (!pickedTier) break;

      usedGroups.add(pickedMod.mod.group);
      chosen.push(makeRolledModifier(pickedMod.mod, pickedTier, { desecrated: true }));
    }
  };

  // Prefer fresh desecrated mods, then any desecrated mods, then fallback mods
  pickFromMap(primaryMap, true);
  pickFromMap(primaryMap, false);
  pickFromMap(secondaryMap, true);
  pickFromMap(secondaryMap, false);

  return chosen;
}

// ---------------------------------------------------------------------------
// Rare name tables
// ---------------------------------------------------------------------------

const RARE_NAME_PREFIXES = [
  "Agony",
  "Apocalypse",
  "Blight",
  "Blood",
  "Brimstone",
  "Brood",
  "Cataclysm",
  "Chaos",
  "Chimeric",
  "Corpse",
  "Damnation",
  "Death",
  "Demon",
  "Doom",
  "Dragon",
  "Dread",
  "Empyrean",
  "Fate",
  "Foe",
  "Gale",
  "Ghoul",
  "Gloom",
  "Glyph",
  "Grim",
  "Havoc",
  "Honour",
  "Horror",
  "Hypnotic",
  "Kraken",
  "Loath",
  "Maelstrom",
  "Miracle",
  "Morbid",
  "Oblivion",
  "Onslaught",
  "Pain",
  "Pandemonium",
  "Phoenix",
  "Plague",
  "Rage",
  "Rapture",
  "Rift",
  "Rune",
  "Shadow",
  "Skull",
  "Sol",
  "Sorrow",
  "Soul",
  "Spirit",
  "Storm",
  "Tempest",
  "Torment",
  "Vengeance",
  "Viper",
  "Vortex",
  "Woe",
  "Wrath",
];

const RARE_NAME_SUFFIXES: Record<ItemSubClass, string[]> = {
  Bow: ["Arch", "Bane", "Fletcher", "Horn", "Nock", "Reach", "Stinger", "Strike", "Thirst", "Volley"],
  Crossbow: ["Bolt", "Engine", "Hurler", "Launcher", "Quarrel", "Siege", "Slinger", "Trigger", "Volley"],
  Quarterstaff: ["Bane", "Branch", "Gnarl", "Pillar", "Pole", "Spire", "Staff", "Stave", "Weaver"],
  Wand: ["Bane", "Call", "Chant", "Goad", "Horn", "Needle", "Sceptre", "Song", "Spire", "Weaver"],
  "One Hand Sword": ["Bane", "Blade", "Cleaver", "Edge", "Fang", "Reaver", "Render", "Scythe", "Slicer", "Sting"],
  "Two Hand Mace": ["Bane", "Breaker", "Crusher", "Grinder", "Hammer", "Maul", "Pounder", "Roar", "Smasher"],
  "Body Armour": ["Carapace", "Cloak", "Coat", "Hide", "Jack", "Mantle", "Pelt", "Sanctuary", "Shell", "Shroud"],
  Helmet: ["Brow", "Cowl", "Crest", "Crown", "Dome", "Guise", "Horn", "Keep", "Mask", "Visage"],
  Gloves: ["Claw", "Clutch", "Fingers", "Fist", "Grasp", "Grip", "Hold", "Knuckle", "Mitts", "Touch"],
  Boots: ["Goad", "Hoof", "Pace", "Spur", "Stalkers", "Stride", "Track", "Tread", "Turn", "Walk"],
  Ring: ["Band", "Circle", "Coil", "Finger", "Gyre", "Hold", "Knot", "Loop", "Nail", "Spiral", "Turn", "Whorl"],
  Amulet: ["Beads", "Choker", "Clasp", "Collar", "Gorget", "Heart", "Locket", "Noose", "Pendant", "Talisman", "Torc"],
  Belt: ["Bind", "Buckle", "Clasp", "Cord", "Girdle", "Lash", "Leash", "Lock", "Shackle", "Snare", "Strap", "Tether"],
  Quiver: ["Arrow", "Barb", "Dart", "Feather", "Flight", "Nock", "Quill", "Shaft", "Spike", "Sting"],
  Focus: ["Aegis", "Chalice", "Eye", "Gaze", "Heart", "Idol", "Lantern", "Orb", "Relic", "Ward"],
};

const VAAL_ENCHANTS: Record<ItemCategory, string[]> = {
  weapon: [
    "12% increased Attack Speed",
    "Attacks with this Weapon have +1.2% to Critical Hit Chance",
    "Gain 10% of Damage as Extra Chaos Damage",
    "15% increased Physical Damage",
    "+1 to Level of all Skill Gems",
  ],
  armour: [
    "+24 to Maximum Life",
    "+1% to Maximum All Elemental Resistances",
    "10% increased Armour, Evasion and Energy Shield",
    "6% of Physical Damage taken as Chaos Damage",
    "+15 to Spirit",
  ],
  jewellery: [
    "+14% to All Elemental Resistances",
    "6% increased Maximum Life",
    "+18 to Spirit",
    "10% increased Rarity of Items found",
    "+12 to All Attributes",
  ],
  offhand: [
    "+10% to Critical Damage Bonus",
    "12% increased Projectile Speed",
    "+20 to Maximum Energy Shield",
    "8% increased Cast Speed",
    "+12% to Chaos Resistance",
  ],
};

// ---------------------------------------------------------------------------
// Exported Engine API
// ---------------------------------------------------------------------------

export function createBaseItem(base: BaseItem, ilvl = 82): CraftedItem {
  return {
    id: generateItemId(),
    customName: base.name,
    base: {
      ...base,
      stats: { ...base.stats },
      implicit: base.implicit
        ? {
            ...base.implicit,
            values: base.implicit.values.map(([a, b]) => [a, b] as [number, number]),
            tags: [...base.implicit.tags],
          }
        : undefined,
    },
    rarity: "Normal",
    ilvl: Math.max(1, Math.min(100, Math.floor(ilvl))),
    quality: 0,
    corrupted: false,
    implicitRolled: base.implicit
      ? {
          template: base.implicit.template,
          rolledValues: rollValues(base.implicit.values),
          ranges: base.implicit.values.map(([a, b]) => [a, b] as [number, number]),
        }
      : undefined,
    prefixes: [],
    suffixes: [],
    sockets: 0,
    socketedRunes: [],
  };
}

export function formatModifierText(template: string, values: number[]): string {
  let idx = 0;
  return template.replace(/#/g, () => {
    const val = values[idx++];
    if (val === undefined) return "#";
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
  });
}

export function generateRareName(subClass: ItemSubClass): string {
  const prefix =
    RARE_NAME_PREFIXES[Math.floor(Math.random() * RARE_NAME_PREFIXES.length)] ?? "Dread";
  const suffixPool = RARE_NAME_SUFFIXES[subClass] ?? ["Relic"];
  const suffix =
    suffixPool[Math.floor(Math.random() * suffixPool.length)] ?? "Relic";
  return `${prefix} ${suffix}`;
}

export function getEligibleMods(
  item: CraftedItem,
  slot?: AffixType,
  options?: {
    minIlvl?: number;
    requiredTag?: ModTag;
    homogeniseTags?: ModTag[];
    desecratedOnly?: boolean;
  }
): { mod: ModDefinition; tier: ModTier }[] {
  const pool = options?.desecratedOnly ? DESECRATED_MOD_POOL : MOD_POOL;
  const existingGroups = new Set<string>([
    ...item.prefixes.map((m) => m.group),
    ...item.suffixes.map((m) => m.group),
  ]);

  const results: { mod: ModDefinition; tier: ModTier }[] = [];

  for (const mod of pool) {
    if (!mod.applicableTo.includes(item.base.subClass)) continue;
    if (slot && mod.type !== slot) continue;
    if (existingGroups.has(mod.group)) continue;
    if (options?.requiredTag && !mod.tags.includes(options.requiredTag)) continue;
    if (
      options?.homogeniseTags &&
      options.homogeniseTags.length > 0 &&
      !mod.tags.some((t) => options.homogeniseTags!.includes(t))
    ) {
      continue;
    }

    for (const tier of mod.tiers) {
      if (tier.ilvl > item.ilvl) continue;
      if (options?.minIlvl !== undefined && tier.ilvl < options.minIlvl) continue;
      results.push({ mod, tier });
    }
  }

  return results;
}

export function applyCurrency(
  item: CraftedItem,
  currencyId: CurrencyId,
  activeOmens: OmenId[]
): CraftResult {
  const currency = CURRENCY_MAP[currencyId];
  if (!currency) {
    return fail(
      item,
      `[UNKNOWN_CURRENCY] Unrecognized currency ID "${currencyId}". Fix: Select a valid orb, essence, or Abyssal bone from the currency workbench.`
    );
  }

  const hasOmen = (id: OmenId) => activeOmens.includes(id);

  // 1. Scour / Reset works on ANY item (including Corrupted or unrevealed)
  if (currencyId === "scour_reset") {
    const fresh = createBaseItem(item.base, item.ilvl);
    return {
      success: true,
      item: fresh,
      message: `Reset ${item.base.name} to a clean Normal base (ilvl ${item.ilvl}).`,
      omensConsumed: [],
      costExaltEq: currency.costExaltEq,
    };
  }

  // 2. Reject Corrupted items for all other currencies
  if (item.corrupted) {
    return fail(
      item,
      `[CORRUPTED_ITEM] Cannot apply ${currency.name} to a Corrupted ${item.base.name}. Fix: Click "Reset to Base" to start a fresh Normal craft, or restore an earlier snapshot from the Crafting Log.`
    );
  }

  // 3. Require revealing pending Desecrated choice before further crafting
  if (item.unrevealedDesecrated) {
    return fail(
      item,
      `[PENDING_DESECRATION] Cannot apply ${currency.name} while ${item.unrevealedDesecrated.boneName} (${item.unrevealedDesecrated.slot}) is unrevealed at the Well of Souls. Fix: Pick 1 of the ${item.unrevealedDesecrated.options.length} Desecrated choices first (or click Reroll if Abyssal Echoes is active).`
    );
  }

  const next = cloneItem(item);
  const omensConsumed: OmenId[] = [];
  const minIlvl = currency.minModIlvl;

  // -------------------------------------------------------------------------
  // Transmutation / Greater / Perfect
  // -------------------------------------------------------------------------
  if (
    currencyId === "transmutation" ||
    currencyId === "greater_transmutation" ||
    currencyId === "perfect_transmutation"
  ) {
    if (next.rarity !== "Normal") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Normal item (current: ${next.rarity}, ${next.prefixes.length}P/${next.suffixes.length}S). Fix: Use "Reset to Base" to get a Normal item, or use Augmentation/Regal on Magic or Exalted/Chaos on Rare items.`
      );
    }
    next.rarity = "Magic";
    const added = pickAndAddMod(next, undefined, { minIlvl });
    if (!added) {
      return fail(
        item,
        minIlvl
          ? `[NO_ELIGIBLE_MODS_ILVL] ${currency.name} requires modifiers of ilvl >= ${minIlvl}, but none exist for ${item.base.name} at ilvl ${item.ilvl}. Fix: Increase Item Level to at least ${minIlvl} or use a lower-tier Orb of Transmutation.`
          : `[NO_ELIGIBLE_MODS] No eligible modifiers found for ${item.base.name} (ilvl ${item.ilvl}). Fix: Increase Item Level or choose a different base.`
      );
    }
    next.customName = buildMagicName(next);
    return {
      success: true,
      item: next,
      message: `Upgraded to Magic and added T${added.tier} ${added.type}: "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Augmentation / Greater / Perfect
  // -------------------------------------------------------------------------
  if (
    currencyId === "augmentation" ||
    currencyId === "greater_augmentation" ||
    currencyId === "perfect_augmentation"
  ) {
    if (next.rarity !== "Magic") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Magic item (current: ${next.rarity}). Fix: ${next.rarity === "Normal" ? "Apply an Orb of Transmutation first to make the item Magic." : "Use an Exalted Orb to add modifiers to a Rare item."}`
      );
    }
    if (next.prefixes.length >= 1 && next.suffixes.length >= 1) {
      return fail(
        item,
        `[MAGIC_SLOTS_FULL] Magic ${item.base.name} already has 1 Prefix and 1 Suffix (max 2 affixes). Fix: Apply a Regal Orb or Normal Essence to upgrade to Rare, or an Orb of Annulment to free a slot.`
      );
    }
    const added = pickAndAddMod(next, undefined, { minIlvl });
    if (!added) {
      return fail(
        item,
        minIlvl
          ? `[NO_ELIGIBLE_MODS_ILVL] ${currency.name} requires modifiers of ilvl >= ${minIlvl}, but none exist for the open ${next.prefixes.length === 0 ? "prefix" : "suffix"} slot on ${item.base.name} (ilvl ${item.ilvl}). Fix: Raise Item Level to >= ${minIlvl} or use a standard Orb of Augmentation.`
          : `[NO_ELIGIBLE_MODS] No eligible modifiers remaining for the open slot on ${item.base.name} (ilvl ${item.ilvl}). Fix: Raise Item Level or upgrade to Rare.`
      );
    }
    next.customName = buildMagicName(next);
    return {
      success: true,
      item: next,
      message: `Augmented with T${added.tier} ${added.type}: "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Alchemy (+ Sinistral / Dextral Alchemy)
  // -------------------------------------------------------------------------
  if (currencyId === "alchemy") {
    if (next.rarity !== "Normal") {
      return fail(
        item,
        `[INVALID_RARITY] Orb of Alchemy requires a Normal item (current: ${next.rarity}). Fix: Click "Reset to Base" to return to Normal, or use Regal (Magic) / Chaos or Exalted (Rare).`
      );
    }
    next.rarity = "Rare";
    next.customName = generateRareName(next.base.subClass);

    let plan: (AffixType | undefined)[] = [undefined, undefined, undefined, undefined];
    if (hasOmen("sinistral_alchemy")) {
      plan = ["prefix", "prefix", "prefix", "suffix"];
      omensConsumed.push("sinistral_alchemy");
    } else if (hasOmen("dextral_alchemy")) {
      plan = ["prefix", "suffix", "suffix", "suffix"];
      omensConsumed.push("dextral_alchemy");
    } else {
      // Standard PoE 2 Alchemy: 4 modifiers (at least 1 prefix and 1 suffix if available)
      plan = ["prefix", "suffix", undefined, undefined];
    }

    const addedList: RolledModifier[] = [];
    for (const targetSlot of plan) {
      const m = pickAndAddMod(next, targetSlot);
      if (m) addedList.push(m);
    }

    if (addedList.length === 0) {
      return fail(
        item,
        `[NO_ELIGIBLE_MODS] No eligible modifiers found for ${item.base.name} at ilvl ${item.ilvl}. Fix: Increase Item Level and try again.`
      );
    }

    return {
      success: true,
      item: next,
      message: `Upgraded to Rare "${next.customName}" with ${addedList.length} modifiers (${next.prefixes.length}P / ${next.suffixes.length}S).`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Regal / Greater / Perfect (+ Coronation Omens)
  // -------------------------------------------------------------------------
  if (
    currencyId === "regal" ||
    currencyId === "greater_regal" ||
    currencyId === "perfect_regal"
  ) {
    if (next.rarity !== "Magic") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Magic item (current: ${next.rarity}). Fix: ${next.rarity === "Normal" ? "Apply an Orb of Transmutation first." : "Item is already Rare — use Exalted, Chaos, or Perfect Essences instead."}`
      );
    }

    let forcedSlot: AffixType | undefined;
    if (hasOmen("sinistral_coronation")) {
      forcedSlot = "prefix";
      omensConsumed.push("sinistral_coronation");
    } else if (hasOmen("dextral_coronation")) {
      forcedSlot = "suffix";
      omensConsumed.push("dextral_coronation");
    }

    let homogeniseTags: ModTag[] | undefined;
    if (hasOmen("homogenising_coronation")) {
      const existingTags = getItemModTags(next);
      if (existingTags.length > 0) {
        homogeniseTags = existingTags;
        omensConsumed.push("homogenising_coronation");
      }
    }

    next.rarity = "Rare";
    next.customName = generateRareName(next.base.subClass);

    const added = pickAndAddMod(next, forcedSlot, {
      minIlvl,
      homogeniseTags,
    });
    if (!added) {
      return fail(
        item,
        homogeniseTags
          ? `[NO_HOMOGENISE_MATCH] No eligible ${forcedSlot ?? "affix"} modifiers share tags (${homogeniseTags.join(", ")}) with existing mods on ${item.base.name} (ilvl ${item.ilvl}). Fix: Disable Omen of Homogenising Coronation or use a standard Regal Orb.`
          : minIlvl
            ? `[NO_ELIGIBLE_MODS_ILVL] ${currency.name} requires modifiers of ilvl >= ${minIlvl}, but none match for ${item.base.name} (ilvl ${item.ilvl}). Fix: Raise Item Level to >= ${minIlvl} or use a lower-tier Regal Orb.`
            : `[NO_ELIGIBLE_MODS] No eligible ${forcedSlot ?? "affix"} modifiers remaining for ${item.base.name}. Fix: Disable slot-forcing Omens or raise Item Level.`
      );
    }

    return {
      success: true,
      item: next,
      message: `Upgraded to Rare "${next.customName}" and added T${added.tier} ${added.type}: "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Exalted / Greater / Perfect (+ Exaltation Omens)
  // -------------------------------------------------------------------------
  if (
    currencyId === "exalted" ||
    currencyId === "greater_exalted" ||
    currencyId === "perfect_exalted"
  ) {
    if (next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Rare item (current: ${next.rarity}). Fix: ${next.rarity === "Normal" ? "Use Orb of Alchemy (or Transmutation + Regal) to make the item Rare first." : "Use a Regal Orb or Normal Essence to upgrade from Magic to Rare first."}`
      );
    }

    let forcedSlot: AffixType | undefined;
    if (hasOmen("sinistral_exaltation")) {
      if (next.prefixes.length >= 3) {
        return fail(
          item,
          `[PREFIX_SLOTS_FULL] Cannot apply Omen of Sinistral Exaltation: Prefixes are already full (3/3P, ${next.suffixes.length}/3S). Fix: Disable Omen of Sinistral Exaltation to roll a suffix, or annul a prefix first.`
        );
      }
      forcedSlot = "prefix";
      omensConsumed.push("sinistral_exaltation");
    } else if (hasOmen("dextral_exaltation")) {
      if (next.suffixes.length >= 3) {
        return fail(
          item,
          `[SUFFIX_SLOTS_FULL] Cannot apply Omen of Dextral Exaltation: Suffixes are already full (${next.prefixes.length}/3P, 3/3S). Fix: Disable Omen of Dextral Exaltation to roll a prefix, or annul a suffix first.`
        );
      }
      forcedSlot = "suffix";
      omensConsumed.push("dextral_exaltation");
    } else if (next.prefixes.length >= 3 && next.suffixes.length >= 3) {
      return fail(
        item,
        `[SLOTS_FULL] Rare ${item.base.name} already has 6/6 modifiers (3P / 3S). Fix: Use an Orb of Annulment to free a slot, or a Chaos Orb / Perfect Essence to replace a modifier.`
      );
    }

    let homogeniseTags: ModTag[] | undefined;
    if (hasOmen("homogenising_exaltation")) {
      const existingTags = getItemModTags(next);
      if (existingTags.length > 0) {
        homogeniseTags = existingTags;
        omensConsumed.push("homogenising_exaltation");
      }
    }

    const count = hasOmen("greater_exaltation") ? 2 : 1;
    if (count === 2) {
      omensConsumed.push("greater_exaltation");
    }

    const addedList: RolledModifier[] = [];
    for (let i = 0; i < count; i++) {
      const m = pickAndAddMod(next, forcedSlot, {
        minIlvl,
        homogeniseTags,
      });
      if (m) addedList.push(m);
    }

    if (addedList.length === 0) {
      return fail(
        item,
        homogeniseTags
          ? `[NO_HOMOGENISE_MATCH] No eligible ${forcedSlot ?? "open-slot"} modifiers share tags (${homogeniseTags.join(", ")}) with existing affixes on ${item.base.name}. Fix: Disable Omen of Homogenising Exaltation or change slot constraints.`
          : minIlvl
            ? `[NO_ELIGIBLE_MODS_ILVL] ${currency.name} requires modifiers of ilvl >= ${minIlvl}, but none remain for ${item.base.name} (ilvl ${item.ilvl}, ${next.prefixes.length}P/${next.suffixes.length}S). Fix: Raise Item Level to >= ${minIlvl} or use a lower-tier Exalted Orb.`
            : `[NO_ELIGIBLE_MODS] No eligible modifiers remaining for open slot(s) on ${item.base.name}. Fix: Disable restrictive Omens or annul a conflicting mod group.`
      );
    }

    const summary = addedList
      .map((m) => `T${m.tier} ${m.type} "${formatModifierText(m.template, m.rolledValues)}"`)
      .join(" and ");

    return {
      success: true,
      item: next,
      message: `Exalted ${summary}.`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Chaos / Greater / Perfect (+ Whittling, Sinistral/Dextral Erasure)
  // -------------------------------------------------------------------------
  if (
    currencyId === "chaos" ||
    currencyId === "greater_chaos" ||
    currencyId === "perfect_chaos"
  ) {
    if (next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Rare item (current: ${next.rarity}). Fix: Upgrade the item to Rare with Alchemy or Regal first.`
      );
    }

    let removePool: { slot: AffixType; index: number; mod: RolledModifier }[] = [];
    if (hasOmen("sinistral_erasure")) {
      removePool = next.prefixes
        .map((mod, index) => ({ slot: "prefix" as AffixType, index, mod }))
        .filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_PREFIX] Omen of Sinistral Erasure found 0 non-fractured prefixes (current: ${next.prefixes.length}P, fractured locked). Fix: Disable Omen of Sinistral Erasure or Exalt a new prefix first.`
        );
      }
      omensConsumed.push("sinistral_erasure");
    } else if (hasOmen("dextral_erasure")) {
      removePool = next.suffixes
        .map((mod, index) => ({ slot: "suffix" as AffixType, index, mod }))
        .filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_SUFFIX] Omen of Dextral Erasure found 0 non-fractured suffixes (current: ${next.suffixes.length}S, fractured locked). Fix: Disable Omen of Dextral Erasure or Exalt a new suffix first.`
        );
      }
      omensConsumed.push("dextral_erasure");
    } else {
      removePool = [
        ...next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod })),
        ...next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod })),
      ].filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_MODS] No non-fractured modifiers exist on ${item.base.name} to replace with ${currency.name}. Fix: Apply an Exalted Orb first to add a modifier.`
        );
      }
    }

    let target: { slot: AffixType; index: number; mod: RolledModifier };
    if (hasOmen("whittling")) {
      omensConsumed.push("whittling");
      const lowestIlvl = Math.min(...removePool.map((e) => e.mod.ilvl));
      const lowestMatches = removePool.filter((e) => e.mod.ilvl === lowestIlvl);
      target = lowestMatches[Math.floor(Math.random() * lowestMatches.length)]!;
    } else {
      target = removePool[Math.floor(Math.random() * removePool.length)]!;
    }

    // Remove the selected modifier
    if (target.slot === "prefix") {
      next.prefixes.splice(target.index, 1);
    } else {
      next.suffixes.splice(target.index, 1);
    }

    // Add 1 new modifier in any open slot
    const added = pickAndAddMod(next, undefined, { minIlvl });
    if (!added) {
      return fail(
        item,
        minIlvl
          ? `[NO_ELIGIBLE_MODS_ILVL] ${currency.name} requires replacement modifiers of ilvl >= ${minIlvl}, but none exist for ${item.base.name} (ilvl ${item.ilvl}). Fix: Raise Item Level to >= ${minIlvl} or use a lower-tier Chaos Orb.`
          : `[NO_ELIGIBLE_MODS] No eligible replacement modifiers found for ${item.base.name}. Fix: Check Item Level or try a different base.`
      );
    }

    return {
      success: true,
      item: next,
      message: `Removed T${target.mod.tier} "${formatModifierText(target.mod.template, target.mod.rolledValues)}" and added T${added.tier} ${added.type} "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Annulment (+ Greater / Sinistral / Dextral Annulment, Omen of Light)
  // -------------------------------------------------------------------------
  if (currencyId === "annulment") {
    if (next.rarity !== "Magic" && next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] Orb of Annulment requires a Magic or Rare item (current: ${next.rarity}). Fix: Upgrade the Normal item with Transmutation or Alchemy first.`
      );
    }

    const useLight = hasOmen("light");
    const useSinistral = !useLight && hasOmen("sinistral_annulment");
    const useDextral = !useLight && hasOmen("dextral_annulment");
    const removeCount = hasOmen("greater_annulment") ? 2 : 1;

    const getRemovable = () => {
      let pool: { slot: AffixType; index: number; mod: RolledModifier }[] = [];
      if (useSinistral) {
        pool = next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod }));
      } else if (useDextral) {
        pool = next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod }));
      } else {
        pool = [
          ...next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod })),
          ...next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod })),
        ];
      }
      pool = pool.filter((e) => !e.mod.fractured);
      if (useLight) {
        pool = pool.filter((e) => Boolean(e.mod.desecrated));
      }
      return pool;
    };

    const initialPool = getRemovable();
    if (initialPool.length === 0) {
      if (useLight) {
        return fail(
          item,
          `[NO_DESECRATED_MOD] Omen of Light requires a non-fractured Desecrated modifier on the item (found 0). Fix: Disable Omen of Light to annul normal modifiers, or inscribe an Abyssal Bone first.`
        );
      }
      if (useSinistral) {
        return fail(
          item,
          `[NO_REMOVABLE_PREFIX] Omen of Sinistral Annulment found 0 non-fractured prefixes (${next.prefixes.length}P total). Fix: Disable Omen of Sinistral Annulment to target suffixes instead.`
        );
      }
      if (useDextral) {
        return fail(
          item,
          `[NO_REMOVABLE_SUFFIX] Omen of Dextral Annulment found 0 non-fractured suffixes (${next.suffixes.length}S total). Fix: Disable Omen of Dextral Annulment to target prefixes instead.`
        );
      }
      return fail(
        item,
        `[NO_REMOVABLE_MODS] No removable (non-fractured) modifiers left to annul (${next.prefixes.length}P / ${next.suffixes.length}S). Fix: Add modifiers with Augmentation or Exalted Orbs first.`
      );
    }

    if (useLight) omensConsumed.push("light");
    if (useSinistral) omensConsumed.push("sinistral_annulment");
    if (useDextral) omensConsumed.push("dextral_annulment");
    if (removeCount === 2) omensConsumed.push("greater_annulment");

    const removed: RolledModifier[] = [];
    for (let i = 0; i < removeCount; i++) {
      const pool = getRemovable();
      if (pool.length === 0) break;
      const pick = pool[Math.floor(Math.random() * pool.length)]!;
      if (pick.slot === "prefix") {
        next.prefixes.splice(pick.index, 1);
      } else {
        next.suffixes.splice(pick.index, 1);
      }
      removed.push(pick.mod);
    }

    if (next.rarity === "Magic") {
      next.customName = buildMagicName(next);
    }

    const removedDesc = removed
      .map((m) => `T${m.tier} "${formatModifierText(m.template, m.rolledValues)}"`)
      .join(" and ");

    return {
      success: true,
      item: next,
      message: `Annulled ${removedDesc}.`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Divine Orb (+ Omen of the Blessed)
  // -------------------------------------------------------------------------
  if (currencyId === "divine") {
    if (hasOmen("blessed")) {
      if (
        !next.implicitRolled ||
        next.implicitRolled.ranges.length === 0 ||
        !next.implicitRolled.ranges.some(([min, max]) => min !== max)
      ) {
        return fail(
          item,
          `[NO_ROLLABLE_IMPLICIT] Omen of the Blessed requires a base with a variable implicit range, but ${item.base.name} has ${next.implicitRolled ? "a fixed implicit value" : "no implicit modifier"}. Fix: Disable Omen of the Blessed to divine explicit modifiers instead.`
        );
      }
      omensConsumed.push("blessed");
      next.implicitRolled.rolledValues = rollValues(next.implicitRolled.ranges);
      return {
        success: true,
        item: next,
        message: `Rerolled implicit to "${formatModifierText(next.implicitRolled.template, next.implicitRolled.rolledValues)}".`,
        omensConsumed,
        costExaltEq: calcTotalCost(currencyId, omensConsumed),
      };
    }

    const rerollable = [...next.prefixes, ...next.suffixes].filter((m) => !m.fractured);
    if (rerollable.length === 0) {
      return fail(
        item,
        `[NO_DIVINABLE_MODS] Divine Orb requires at least 1 non-fractured explicit modifier (current: ${next.prefixes.length}P / ${next.suffixes.length}S). Fix: Add explicit modifiers before divining.`
      );
    }

    for (const m of next.prefixes) {
      if (!m.fractured) m.rolledValues = rollValues(m.ranges);
    }
    for (const m of next.suffixes) {
      if (!m.fractured) m.rolledValues = rollValues(m.ranges);
    }

    return {
      success: true,
      item: next,
      message: `Divined numeric values across ${rerollable.length} explicit modifier(s).`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Fracturing Orb
  // -------------------------------------------------------------------------
  if (currencyId === "fracturing") {
    if (next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] Fracturing Orb requires a Rare item with 4+ modifiers (current: ${next.rarity}). Fix: Upgrade the item to Rare first.`
      );
    }
    const allMods = [...next.prefixes, ...next.suffixes];
    if (allMods.length < 4) {
      return fail(
        item,
        `[INSUFFICIENT_MODS] Fracturing Orb requires at least 4 modifiers on a Rare item (current: ${allMods.length}/4 — ${next.prefixes.length}P/${next.suffixes.length}S). Fix: Apply Exalted Orbs until the item has at least 4 modifiers.`
      );
    }
    if (allMods.some((m) => m.fractured)) {
      return fail(
        item,
        `[ALREADY_FRACTURED] ${item.base.name} already has a Fractured modifier (max 1 per item). Fix: Continue crafting around your locked mod or use "Reset to Base" to start over.`
      );
    }

    const chosen = allMods[Math.floor(Math.random() * allMods.length)]!;
    chosen.fractured = true;

    return {
      success: true,
      item: next,
      message: `Fractured and locked T${chosen.tier} ${chosen.type}: "${formatModifierText(chosen.template, chosen.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Artificer's Orb
  // -------------------------------------------------------------------------
  if (currencyId === "artificer") {
    if (next.base.maxSockets <= 0) {
      return fail(
        item,
        `[NO_SOCKETS_ALLOWED] ${next.base.name} (${next.base.subClass}) cannot have Rune sockets (maxSockets: 0). Fix: Switch to a Weapon, Armour, or Focus base to socket Runes/Soul Cores.`
      );
    }
    if (next.sockets >= next.base.maxSockets) {
      return fail(
        item,
        `[MAX_SOCKETS_REACHED] ${next.base.name} already has maximum non-corrupted sockets (${next.sockets}/${next.base.maxSockets}). Fix: Socket Runes into existing slots, or finish with a Vaal Orb to gamble for +1 bonus socket.`
      );
    }
    next.sockets += 1;
    while (next.socketedRunes.length < next.sockets) {
      next.socketedRunes.push(null);
    }
    return {
      success: true,
      item: next,
      message: `Added a Rune socket (${next.sockets}/${next.base.maxSockets}).`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Quality Orb (+5% up to 20%)
  // -------------------------------------------------------------------------
  if (currencyId === "quality") {
    if (next.quality >= 20) {
      return fail(
        item,
        `[MAX_QUALITY] ${next.base.name} is already at maximum +20% Quality (current: +${next.quality}%). Fix: No further Quality orbs are needed.`
      );
    }
    next.quality = Math.min(20, next.quality + 5);
    return {
      success: true,
      item: next,
      message: `Improved Quality to +${next.quality}%.`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Vaal Orb (+ Omen of Corruption)
  // -------------------------------------------------------------------------
  if (currencyId === "vaal") {
    const guaranteedChange = hasOmen("corruption");
    if (guaranteedChange) {
      omensConsumed.push("corruption");
    }

    next.corrupted = true;
    type VaalOutcome = "enchant" | "socket" | "reroll" | "nothing";
    const outcomes: VaalOutcome[] = guaranteedChange
      ? ["enchant", "socket", "reroll"]
      : ["enchant", "socket", "reroll", "nothing"];

    let chosen = outcomes[Math.floor(Math.random() * outcomes.length)]!;

    // If bonus socket isn't possible on this base, redirect to enchant
    if (
      chosen === "socket" &&
      (next.base.maxSockets <= 0 || next.sockets >= next.base.maxSockets + 1)
    ) {
      chosen = "enchant";
    }

    if (chosen === "enchant") {
      const pool = VAAL_ENCHANTS[next.base.category] ?? VAAL_ENCHANTS.armour;
      const enchant = pool[Math.floor(Math.random() * pool.length)]!;
      next.enchant = enchant;
      return {
        success: true,
        item: next,
        message: `Vaal Corruption! Added Vaal Enchant: "${enchant}".`,
        omensConsumed,
        costExaltEq: calcTotalCost(currencyId, omensConsumed),
      };
    }

    if (chosen === "socket") {
      next.sockets += 1;
      while (next.socketedRunes.length < next.sockets) {
        next.socketedRunes.push(null);
      }
      return {
        success: true,
        item: next,
        message: `Vaal Corruption! Added an exceptional bonus socket (${next.sockets} total).`,
        omensConsumed,
        costExaltEq: calcTotalCost(currencyId, omensConsumed),
      };
    }

    if (chosen === "reroll") {
      const removable = [
        ...next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod })),
        ...next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod })),
      ].filter((e) => !e.mod.fractured);

      if (removable.length > 0 && next.rarity !== "Normal") {
        // Reroll 1-2 non-fractured modifiers
        const toMutate = Math.min(removable.length, Math.random() < 0.5 ? 1 : 2);
        for (let i = 0; i < toMutate; i++) {
          const currentRemovable = [
            ...next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod })),
            ...next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod })),
          ].filter((e) => !e.mod.fractured);
          if (currentRemovable.length === 0) break;
          const pick =
            currentRemovable[Math.floor(Math.random() * currentRemovable.length)]!;
          if (pick.slot === "prefix") next.prefixes.splice(pick.index, 1);
          else next.suffixes.splice(pick.index, 1);
          pickAndAddMod(next, pick.slot);
        }
        return {
          success: true,
          item: next,
          message: `Vaal Corruption! Mutated ${toMutate} modifier(s) unpredictably.`,
          omensConsumed,
          costExaltEq: calcTotalCost(currencyId, omensConsumed),
        };
      }

      // If Normal or all fractured, apply a Vaal enchant instead
      const pool = VAAL_ENCHANTS[next.base.category] ?? VAAL_ENCHANTS.armour;
      const enchant = pool[Math.floor(Math.random() * pool.length)]!;
      next.enchant = enchant;
      return {
        success: true,
        item: next,
        message: `Vaal Corruption! Added Vaal Enchant: "${enchant}".`,
        omensConsumed,
        costExaltEq: calcTotalCost(currencyId, omensConsumed),
      };
    }

    return {
      success: true,
      item: next,
      message: "Vaal Corruption! Item is now Corrupted with no other changes.",
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Perfect Essences (Rare -> remove 1 non-fractured, add guaranteed high-tier mod)
  // -------------------------------------------------------------------------
  if (currency.isPerfectEssence) {
    if (next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Rare item (current: ${next.rarity}). Fix: Upgrade the item to Rare with Alchemy, Regal, or a Normal Essence first.`
      );
    }

    let removePool: { slot: AffixType; index: number; mod: RolledModifier }[] = [];
    if (hasOmen("sinistral_crystallisation")) {
      removePool = next.prefixes
        .map((mod, index) => ({ slot: "prefix" as AffixType, index, mod }))
        .filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_PREFIX] Omen of Sinistral Crystallisation found 0 non-fractured prefixes to remove (${next.prefixes.length}P total). Fix: Disable Omen of Sinistral Crystallisation or Exalt a prefix first.`
        );
      }
      omensConsumed.push("sinistral_crystallisation");
    } else if (hasOmen("dextral_crystallisation")) {
      removePool = next.suffixes
        .map((mod, index) => ({ slot: "suffix" as AffixType, index, mod }))
        .filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_SUFFIX] Omen of Dextral Crystallisation found 0 non-fractured suffixes to remove (${next.suffixes.length}S total). Fix: Disable Omen of Dextral Crystallisation or Exalt a suffix first.`
        );
      }
      omensConsumed.push("dextral_crystallisation");
    } else {
      removePool = [
        ...next.prefixes.map((mod, index) => ({ slot: "prefix" as AffixType, index, mod })),
        ...next.suffixes.map((mod, index) => ({ slot: "suffix" as AffixType, index, mod })),
      ].filter((e) => !e.mod.fractured);
      if (removePool.length === 0) {
        return fail(
          item,
          `[NO_REMOVABLE_MODS] ${currency.name} must remove 1 non-fractured modifier, but none exist on ${item.base.name}. Fix: Exalt a modifier onto the item first.`
        );
      }
    }

    const removedEntry = removePool[Math.floor(Math.random() * removePool.length)]!;
    if (removedEntry.slot === "prefix") {
      next.prefixes.splice(removedEntry.index, 1);
    } else {
      next.suffixes.splice(removedEntry.index, 1);
    }

    const added = pickAndAddMod(next, undefined, {
      requiredTag: currency.essenceTag,
      forcedModId: currency.essenceModId,
      essence: true,
      preferHighTier: true,
    });

    if (!added) {
      return fail(
        item,
        `[NO_ELIGIBLE_ESSENCE_MOD] No eligible "${currency.essenceTag ?? "essence"}" modifier can roll into the open slot on ${item.base.name} (${item.base.subClass}, ilvl ${item.ilvl}) or its mod group is already present. Fix: Choose an Essence matching ${item.base.subClass} modifiers, or free the matching slot/group first.`
      );
    }

    return {
      success: true,
      item: next,
      message: `Removed T${removedEntry.mod.tier} "${formatModifierText(removedEntry.mod.template, removedEntry.mod.rolledValues)}" and infused Essence T${added.tier} ${added.type}: "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Normal Essences (Magic -> Rare adding guaranteed mod matching essenceTag)
  // -------------------------------------------------------------------------
  if (currency.essenceTag || currency.essenceModId) {
    if (next.rarity !== "Magic") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} upgrades a Magic item to Rare (current: ${next.rarity}). Fix: ${next.rarity === "Normal" ? "Apply an Orb of Transmutation first to make the item Magic." : "Item is already Rare — use a Perfect Essence or Chaos/Exalted Orb instead."}`
      );
    }

    next.rarity = "Rare";
    next.customName = generateRareName(next.base.subClass);

    const added = pickAndAddMod(next, undefined, {
      requiredTag: currency.essenceTag,
      forcedModId: currency.essenceModId,
      essence: true,
    });

    if (!added) {
      return fail(
        item,
        `[NO_ELIGIBLE_ESSENCE_MOD] No eligible "${currency.essenceTag ?? "essence"}" modifier can roll on ${item.base.name} (${item.base.subClass}, ilvl ${item.ilvl}) or that mod group is already on the item. Fix: Pick an Essence whose tag matches ${item.base.subClass} mods, or use a Regal Orb.`
      );
    }

    return {
      success: true,
      item: next,
      message: `Upgraded to Rare "${next.customName}" with guaranteed ${currency.essenceTag ?? "essence"} T${added.tier} ${added.type}: "${formatModifierText(added.template, added.rolledValues)}".`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  // -------------------------------------------------------------------------
  // Abyssal Bones (Preserved Jawbone / Rib / Collarbone)
  // -------------------------------------------------------------------------
  if (
    currencyId === "preserved_jawbone" ||
    currencyId === "preserved_rib" ||
    currencyId === "preserved_collarbone"
  ) {
    if (
      currency.desecrateCategories &&
      !currency.desecrateCategories.includes(next.base.category)
    ) {
      const recommendedBone =
        next.base.category === "weapon" || next.base.category === "offhand"
          ? "Preserved Jawbone (Weapon/Quiver)"
          : next.base.category === "armour"
            ? "Preserved Rib (Armour)"
            : "Preserved Collarbone (Jewellery)";
      return fail(
        item,
        `[INVALID_BONE_CATEGORY] ${currency.name} only works on ${currency.desecrateCategories.join(" / ")} items (current: ${next.base.name} is "${next.base.category}"). Fix: Use ${recommendedBone} instead.`
      );
    }
    if (next.rarity !== "Rare") {
      return fail(
        item,
        `[INVALID_RARITY] ${currency.name} requires a Rare item (current: ${next.rarity}). Fix: Upgrade ${next.base.name} to Rare with Alchemy or Regal first.`
      );
    }
    if ([...next.prefixes, ...next.suffixes].some((m) => m.desecrated)) {
      return fail(
        item,
        `[ALREADY_DESECRATED] ${next.base.name} already has a Desecrated modifier (max 1 per item). Fix: Enable Omen of Light and apply an Orb of Annulment to remove the existing Desecrated modifier first.`
      );
    }

    let slot: AffixType | null = null;
    if (hasOmen("sinistral_necromancy")) {
      if (next.prefixes.length >= 3) {
        return fail(
          item,
          `[PREFIX_SLOTS_FULL] Omen of Sinistral Necromancy requires an open prefix slot (current: 3/3P, ${next.suffixes.length}/3S). Fix: Disable Omen of Sinistral Necromancy to desecrate a suffix, or annul a prefix first.`
        );
      }
      slot = "prefix";
      omensConsumed.push("sinistral_necromancy");
    } else if (hasOmen("dextral_necromancy")) {
      if (next.suffixes.length >= 3) {
        return fail(
          item,
          `[SUFFIX_SLOTS_FULL] Omen of Dextral Necromancy requires an open suffix slot (current: ${next.prefixes.length}/3P, 3/3S). Fix: Disable Omen of Dextral Necromancy to desecrate a prefix, or annul a suffix first.`
        );
      }
      slot = "suffix";
      omensConsumed.push("dextral_necromancy");
    } else {
      const openSlots: AffixType[] = [];
      if (next.prefixes.length < 3) openSlots.push("prefix");
      if (next.suffixes.length < 3) openSlots.push("suffix");
      if (openSlots.length === 0) {
        return fail(
          item,
          `[SLOTS_FULL] ${next.base.name} has 6/6 modifiers (3P / 3S) and no open slot for ${currency.name}. Fix: Apply an Orb of Annulment to open a prefix or suffix slot first.`
        );
      }
      slot = openSlots[Math.floor(Math.random() * openSlots.length)]!;
    }

    const rerollsLeft = hasOmen("abyssal_echoes") ? 1 : 0;
    if (rerollsLeft > 0) {
      omensConsumed.push("abyssal_echoes");
    }

    const options = rollDesecratedOptions(next, slot);
    if (options.length === 0) {
      return fail(
        item,
        `[NO_DESECRATED_POOL] No eligible Desecrated ${slot} modifiers found for ${next.base.name} (ilvl ${next.ilvl}). Fix: Raise Item Level or try desecrating the opposite affix slot.`
      );
    }

    next.unrevealedDesecrated = {
      slot,
      options,
      rerollsLeft,
      boneName: currency.name,
    };

    return {
      success: true,
      item: next,
      message: `Inscribed ${currency.name} (${slot}). Choose 1 of ${options.length} Desecrated modifiers at the Well of Souls${rerollsLeft > 0 ? " (1 Abyssal Echoes reroll available)" : ""}.`,
      omensConsumed,
      costExaltEq: calcTotalCost(currencyId, omensConsumed),
    };
  }

  return fail(
    item,
    `[UNSUPPORTED_CURRENCY] Unsupported currency action "${currencyId}". Fix: Choose a supported PoE 2 currency from the workbench.`
  );
}

export function revealDesecratedChoice(
  item: CraftedItem,
  choiceIndex: number
): CraftResult {
  if (!item.unrevealedDesecrated) {
    return fail(
      item,
      `[NO_PENDING_DESECRATION] No unrevealed Desecrated modifier is pending on ${item.base.name}. Fix: Apply an Abyssal Bone (Preserved Jawbone, Rib, or Collarbone) to a Rare item with an open affix slot first.`
    );
  }
  const { options, boneName } = item.unrevealedDesecrated;
  if (choiceIndex < 0 || choiceIndex >= options.length) {
    return fail(
      item,
      `[INVALID_CHOICE_INDEX] Choice index ${choiceIndex} is out of range (valid: 0–${options.length - 1}). Fix: Select one of the displayed Well of Souls modifier options.`
    );
  }

  const next = cloneItem(item);
  const chosen = cloneModifier(options[choiceIndex]!);
  chosen.desecrated = true;
  addRolledMod(next, chosen);
  next.unrevealedDesecrated = undefined;

  return {
    success: true,
    item: next,
    message: `Revealed ${boneName} ${chosen.type}: "${formatModifierText(chosen.template, chosen.rolledValues)}".`,
    omensConsumed: [],
    costExaltEq: 0,
  };
}

export function rerollDesecratedChoices(item: CraftedItem): CraftResult {
  if (!item.unrevealedDesecrated) {
    return fail(
      item,
      `[NO_PENDING_DESECRATION] No pending Well of Souls choices to reroll. Fix: Apply an Abyssal Bone with Omen of Abyssal Echoes active first.`
    );
  }
  if (item.unrevealedDesecrated.rerollsLeft <= 0) {
    return fail(
      item,
      `[NO_REROLLS_LEFT] 0 Abyssal Echoes rerolls remaining for ${item.unrevealedDesecrated.boneName}. Fix: Select one of the current ${item.unrevealedDesecrated.options.length} choices (you can later remove it with Annulment + Omen of Light).`
    );
  }

  const next = cloneItem(item);
  const prev = next.unrevealedDesecrated!;
  const excludeIds = new Set(prev.options.map((o) => o.modId));
  const freshOptions = rollDesecratedOptions(next, prev.slot, excludeIds);

  if (freshOptions.length === 0) {
    return fail(item, "Could not generate alternate Desecrated choices.");
  }

  next.unrevealedDesecrated = {
    ...prev,
    options: freshOptions,
    rerollsLeft: prev.rerollsLeft - 1,
  };

  return {
    success: true,
    item: next,
    message: `Omen of Abyssal Echoes rerolled ${freshOptions.length} new Desecrated ${prev.slot} choices.`,
    omensConsumed: [],
    costExaltEq: 0,
  };
}

export function socketRune(
  item: CraftedItem,
  socketIndex: number,
  rune: RuneItem | null
): CraftedItem {
  const next = cloneItem(item);
  if (socketIndex < 0 || socketIndex >= next.sockets) {
    return next;
  }
  while (next.socketedRunes.length < next.sockets) {
    next.socketedRunes.push(null);
  }
  next.socketedRunes[socketIndex] = rune ? { ...rune } : null;
  return next;
}

export function calculateModOdds(
  base: BaseItem,
  ilvl: number,
  targetModId: string,
  existingModGroups: string[],
  slotFilter?: AffixType
): {
  modChancePct: number;
  t1ChancePct: number;
  expectedAttempts: number;
  totalWeight: number;
  modWeight: number;
  t1Weight: number;
} {
  const isDesecratedTarget = DESECRATED_MOD_POOL.some((m) => m.id === targetModId);
  const pool = isDesecratedTarget ? DESECRATED_MOD_POOL : MOD_POOL;
  const blockedGroups = new Set(existingModGroups);

  let totalWeight = 0;
  let modWeight = 0;
  let t1Weight = 0;

  for (const mod of pool) {
    if (!mod.applicableTo.includes(base.subClass)) continue;
    if (slotFilter && mod.type !== slotFilter) continue;
    if (blockedGroups.has(mod.group)) continue;

    for (const tier of mod.tiers) {
      if (tier.ilvl > ilvl) continue;
      totalWeight += tier.weight;
      if (mod.id === targetModId) {
        modWeight += tier.weight;
        if (tier.tier === 1) {
          t1Weight += tier.weight;
        }
      }
    }
  }

  const modChancePct =
    totalWeight > 0 ? Number(((modWeight / totalWeight) * 100).toFixed(3)) : 0;
  const t1ChancePct =
    totalWeight > 0 ? Number(((t1Weight / totalWeight) * 100).toFixed(3)) : 0;
  const expectedAttempts =
    modWeight > 0 ? Number((totalWeight / modWeight).toFixed(1)) : 0;

  return {
    modChancePct,
    t1ChancePct,
    expectedAttempts,
    totalWeight,
    modWeight,
    t1Weight,
  };
}

// ---------------------------------------------------------------------------
// Item Summary / Stat Computation
// ---------------------------------------------------------------------------

function parseRangeStat(raw?: string): [number, number] | null {
  if (!raw) return null;
  const m = raw.match(/(\d+(?:\.\d+)?)\s*[–\-]\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return [parseFloat(m[1]!), parseFloat(m[2]!)];
}

function parseSingleNumber(raw?: string): number {
  if (!raw) return 0;
  const m = raw.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]!) : 0;
}

export function computeItemSummary(
  item: CraftedItem
): { label: string; value: string }[] {
  const allLines: string[] = [];
  if (item.implicitRolled) {
    allLines.push(
      formatModifierText(item.implicitRolled.template, item.implicitRolled.rolledValues)
    );
  }
  if (item.enchant) {
    allLines.push(item.enchant);
  }
  for (const m of [...item.prefixes, ...item.suffixes]) {
    allLines.push(formatModifierText(m.template, m.rolledValues));
  }
  for (const rune of item.socketedRunes) {
    if (!rune) continue;
    allLines.push(
      item.base.category === "weapon" ? rune.weaponEffect : rune.armourEffect
    );
  }

  // Weapon summary
  if (item.base.category === "weapon") {
    const basePhys = parseRangeStat(item.base.stats["Physical Damage"]);
    const baseAps = parseSingleNumber(item.base.stats["Attacks per Second"]);
    const baseCrit = parseSingleNumber(item.base.stats["Critical Hit Chance"]);

    if (basePhys && baseAps > 0) {
      let flatPhysMin = 0;
      let flatPhysMax = 0;
      let incPhys = 0;
      let eleMin = 0;
      let eleMax = 0;
      let incAps = 0;
      let flatCrit = 0;
      let incCrit = 0;

      for (const line of allLines) {
        const lower = line.toLowerCase();
        const addDmg = lower.match(
          /adds\s+(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)\s+(physical|fire|cold|lightning|chaos)\s+damage/
        );
        if (addDmg) {
          const lo = parseFloat(addDmg[1]!);
          const hi = parseFloat(addDmg[2]!);
          if (addDmg[3] === "physical") {
            flatPhysMin += lo;
            flatPhysMax += hi;
          } else {
            eleMin += lo;
            eleMax += hi;
          }
          continue;
        }

        const physPct = lower.match(/(\d+(?:\.\d+)?)%\s+increased\s+physical\s+damage/);
        if (physPct) {
          incPhys += parseFloat(physPct[1]!);
        }

        const apsPct = lower.match(/(\d+(?:\.\d+)?)%\s+increased\s+attack\s+speed/);
        if (apsPct) {
          incAps += parseFloat(apsPct[1]!);
        }

        const flatCritMatch = lower.match(
          /\+(\d+(?:\.\d+)?)%\s+to\s+critical\s+(?:hit\s+)?chance/
        );
        if (flatCritMatch) {
          flatCrit += parseFloat(flatCritMatch[1]!);
        }

        const incCritMatch = lower.match(
          /(\d+(?:\.\d+)?)%\s+increased\s+critical\s+(?:hit\s+)?chance/
        );
        if (incCritMatch) {
          incCrit += parseFloat(incCritMatch[1]!);
        }
      }

      const finalAps = baseAps * (1 + incAps / 100);
      const physMult = (1 + incPhys / 100) * (1 + item.quality / 100);
      const minPhys = (basePhys[0] + flatPhysMin) * physMult;
      const maxPhys = (basePhys[1] + flatPhysMax) * physMult;
      const pDps = ((minPhys + maxPhys) / 2) * finalAps;
      const eDps = ((eleMin + eleMax) / 2) * finalAps;
      const totalDps = pDps + eDps;
      const finalCrit = (baseCrit + flatCrit) * (1 + incCrit / 100);

      const summary: { label: string; value: string }[] = [
        { label: "Total DPS", value: totalDps.toFixed(1) },
        { label: "pDPS", value: pDps.toFixed(1) },
      ];
      if (eDps > 0) {
        summary.push({ label: "eDPS", value: eDps.toFixed(1) });
      }
      summary.push({ label: "APS", value: finalAps.toFixed(2) });
      summary.push({ label: "Crit", value: `${finalCrit.toFixed(2)}%` });
      return summary;
    }

    // Caster weapon (e.g. Wand)
    let spellDmg = 0;
    let castSpeed = 0;
    let skillLevels = 0;
    let extraDmg = 0;

    for (const line of allLines) {
      const lower = line.toLowerCase();
      const spellM = lower.match(
        /(\d+(?:\.\d+)?)%\s+increased\s+(?:spell|fire|cold|lightning|chaos)\s+damage/
      );
      if (spellM) spellDmg += parseFloat(spellM[1]!);

      const castM = lower.match(/(\d+(?:\.\d+)?)%\s+increased\s+cast\s+speed/);
      if (castM) castSpeed += parseFloat(castM[1]!);

      const lvlM = lower.match(/\+(\d+)\s+to\s+level\s+of\s+all/);
      if (lvlM) skillLevels += parseInt(lvlM[1]!, 10);

      const extraM = lower.match(/gain\s+(\d+(?:\.\d+)?)%\s+of\s+damage\s+as\s+extra/);
      if (extraM) extraDmg += parseFloat(extraM[1]!);
    }

    const casterSummary: { label: string; value: string }[] = [
      { label: "Spell Dmg", value: `+${Math.round(spellDmg)}%` },
      { label: "Cast Speed", value: `+${Math.round(castSpeed)}%` },
    ];
    if (skillLevels > 0) {
      casterSummary.push({ label: "Skill Levels", value: `+${skillLevels}` });
    }
    if (extraDmg > 0) {
      casterSummary.push({ label: "Extra Dmg", value: `+${Math.round(extraDmg)}%` });
    }
    casterSummary.push({
      label: "Affixes",
      value: `${item.prefixes.length}P / ${item.suffixes.length}S`,
    });
    return casterSummary;
  }

  // Armour / Offhand / Jewellery summary
  const baseArmour = parseSingleNumber(item.base.stats["Armour"]);
  const baseEvasion = parseSingleNumber(
    item.base.stats["Evasion Rating"] ?? item.base.stats["Evasion"]
  );
  const baseEs = parseSingleNumber(item.base.stats["Energy Shield"]);

  let flatArmour = 0;
  let incArmour = 0;
  let flatEv = 0;
  let incEv = 0;
  let flatEs = 0;
  let incEs = 0;
  let life = 0;
  let spirit = 0;
  let totalRes = 0;
  let moveSpeed = 0;

  for (const line of allLines) {
    const lower = line.toLowerCase();

    const fArm = lower.match(/\+(\d+)\s+to\s+armour/);
    if (fArm) flatArmour += parseInt(fArm[1]!, 10);
    const iArm = lower.match(/(\d+)%\s+increased\s+armour/);
    if (iArm) incArmour += parseInt(iArm[1]!, 10);

    const fEv = lower.match(/\+(\d+)\s+to\s+evasion/);
    if (fEv) flatEv += parseInt(fEv[1]!, 10);
    const iEv = lower.match(/(\d+)%\s+increased\s+(?:armour,\s*)?evasion/);
    if (iEv) incEv += parseInt(iEv[1]!, 10);

    const fEs = lower.match(/\+(\d+)\s+to\s+(?:maximum\s+)?energy\s+shield/);
    if (fEs) flatEs += parseInt(fEs[1]!, 10);
    const iEs = lower.match(/(\d+)%\s+increased\s+(?:[\w,\s]+and\s+)?energy\s+shield/);
    if (iEs) incEs += parseInt(iEs[1]!, 10);

    const lifeM = lower.match(/\+(\d+)\s+to\s+maximum\s+life/);
    if (lifeM) life += parseInt(lifeM[1]!, 10);

    const spiritM = lower.match(/\+(\d+)\s+to\s+spirit/);
    if (spiritM) spirit += parseInt(spiritM[1]!, 10);

    const allResM = lower.match(/\+(\d+)%\s+to\s+all\s+elemental\s+resistances/);
    if (allResM) {
      totalRes += parseInt(allResM[1]!, 10) * 3;
    } else {
      const resM = lower.match(
        /\+(\d+)%\s+to\s+(?:fire|cold|lightning|chaos)\s+resistance/
      );
      if (resM) totalRes += parseInt(resM[1]!, 10);
    }

    const msM = lower.match(/(\d+)%\s+increased\s+movement\s+speed/);
    if (msM) moveSpeed += parseInt(msM[1]!, 10);
  }

  const qualMult = 1 + item.quality / 100;
  const totalArmour = Math.round((baseArmour + flatArmour) * (1 + incArmour / 100) * qualMult);
  const totalEv = Math.round((baseEvasion + flatEv) * (1 + incEv / 100) * qualMult);
  const totalEs = Math.round((baseEs + flatEs) * (1 + incEs / 100) * qualMult);

  const summary: { label: string; value: string }[] = [];
  if (totalArmour > 0) summary.push({ label: "Armour", value: String(totalArmour) });
  if (totalEv > 0) summary.push({ label: "Evasion", value: String(totalEv) });
  if (totalEs > 0) summary.push({ label: "Energy Shield", value: String(totalEs) });
  if (life > 0) summary.push({ label: "Life", value: `+${life}` });
  if (spirit > 0) summary.push({ label: "Spirit", value: `+${spirit}` });
  if (moveSpeed > 0) summary.push({ label: "Move Speed", value: `+${moveSpeed}%` });
  if (totalRes > 0) summary.push({ label: "Total Res", value: `${totalRes}%` });

  if (summary.length === 0) {
    summary.push({
      label: "Affixes",
      value: `${item.prefixes.length}P / ${item.suffixes.length}S`,
    });
    summary.push({ label: "Item Level", value: String(item.ilvl) });
  }

  return summary.slice(0, 5);
}
