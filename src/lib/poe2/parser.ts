import type {
  AffixType,
  AnointNotable,
  BaseItem,
  CatalystQuality,
  CatalystType,
  CraftedItem,
  ForgemarkEntry,
  ItemCategory,
  ItemRarity,
  ItemSubClass,
  ModDefinition,
  ModTag,
  ModTier,
  RolledModifier,
  RuneItem,
} from "./types";
import { BASE_ITEMS, RUNES } from "./bases";
import { MOD_POOL, DESECRATED_MOD_POOL } from "./mods";
import { formatModifierText } from "./engine";

// ---------------------------------------------------------------------------
// Item Class <-> SubClass mappings (All 34 PoE 2 1.0 classes)
// ---------------------------------------------------------------------------

const SUBCLASS_TO_ITEM_CLASS: Record<ItemSubClass, string> = {
  // One-Handed Weapons
  Claw: "Claws",
  Dagger: "Daggers",
  Wand: "Wands",
  "One Hand Sword": "One Hand Swords",
  "One Hand Axe": "One Hand Axes",
  "One Hand Mace": "One Hand Maces",
  Sceptre: "Sceptres",
  Spear: "Spears",
  Flail: "Flails",
  // Two-Handed Weapons
  Bow: "Bows",
  Staff: "Staves",
  "Two Hand Sword": "Two Hand Swords",
  "Two Hand Axe": "Two Hand Axes",
  "Two Hand Mace": "Two Hand Maces",
  Quarterstaff: "Quarterstaves",
  Crossbow: "Crossbows",
  Trap: "Traps",
  Talisman: "Talismans",
  // Off-hand
  Quiver: "Quivers",
  "Tower Shield": "Tower Shields",
  Targe: "Targes",
  Buckler: "Bucklers",
  "Crest Shield": "Crest Shields",
  Focus: "Foci",
  // Armour
  "Body Armour": "Body Armours",
  Helmet: "Helmets",
  Gloves: "Gloves",
  Boots: "Boots",
  // Jewellery
  Ring: "Rings",
  Amulet: "Amulets",
  Belt: "Belts",
  // Endgame / Jewels
  Jewel: "Jewels",
  Waystone: "Waystones",
  Tablet: "Tablets",
};

function inferSubClassFromItemClass(rawClass?: string): {
  subClass: ItemSubClass;
  category: ItemCategory;
  maxSockets: number;
} {
  const c = (rawClass ?? "").toLowerCase();
  // Two-handed & specific weapons first
  if (c.includes("crossbow")) return { subClass: "Crossbow", category: "weapon", maxSockets: 2 };
  if (c.includes("bow")) return { subClass: "Bow", category: "weapon", maxSockets: 2 };
  if (c.includes("quarterstaff") || c.includes("quarterstaves")) {
    return { subClass: "Quarterstaff", category: "weapon", maxSockets: 2 };
  }
  if (c.includes("staff") || c.includes("staves")) {
    return { subClass: "Staff", category: "weapon", maxSockets: 2 };
  }
  if (c.includes("two hand sword")) return { subClass: "Two Hand Sword", category: "weapon", maxSockets: 2 };
  if (c.includes("two hand axe")) return { subClass: "Two Hand Axe", category: "weapon", maxSockets: 2 };
  if (c.includes("two hand mace")) return { subClass: "Two Hand Mace", category: "weapon", maxSockets: 2 };
  if (c.includes("claw")) return { subClass: "Claw", category: "weapon", maxSockets: 1 };
  if (c.includes("dagger")) return { subClass: "Dagger", category: "weapon", maxSockets: 1 };
  if (c.includes("wand")) return { subClass: "Wand", category: "weapon", maxSockets: 1 };
  if (c.includes("sceptre")) return { subClass: "Sceptre", category: "weapon", maxSockets: 1 };
  if (c.includes("spear")) return { subClass: "Spear", category: "weapon", maxSockets: 1 };
  if (c.includes("flail")) return { subClass: "Flail", category: "weapon", maxSockets: 1 };
  if (c.includes("sword")) return { subClass: "One Hand Sword", category: "weapon", maxSockets: 1 };
  if (c.includes("axe")) return { subClass: "One Hand Axe", category: "weapon", maxSockets: 1 };
  if (c.includes("mace")) return { subClass: "One Hand Mace", category: "weapon", maxSockets: 1 };
  if (c.includes("trap")) return { subClass: "Trap", category: "weapon", maxSockets: 1 };
  if (c.includes("talisman")) return { subClass: "Talisman", category: "weapon", maxSockets: 1 };
  // Off-hand
  if (c.includes("quiver")) return { subClass: "Quiver", category: "offhand", maxSockets: 0 };
  if (c.includes("tower shield")) return { subClass: "Tower Shield", category: "offhand", maxSockets: 1 };
  if (c.includes("crest shield")) return { subClass: "Crest Shield", category: "offhand", maxSockets: 1 };
  if (c.includes("targe")) return { subClass: "Targe", category: "offhand", maxSockets: 1 };
  if (c.includes("buckler")) return { subClass: "Buckler", category: "offhand", maxSockets: 1 };
  if (c.includes("shield")) return { subClass: "Tower Shield", category: "offhand", maxSockets: 1 };
  if (c.includes("foci") || c.includes("focus")) {
    return { subClass: "Focus", category: "offhand", maxSockets: 1 };
  }
  // Armour
  if (c.includes("body armour")) return { subClass: "Body Armour", category: "armour", maxSockets: 2 };
  if (c.includes("helmet")) return { subClass: "Helmet", category: "armour", maxSockets: 1 };
  if (c.includes("glove")) return { subClass: "Gloves", category: "armour", maxSockets: 1 };
  if (c.includes("boot")) return { subClass: "Boots", category: "armour", maxSockets: 1 };
  // Jewellery
  if (c.includes("ring")) return { subClass: "Ring", category: "jewellery", maxSockets: 0 };
  if (c.includes("amulet")) return { subClass: "Amulet", category: "jewellery", maxSockets: 0 };
  if (c.includes("belt")) return { subClass: "Belt", category: "jewellery", maxSockets: 0 };
  // Endgame / Jewels
  if (c.includes("jewel")) return { subClass: "Jewel", category: "jewel", maxSockets: 0 };
  if (c.includes("waystone")) return { subClass: "Waystone", category: "waystone", maxSockets: 0 };
  if (c.includes("tablet")) return { subClass: "Tablet", category: "tablet", maxSockets: 0 };

  return { subClass: "Body Armour", category: "armour", maxSockets: 2 };
}

