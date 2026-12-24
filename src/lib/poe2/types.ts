export type ItemCategory = "weapon" | "armour" | "jewellery" | "offhand";

export type ItemSubClass =
  | "Bow"
  | "Crossbow"
  | "Quarterstaff"
  | "Wand"
  | "One Hand Sword"
  | "Two Hand Mace"
  | "Body Armour"
  | "Helmet"
  | "Gloves"
  | "Boots"
  | "Ring"
  | "Amulet"
  | "Belt"
  | "Quiver"
  | "Focus";

export type ItemRarity = "Normal" | "Magic" | "Rare" | "Unique";
export type AffixType = "prefix" | "suffix";

export type ModTag =
  | "life"
  | "mana"
  | "defence"
  | "armour"
  | "evasion"
  | "energy_shield"
  | "physical"
  | "fire"
  | "cold"
  | "lightning"
  | "chaos"
  | "elemental"
  | "attack"
  | "caster"
  | "speed"
  | "critical"
  | "attribute"
  | "resistance"
  | "gem"
  | "spirit"
  | "minion"
  | "desecrated"
  | "ailment";

export interface ModTier {
  tier: number; // 1 = highest/best tier
  name: string;
  ilvl: number;
  weight: number;
  values: [number, number][];
}

export interface ModDefinition {
  id: string;
  group: string;
  type: AffixType;
  template: string; // '#' placeholders replaced with rolled values
  tags: ModTag[];
  applicableTo: ItemSubClass[];
  isDesecrated?: boolean;
  lichSource?: "Ulaman" | "Amanamu" | "Kurgal";
  tiers: ModTier[];
}

export interface RolledModifier {
  modId: string;
  group: string;
  type: AffixType;
  tier: number;
  tierName: string;
  ilvl: number;
  template: string;
  rolledValues: number[];
  ranges: [number, number][];
  tags: ModTag[];
  fractured?: boolean;
  desecrated?: boolean;
  essence?: boolean;
}

export interface BaseItem {
  id: string;
  name: string;
  category: ItemCategory;
  subClass: ItemSubClass;
  reqLevel: number;
  maxSockets: number;
  implicit?: {
    template: string;
    values: [number, number][];
    tags: ModTag[];
  };
  stats: Record<string, string>;
  poe2dbSlug: string;
}

export interface RuneItem {
  id: string;
  name: string;
  kind: "Rune" | "Soul Core";
  weaponEffect: string;
  armourEffect: string;
  accent: string;
}

export interface UnrevealedDesecrated {
  slot: AffixType;
  options: RolledModifier[];
  rerollsLeft: number;
  boneName: string;
}

export interface CraftedItem {
  id: string;
  customName: string;
  base: BaseItem;
  rarity: ItemRarity;
  ilvl: number;
  quality: number;
  corrupted: boolean;
  sanctified?: boolean;
  implicitRolled?: {
    template: string;
    rolledValues: number[];
    ranges: [number, number][];
  };
  enchant?: string;
  prefixes: RolledModifier[];
  suffixes: RolledModifier[];
  unrevealedDesecrated?: UnrevealedDesecrated;
  sockets: number;
  socketedRunes: (RuneItem | null)[];
}

export type CurrencyId =
  | "transmutation"
  | "greater_transmutation"
  | "perfect_transmutation"
  | "augmentation"
  | "greater_augmentation"
  | "perfect_augmentation"
  | "alchemy"
  | "regal"
  | "greater_regal"
  | "perfect_regal"
  | "exalted"
  | "greater_exalted"
  | "perfect_exalted"
  | "chaos"
  | "greater_chaos"
  | "perfect_chaos"
  | "annulment"
  | "divine"
  | "fracturing"
  | "artificer"
  | "quality"
  | "vaal"
  | "scour_reset"
  | "essence_life"
  | "essence_physical"
  | "essence_fire"
  | "essence_cold"
  | "essence_lightning"
  | "essence_speed"
  | "essence_critical"
  | "essence_defence"
  | "essence_chaos"
  | "essence_caster"
  | "perfect_essence_physical"
  | "perfect_essence_life"
  | "perfect_essence_speed"
  | "perfect_essence_critical"
  | "perfect_essence_caster"
  | "preserved_jawbone"
  | "preserved_rib"
  | "preserved_collarbone";

export type CurrencyGroup =
  | "Basic Orbs"
  | "Tiered Orbs"
  | "Meta & Finishing"
  | "Essences"
  | "Abyssal Bones";

export interface CurrencyDef {
  id: CurrencyId;
  name: string;
  shortName: string;
  group: CurrencyGroup;
  description: string;
  restriction: string;
  costExaltEq: number; // Approximate Exalted Orb equivalent value
  accent: string;
  minModIlvl?: number; // For Greater / Perfect orbs
  essenceTag?: ModTag;
  essenceModId?: string;
  isPerfectEssence?: boolean;
  desecrateCategories?: ItemCategory[];
}

export type OmenId =
  | "sinistral_alchemy"
  | "dextral_alchemy"
  | "sinistral_coronation"
  | "dextral_coronation"
  | "homogenising_coronation"
  | "greater_exaltation"
  | "sinistral_exaltation"
  | "dextral_exaltation"
  | "homogenising_exaltation"
  | "greater_annulment"
  | "sinistral_annulment"
  | "dextral_annulment"
  | "sinistral_erasure"
  | "dextral_erasure"
  | "whittling"
  | "sinistral_crystallisation"
  | "dextral_crystallisation"
  | "sinistral_necromancy"
  | "dextral_necromancy"
  | "abyssal_echoes"
  | "light"
  | "corruption"
  | "blessed";

export interface OmenDef {
  id: OmenId;
  name: string;
  appliesTo: string;
  effect: string;
  costExaltEq: number;
  accent: string;
  exclusiveGroup: string;
}

export interface CraftingLogEntry {
  id: string;
  timestamp: number;
  action: string;
  currencyId: string;
  omensConsumed: OmenId[];
  details: string;
  costExaltEq: number;
  snapshot: CraftedItem;
}

export interface CraftResult {
  success: boolean;
  item: CraftedItem;
  message: string;
  omensConsumed: OmenId[];
  costExaltEq: number;
}

export interface SavedCraft {
  id: string;
  savedAt: number;
  note?: string;
  item: CraftedItem;
  totalCostExaltEq: number;
  stepsCount: number;
}

export interface GuideStep {
  title: string;
  currency: string;
  omen?: string;
  explanation: string;
  tip?: string;
}

export interface CraftingGuide {
  id: string;
  title: string;
  subtitle: string;
  difficulty: "Beginner" | "Intermediate" | "Endgame";
  estimatedBudget: string;
  targetBaseId: string;
  targetIlvl: number;
  tags: string[];
  summary: string;
  steps: GuideStep[];
}

export interface PoeAccountSession {
  connected: boolean;
  oauthConfigured: boolean;
  accountName?: string;
  realm?: string;
  uuid?: string;
  characters?: {
    id: string;
    name: string;
    class: string;
    league: string;
    level: number;
  }[];
}