// ---------------------------------------------------------------------------
// Catalyst label resolver
// ---------------------------------------------------------------------------

const CATALYST_LOOKUP: {
  match: RegExp;
  type: CatalystType;
  name: string;
  tag: ModTag;
}[] = [
  { match: /flesh|life/i, type: "flesh", name: "Flesh Catalyst", tag: "life" },
  { match: /neural|mana/i, type: "neural", name: "Neural Catalyst", tag: "mana" },
  { match: /carapace|defen[cs]e/i, type: "carapace", name: "Carapace Catalyst", tag: "defence" },
  { match: /uul[-\s]?netol|physical/i, type: "uul_netol", name: "Uul-Netol's Catalyst", tag: "physical" },
  { match: /xoph|fire/i, type: "xoph", name: "Xoph's Catalyst", tag: "fire" },
  { match: /tul|cold/i, type: "tul", name: "Tul's Catalyst", tag: "cold" },
  { match: /esh|lightning/i, type: "esh", name: "Esh's Catalyst", tag: "lightning" },
  { match: /chayula|chaos/i, type: "chayula", name: "Chayula's Catalyst", tag: "chaos" },
  { match: /reaver|attack/i, type: "reaver", name: "Reaver Catalyst", tag: "attack" },
  { match: /sibilant|caster|spell/i, type: "sibilant", name: "Sibilant Catalyst", tag: "caster" },
  { match: /skittering|speed/i, type: "skittering", name: "Skittering Catalyst", tag: "speed" },
  { match: /adaptive|attribute/i, type: "adaptive", name: "Adaptive Catalyst", tag: "attribute" },
  { match: /necrotic|minion/i, type: "necrotic", name: "Necrotic Catalyst", tag: "minion" },
];

function resolveCatalystFromLabel(
  label: string,
  quality: number,
  maxQuality: number
): CatalystQuality {
  for (const entry of CATALYST_LOOKUP) {
    if (entry.match.test(label)) {
      return {
        type: entry.type,
        name: entry.name,
        tag: entry.tag,
        quality: Math.min(maxQuality, quality),
        maxQuality,
      };
    }
  }
  return {
    type: "flesh",
    name: label.trim() || "Flesh Catalyst",
    tag: "life",
    quality: Math.min(maxQuality, quality),
    maxQuality,
  };
}

// ---------------------------------------------------------------------------
// Template matching helpers
// ---------------------------------------------------------------------------

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTemplateRegex(template: string): RegExp {
  const escaped = escapeRegex(template.trim());
  // Replace '#' placeholders with a number capture group
  const pattern = escaped
    .replace(/#/g, "([+-]?\\d+(?:\\.\\d+)?)")
    .replace(/\s+/g, "\\s+");
  return new RegExp(`^${pattern}$`, "i");
}

function pickBestTier(mod: ModDefinition, values: number[]): ModTier {
  // Prefer a tier whose ranges contain all rolled values
  for (const tier of mod.tiers) {
    if (tier.values.length !== values.length) continue;
    const fits = tier.values.every(([min, max], idx) => {
      const v = values[idx]!;
      return v >= Math.min(min, max) && v <= Math.max(min, max);
    });
    if (fits) return tier;
  }

  // Otherwise pick tier with smallest distance to range midpoints
  let best = mod.tiers[0]!;
  let bestDist = Infinity;
  for (const tier of mod.tiers) {
    let dist = 0;
    for (let i = 0; i < values.length; i++) {
      const range = tier.values[i];
      if (!range) {
        dist += 1000;
        continue;
      }
      const mid = (range[0] + range[1]) / 2;
      dist += Math.abs(values[i]! - mid);
    }
    if (dist < bestDist) {
      bestDist = dist;
      best = tier;
    }
  }
  return best;
}

function matchModifierFromPool(
  cleanLine: string,
  subClass: ItemSubClass,
  preferDesecrated: boolean,
  extraMods?: ModDefinition[],
  extraDesecratedMods?: ModDefinition[]
): { mod: ModDefinition; tier: ModTier; values: number[] } | null {
  const regularPools: ModDefinition[][] = [];
  const desecratedPools: ModDefinition[][] = [];

  if (extraMods && extraMods.length > 0) regularPools.push(extraMods);
  regularPools.push(MOD_POOL);

  if (extraDesecratedMods && extraDesecratedMods.length > 0) {
    desecratedPools.push(extraDesecratedMods);
  }
  desecratedPools.push(DESECRATED_MOD_POOL);

  const orderedPools = preferDesecrated
    ? [...desecratedPools, ...regularPools]
    : [...regularPools, ...desecratedPools];

  // First pass: mods applicable to this subClass; second pass: any mod in pool
  for (const requireSubClass of [true, false]) {
    for (const pool of orderedPools) {
      for (const mod of pool) {
        if (requireSubClass && !mod.applicableTo.includes(subClass)) continue;
        const rx = buildTemplateRegex(mod.template);
        const match = cleanLine.match(rx);
        if (match) {
          const values = match.slice(1).map((v) => parseFloat(v));
          const tier = pickBestTier(mod, values);
          return { mod, tier, values };
        }
      }
    }
  }

  return null;
}

function inferTagsFromText(text: string): ModTag[] {
  const lower = text.toLowerCase();
  const tags: ModTag[] = [];
  if (lower.includes("life")) tags.push("life");
  if (lower.includes("mana")) tags.push("mana");
  if (lower.includes("armour")) tags.push("armour", "defence");
  if (lower.includes("evasion")) tags.push("evasion", "defence");
  if (lower.includes("energy shield")) tags.push("energy_shield", "defence");
  if (lower.includes("physical")) tags.push("physical");
  if (lower.includes("fire")) tags.push("fire", "elemental");
  if (lower.includes("cold")) tags.push("cold", "elemental");
  if (lower.includes("lightning")) tags.push("lightning", "elemental");
  if (lower.includes("chaos")) tags.push("chaos");
  if (lower.includes("resistance")) tags.push("resistance");
  if (lower.includes("attack")) tags.push("attack");
  if (lower.includes("spell") || lower.includes("cast")) tags.push("caster");
  if (lower.includes("speed")) tags.push("speed");
  if (lower.includes("critical")) tags.push("critical");
  if (
    lower.includes("strength") ||
    lower.includes("dexterity") ||
    lower.includes("intelligence") ||
    lower.includes("attribute")
  ) {
    tags.push("attribute");
  }
  if (lower.includes("level of")) tags.push("gem");
  if (lower.includes("spirit")) tags.push("spirit");
  if (lower.includes("minion")) tags.push("minion");
  return Array.from(new Set(tags));
}

function inferAffixTypeFromText(
  text: string,
  prefixesCount: number,
  suffixesCount: number
): AffixType {
  const lower = text.toLowerCase();
  const looksLikeSuffix =
    lower.includes("resistance") ||
    lower.includes("attack speed") ||
    lower.includes("cast speed") ||
    lower.includes("critical") ||
    lower.includes("strength") ||
    lower.includes("dexterity") ||
    lower.includes("intelligence") ||
    lower.includes("attributes") ||
    lower.includes("accuracy") ||
    lower.includes("stun") ||
    lower.includes("rarity of items") ||
    lower.includes("life regeneration") ||
    lower.includes("mana regeneration");

  if (looksLikeSuffix) {
    return suffixesCount < 3 ? "suffix" : "prefix";
  }
  return prefixesCount < 3 ? "prefix" : "suffix";
}

function buildFallbackModifier(
  cleanLine: string,
  idx: number,
  prefixesCount: number,
  suffixesCount: number,
  flags: { fractured?: boolean; desecrated?: boolean; bloodforged?: boolean }
): RolledModifier {
  const values: number[] = [];
  const template = cleanLine.replace(/(\d+(?:\.\d+)?)/g, (numStr) => {
    values.push(parseFloat(numStr));
    return "#";
  });
  const ranges: [number, number][] = values.map((v) => [v, v]);
  const type = inferAffixTypeFromText(cleanLine, prefixesCount, suffixesCount);
  const tags = inferTagsFromText(cleanLine);
  if (flags.desecrated && !tags.includes("desecrated")) {
    tags.push("desecrated");
  }

  return {
    modId: `imported_custom_${idx}`,
    group: `ImportedCustom_${idx}`,
    type,
    tier: 1,
    totalTiers: 1,
    tierName: "Imported",
    ilvl: 1,
    template,
    rolledValues: values,
    ranges,
    tags,
    ...(flags.fractured || flags.bloodforged ? { fractured: true } : {}),
    ...(flags.desecrated ? { desecrated: true } : {}),
    ...(flags.bloodforged ? { bloodforged: true } : {}),
  };
}

function findMatchingBase(
  baseLine: string,
  rarity: ItemRarity,
  extraBases?: BaseItem[]
): BaseItem | null {
  const cleaned = baseLine.replace(/^Superior\s+/i, "").trim();
  const lower = cleaned.toLowerCase();
  const allBases =
    extraBases && extraBases.length > 0
      ? [...extraBases, ...BASE_ITEMS]
      : BASE_ITEMS;

  // Exact match
  const exact = allBases.find((b) => b.name.toLowerCase() === lower);
  if (exact) return exact;

  // Substring match (important for Magic items like "Cruel Gemini Bow of Quickness")
  if (rarity === "Magic" || rarity === "Normal") {
    const matches = allBases.filter((b) => lower.includes(b.name.toLowerCase()));
    if (matches.length > 0) {
      matches.sort((a, b) => b.name.length - a.name.length);
      return matches[0]!;
    }
  }

  return null;
}

function matchRuneFromLine(cleanLine: string): RuneItem | null {
  const lower = cleanLine.toLowerCase();
  return (
    RUNES.find(
      (r) =>
        r.weaponEffect.toLowerCase() === lower ||
        r.armourEffect.toLowerCase() === lower ||
        lower.includes(r.name.toLowerCase())
    ) ?? null
  );
}

const STAT_LINE_PREFIXES = [
  "physical damage:",
  "elemental damage:",
  "chaos damage:",
  "critical hit chance:",
  "critical strike chance:",
  "attacks per second:",
  "weapon range:",
  "reload time:",
  "armour:",
  "evasion rating:",
  "evasion:",
  "energy shield:",
  "block chance:",
  "chance to block:",
  "spirit:",
  "quality:",
  "item level:",
  "sockets:",
  "requirements:",
  "level:",
  "str:",
  "dex:",
  "int:",
  "item class:",
  "rarity:",
  "note:",
  "place into an allocated",
];

function isMetadataOrStatBlock(lines: string[]): boolean {
  if (lines.length === 0) return true;
  const first = lines[0]!.toLowerCase();
  if (
    first.startsWith("requirements:") ||
    first.startsWith("item level:") ||
    first.startsWith("sockets:") ||
    first.startsWith("note:") ||
    first === "unidentified" ||
    first === "mirrored" ||
    first === "corrupted" ||
    first === "sanctified"
  ) {
    return true;
  }
  // If every line matches a known stat key: value format
  return lines.every((l) => {
    const lower = l.toLowerCase();
    return STAT_LINE_PREFIXES.some((p) => lower.startsWith(p));
  });
}

// ---------------------------------------------------------------------------
// Exported Parser API
// ---------------------------------------------------------------------------

export interface ParsePoe2Options {
  extraBases?: BaseItem[];
  extraMods?: ModDefinition[];
  extraDesecratedMods?: ModDefinition[];
}

export function parsePoe2ItemText(
  rawText: string,
  options?: ParsePoe2Options
): { item: CraftedItem; warnings: string[] } | { error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      error:
        "[EMPTY_CLIPBOARD] No item text was provided. Fix: Hover an item in Path of Exile 2, press Ctrl+C (or Cmd+C), and paste the full text here.",
    };
  }

  const normalized = trimmed.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const blocks = normalized
    .split(/\n?-{4,}\n?/)
    .map((block) =>
      block
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
    )
    .filter((b) => b.length > 0);

  if (blocks.length === 0) {
    return {
      error:
        "[INVALID_ITEM_FORMAT] Could not find any item sections separated by '--------'. Fix: Paste the complete unmodified Ctrl+C item tooltip from Path of Exile 2.",
    };
  }

  const warnings: string[] = [];
  const header = blocks[0]!;

  let itemClassRaw: string | undefined;
  let rarity: ItemRarity = "Rare";
  let sawRarity = false;
  const nameLines: string[] = [];

  for (const line of header) {
    if (/^Item Class:/i.test(line)) {
      itemClassRaw = line.replace(/^Item Class:\s*/i, "").trim();
    } else if (/^Rarity:/i.test(line)) {
      sawRarity = true;
      const r = line.replace(/^Rarity:\s*/i, "").trim().toLowerCase();
      if (r === "normal") rarity = "Normal";
      else if (r === "magic") rarity = "Magic";
      else if (r === "rare") rarity = "Rare";
      else if (r === "unique") rarity = "Unique";
      else {
        warnings.push(
          `Unrecognized rarity "${r}"; defaulted to Rare.`
        );
      }
    } else {
      nameLines.push(line);
    }
  }

  if (nameLines.length === 0) {
    return {
      error:
        "[MISSING_ITEM_HEADER] Found metadata lines (Item Class / Rarity) but no item name or base type in the first section. Fix: Ensure the item name and base type lines above the first '--------' are included.",
    };
  }

  if (!sawRarity && blocks.length === 1 && nameLines.length === 1) {
    return {
      error:
        `[INVALID_ITEM_FORMAT] Input "${nameLines[0]!.slice(0, 48)}" does not look like a Path of Exile 2 Ctrl+C item export (missing "Rarity:" line and "--------" sections). Fix: Hover an item in-game, press Ctrl+C, and paste the full multi-line block.`,
    };
  }

  let customName = nameLines[0]!;
  let baseNameCandidate = nameLines.length >= 2 ? nameLines[1]! : nameLines[0]!;
  if (rarity === "Normal") {
    baseNameCandidate = nameLines[0]!.replace(/^Superior\s+/i, "").trim();
    customName = baseNameCandidate;
  }

  // Scan all blocks for metadata first (ilvl, quality, catalyst, sockets, corrupted, anoint, forgemarks, stats, reqLevel)
  let ilvl = 82;
  let quality = 0;
  let rawCatalyst: { label: string; quality: number } | undefined;
  let sockets = 0;
  let corrupted = false;
  let sanctified = false;
  let reqLevel = 1;
  let enchant: string | undefined;
  let anoint: AnointNotable | undefined;
  const forgemarks: ForgemarkEntry[] = [];
  const parsedStats: Record<string, string> = {};
  const implicitLines: string[] = [];
  const runeLines: string[] = [];
  const explicitLines: string[] = [];

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i]!;

    // Extract single-line flags & metadata from any block
    let inRequirements = false;
    const nonMetaLines: string[] = [];

    for (const line of block) {
      if (/^Requirements:/i.test(line)) {
        inRequirements = true;
        continue;
      }
      if (inRequirements) {
        const lvlM = line.match(/^Level:\s*(\d+)/i);
        if (lvlM) reqLevel = parseInt(lvlM[1]!, 10);
        continue;
      }

      const ilvlM = line.match(/^Item Level:\s*(\d+)/i);
      if (ilvlM) {
        ilvl = parseInt(ilvlM[1]!, 10);
        continue;
      }

      // Catalyst quality line: "Quality (Flesh Catalyst): +20% (augmented)" or "Quality (Life Modifiers): +20%"
      const catQualM = line.match(/^Quality\s*\(([^)]+)\):\s*\+?(\d+)%/i);
      if (catQualM) {
        rawCatalyst = {
          label: catQualM[1]!.trim(),
          quality: parseInt(catQualM[2]!, 10),
        };
        continue;
      }

      const catAltM = line.match(/^Catalyst:\s*([^(]+?)\s*\(\+?(\d+)%\)/i);
      if (catAltM) {
        rawCatalyst = {
          label: catAltM[1]!.trim(),
          quality: parseInt(catAltM[2]!, 10),
        };
        continue;
      }

      const qualM = line.match(/^Quality:\s*\+?(\d+)%/i);
      if (qualM) {
        quality = Math.min(30, parseInt(qualM[1]!, 10));
        continue;
      }

      const sockM = line.match(/^Sockets:\s*(.+)$/i);
      if (sockM) {
        const tokens = sockM[1]!
          .trim()
          .split(/[\s\-]+/)
          .filter((t) => t.length > 0);
        sockets = tokens.length;
        continue;
      }

      if (/^Corrupted$/i.test(line)) {
        corrupted = true;
        continue;
      }

      if (/^Sanctified$/i.test(line)) {
        sanctified = true;
        continue;
      }

      if (/^Unidentified$/i.test(line) || /^Mirrored$/i.test(line) || /^Note:/i.test(line)) {
        continue;
      }

      // Forgemarks / Bloodmarks (e.g. "Forgemark: Greater Forgemark (ilvl 35+)" or "Bloodmark (forgemark)")
      const fmM =
        line.match(/^Forgemark:\s*(.+?)(?:\s*\(ilvl\s*(\d+)\+?\))?$/i) ??
        line.match(/^(.+?)\s*\(forgemark\)\s*$/i);
      if (fmM) {
        const label = fmM[1]!.trim();
        const lowerLabel = label.toLowerCase();
        const tier: ForgemarkEntry["tier"] = lowerLabel.includes("blood")
          ? "bloodmark"
          : lowerLabel.includes("perfect")
            ? "perfect"
            : lowerLabel.includes("greater")
              ? "greater"
              : "normal";
        const parsedIlvl = fmM[2] ? parseInt(fmM[2], 10) : undefined;
        const minModIlvl =
          parsedIlvl ??
          (tier === "bloodmark" || tier === "perfect" ? 50 : tier === "greater" ? 35 : 1);
        forgemarks.push({
          id: `fm_imp_${forgemarks.length + 1}`,
          tier,
          minModIlvl,
          label,
        });
        continue;
      }

      // Anoint line: "Allocates <Notable>" (optionally followed by "(enchant)" or "(anoint)")
      const anointM = line.match(/^Allocates\s+(.+?)(?:\s*\((?:enchant|anoint)\))?\s*$/i);
      if (anointM) {
        const notableName = anointM[1]!.trim();
        anoint = {
          id: notableName.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
          name: notableName,
          emotions: ["", "", ""],
          effects: [],
        };
        continue;
      }

      if (/\(enchant\)\s*$/i.test(line)) {
        enchant = line.replace(/\s*\(enchant\)\s*$/i, "").trim();
        continue;
      }

      if (/\(rune\)\s*$/i.test(line)) {
        runeLines.push(line.replace(/\s*\(rune\)\s*$/i, "").trim());
        continue;
      }

      if (/\(implicit\)\s*$/i.test(line)) {
        implicitLines.push(line.replace(/\s*\(implicit\)\s*$/i, "").trim());
        continue;
      }

      // Check for base stat lines (Physical Damage, Armour, etc.)
      const statM = line.match(
        /^(Physical Damage|Elemental Damage|Chaos Damage|Critical Hit Chance|Attacks per Second|Reload Time|Armour|Evasion Rating|Evasion|Energy Shield|Block Chance|Spirit):\s*(.+)$/i
      );
      if (statM) {
        const key = statM[1]!;
        const val = statM[2]!.replace(/\s*\(augmented\)\s*$/i, "").trim();
        parsedStats[key] = val;
        continue;
      }

      nonMetaLines.push(line);
    }

    if (nonMetaLines.length > 0 && !isMetadataOrStatBlock(nonMetaLines)) {
      // Skip pure flavour text on Unique items (usually last block without digits)
      const looksLikeFlavour =
        rarity === "Unique" &&
        i === blocks.length - 1 &&
        nonMetaLines.every((l) => !/\d/.test(l) && !/grants skill/i.test(l));
      if (!looksLikeFlavour) {
        explicitLines.push(...nonMetaLines);
      }
    }
  }

  // Resolve base item (searching extraBases first, then built-in BASE_ITEMS)
  let matchedBase = findMatchingBase(baseNameCandidate, rarity, options?.extraBases);
  if (!matchedBase && nameLines.length >= 2) {
    matchedBase = findMatchingBase(nameLines[0]!, rarity, options?.extraBases);
  }

  let base: BaseItem;
  if (matchedBase) {
    base = {
      ...matchedBase,
      stats: { ...matchedBase.stats },
      implicit: matchedBase.implicit
        ? {
            ...matchedBase.implicit,
            values: matchedBase.implicit.values.map(([a, b]) => [a, b] as [number, number]),
            tags: [...matchedBase.implicit.tags],
          }
        : undefined,
    };
  } else {
    const inferred = inferSubClassFromItemClass(itemClassRaw);
    warnings.push(
      `Base "${baseNameCandidate}" was not found in the built-in PoE 2 database; created a custom ${inferred.subClass} base.`
    );
    base = {
      id: `custom_${baseNameCandidate.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
      name: baseNameCandidate,
      category: inferred.category,
      subClass: inferred.subClass,
      reqLevel,
      maxSockets: Math.max(inferred.maxSockets, sockets),
      stats: Object.keys(parsedStats).length > 0 ? parsedStats : { "Base Class": inferred.subClass },
      poe2dbSlug: baseNameCandidate.replace(/\s+/g, "_"),
    };
  }

  // Resolve Catalyst quality now that base is known (for Breach Ring 50% cap)
  let catalyst: CatalystQuality | undefined;
  if (rawCatalyst) {
    const maxQual =
      base.id === "breach_ring" || /breach\s+ring/i.test(base.name) ? 50 : 20;
    catalyst = resolveCatalystFromLabel(
      rawCatalyst.label,
      rawCatalyst.quality,
      maxQual
    );
  }

  // Parse implicit
  let implicitRolled: CraftedItem["implicitRolled"];
  if (implicitLines.length > 0) {
    const impLine = implicitLines[0]!;
    const impValues: number[] = [];
    const impTemplate = impLine.replace(/(\d+(?:\.\d+)?)/g, (numStr) => {
      impValues.push(parseFloat(numStr));
      return "#";
    });
    if (base.implicit && base.implicit.values.length === impValues.length) {
      implicitRolled = {
        template: base.implicit.template,
        rolledValues: impValues,
        ranges: base.implicit.values.map(([a, b]) => [a, b] as [number, number]),
      };
    } else {
      implicitRolled = {
        template: impTemplate,
        rolledValues: impValues,
        ranges: impValues.map((v) => [v, v] as [number, number]),
      };
    }
  } else if (base.implicit) {
    implicitRolled = {
      template: base.implicit.template,
      rolledValues: base.implicit.values.map(([a]) => a),
      ranges: base.implicit.values.map(([a, b]) => [a, b] as [number, number]),
    };
  }

  // Parse explicit modifiers
  const prefixes: RolledModifier[] = [];
  const suffixes: RolledModifier[] = [];

  explicitLines.forEach((rawLine, idx) => {
    const isFractured = /\(fractured\)/i.test(rawLine);
    const isDesecrated = /\(desecrated\)/i.test(rawLine);
    const isBloodforged = /\(bloodforged\)/i.test(rawLine);
    const cleanLine = rawLine
      .replace(
        /\s*\((?:fractured|desecrated|bloodforged|crafted|essence|implicit|enchant)\)\s*/gi,
        ""
      )
      .trim();

    if (!cleanLine) return;

    const matched = matchModifierFromPool(
      cleanLine,
      base.subClass,
      isDesecrated,
      options?.extraMods,
      options?.extraDesecratedMods
    );
    if (matched) {
      const rolled: RolledModifier = {
        modId: matched.mod.id,
        group: matched.mod.group,
        type: matched.mod.type,
        tier: matched.tier.tier,
        totalTiers: matched.mod.tiers.length,
        tierName: matched.tier.name,
        ilvl: matched.tier.ilvl,
        template: matched.mod.template,
        rolledValues: matched.values,
        ranges: matched.tier.values.map(([a, b]) => [a, b] as [number, number]),
        tags: [...matched.mod.tags],
        ...(isFractured || isBloodforged ? { fractured: true } : {}),
        ...(isDesecrated || matched.mod.isDesecrated ? { desecrated: true } : {}),
        ...(isBloodforged ? { bloodforged: true } : {}),
      };
      if (rolled.type === "prefix") prefixes.push(rolled);
      else suffixes.push(rolled);
    } else {
      warnings.push(`Unmatched modifier imported as custom affix: "${cleanLine}"`);
      const fallback = buildFallbackModifier(
        cleanLine,
        idx,
        prefixes.length,
        suffixes.length,
        {
          fractured: isFractured,
          desecrated: isDesecrated,
          bloodforged: isBloodforged,
        }
      );
      if (fallback.type === "prefix") prefixes.push(fallback);
      else suffixes.push(fallback);
    }
  });

  // Resolve socketed runes
  const effectiveSockets = Math.max(sockets, runeLines.length);
  const socketedRunes: (RuneItem | null)[] = Array(effectiveSockets).fill(null);
  runeLines.forEach((rLine, idx) => {
    const matchedRune = matchRuneFromLine(rLine);
    if (matchedRune) {
      socketedRunes[idx] = { ...matchedRune };
    } else {
      warnings.push(`Unknown rune effect "${rLine}" — socket left empty.`);
    }
  });

  const item: CraftedItem = {
    id: `imported_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    customName,
    base,
    rarity,
    ilvl,
    quality,
    corrupted,
    ...(sanctified ? { sanctified: true } : {}),
    ...(implicitRolled ? { implicitRolled } : {}),
    ...(enchant ? { enchant } : {}),
    ...(anoint ? { anoint } : {}),
    ...(catalyst ? { catalyst } : {}),
    ...(forgemarks.length > 0 ? { forgemarks } : {}),
    prefixes,
    suffixes,
    sockets: effectiveSockets,
    socketedRunes,
  };

  return { item, warnings };
}

export function exportPoe2ItemText(item: CraftedItem): string {
  const sections: string[] = [];

  // Header
  const itemClass = SUBCLASS_TO_ITEM_CLASS[item.base.subClass] ?? item.base.subClass;
  const headerLines = [`Item Class: ${itemClass}`, `Rarity: ${item.rarity}`];
  if (item.rarity === "Rare" || item.rarity === "Unique") {
    headerLines.push(item.customName || item.base.name);
    headerLines.push(item.base.name);
  } else {
    const prefixQual = item.quality > 0 && item.rarity === "Normal" ? "Superior " : "";
    headerLines.push(`${prefixQual}${item.customName || item.base.name}`);
  }
  sections.push(headerLines.join("\n"));

  // Quality, Catalyst & Base stats
  const statLines: string[] = [];
  if (item.quality > 0) {
    statLines.push(`Quality: +${item.quality}% (augmented)`);
  }
  if (item.catalyst && item.catalyst.quality > 0) {
    statLines.push(`Quality (${item.catalyst.name}): +${item.catalyst.quality}% (augmented)`);
  }
  for (const [key, val] of Object.entries(item.base.stats)) {
    statLines.push(`${key}: ${val}`);
  }
  if (statLines.length > 0) {
    sections.push(statLines.join("\n"));
  }

  // Requirements
  if (item.base.reqLevel > 0) {
    sections.push(`Requirements:\nLevel: ${item.base.reqLevel}`);
  }

  // Sockets
  if (item.sockets > 0) {
    sections.push(`Sockets: ${Array(item.sockets).fill("S").join(" ")}`);
  }

  // Item Level
  sections.push(`Item Level: ${item.ilvl}`);

  // Enchant & Anoint
  const enchantLines: string[] = [];
  if (item.anoint) {
    enchantLines.push(`Allocates ${item.anoint.name} (enchant)`);
  }
  if (item.enchant) {
    enchantLines.push(`${item.enchant} (enchant)`);
  }
  if (enchantLines.length > 0) {
    sections.push(enchantLines.join("\n"));
  }

  // Socketed Runes
  const activeRuneLines = item.socketedRunes
    .filter((r): r is RuneItem => r !== null)
    .map((r) => `${item.base.category === "weapon" ? r.weaponEffect : r.armourEffect} (rune)`);
  if (activeRuneLines.length > 0) {
    sections.push(activeRuneLines.join("\n"));
  }

  // Implicit
  if (item.implicitRolled) {
    const impText = formatModifierText(
      item.implicitRolled.template,
      item.implicitRolled.rolledValues
    );
    sections.push(`${impText} (implicit)`);
  }

  // Pending Forgemarks
  if (item.forgemarks && item.forgemarks.length > 0) {
    sections.push(
      item.forgemarks
        .map((fm) => `Forgemark: ${fm.label} (ilvl ${fm.minModIlvl}+)`)
        .join("\n")
    );
  }

  // Explicit modifiers
  const explicitLines = [...item.prefixes, ...item.suffixes].map((mod) => {
    let text = formatModifierText(mod.template, mod.rolledValues);
    if (mod.bloodforged) text += " (bloodforged)";
    if (mod.fractured) text += " (fractured)";
    if (mod.desecrated) text += " (desecrated)";
    return text;
  });
  if (explicitLines.length > 0) {
    sections.push(explicitLines.join("\n"));
  }

  // Corrupted / Sanctified
  if (item.corrupted) {
    sections.push("Corrupted");
  }
  if (item.sanctified) {
    sections.push("Sanctified");
  }

  return sections.join("\n--------\n");
}
