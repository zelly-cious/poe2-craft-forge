export type ItemCategory =
  | "weapon"
  | "armour"
  | "jewellery"
  | "offhand"
  | "jewel"
  | "waystone"
  | "tablet";

export type ItemSubClass =
  // One-Handed Weapons
  | "Claw"
  | "Dagger"
  | "Wand"
  | "One Hand Sword"
  | "One Hand Axe"
  | "One Hand Mace"
  | "Sceptre"
  | "Spear"
  | "Flail"
  // Two-Handed Weapons
  | "Bow"
  | "Staff"
  | "Two Hand Sword"
  | "Two Hand Axe"
  | "Two Hand Mace"
  | "Quarterstaff"
  | "Crossbow"
  | "Trap"
  | "Talisman"
  // Off-hand
  | "Quiver"
  | "Tower Shield"
  | "Targe"
  | "Buckler"
  | "Crest Shield"
  | "Focus"
  // Armour
  | "Body Armour"
  | "Helmet"
  | "Gloves"
  | "Boots"
  // Jewellery
  | "Ring"
  | "Amulet"
  | "Belt"
  // Endgame / Jewels
  | "Jewel"
  | "Waystone"
  | "Tablet";

export type ItemRarity = "Normal" | "Magic" | "Rare" | "Unique";
export type AffixType = "prefix" | "suffix";
export type TierDisplayMode = "coe" | "poe2";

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
  | "ailment"
  | "waystone"
  | "tablet"
  | "jewel";

export interface ModTier {
  tier: number; // 1 = highest/best tier (CoE convention)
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
  tier: number; // 1 = best (CoE convention)
  totalTiers?: number; // used to compute PoE 2 in-game tier display
  tierName: string;
  ilvl: number;
  template: string;
  rolledValues: number[];
  ranges: [number, number][];
  tags: ModTag[];
  fractured?: boolean;
  desecrated?: boolean;
  essence?: boolean;
  bloodforged?: boolean;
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
  iconUrl?: string;
  isEndgame?: boolean;
}

export interface RuneItem {
  id: string;
  name: string;
  kind: "Rune" | "Soul Core";
  weaponEffect: string;
  armourEffect: string;
  accent: string;
  iconUrl?: string;
}

export type CatalystType =
  | "flesh"
  | "neural"
  | "carapace"
  | "uul_netol"
  | "xoph"
  | "tul"
  | "esh"
  | "chayula"
  | "reaver"
  | "sibilant"
  | "skittering"
  | "adaptive"
  | "necrotic";

export interface CatalystQuality {
  type: CatalystType;
  name: string;
  tag: ModTag;
  quality: number;
  maxQuality: number;
}

export interface ForgemarkEntry {
  id: string;
  tier: "normal" | "greater" | "perfect" | "bloodmark";
  minModIlvl: number;
  label: string;
}

export interface AnointNotable {
  id: string;
  name: string;
  emotions: [string, string, string];
  effects: string[];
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
  anoint?: AnointNotable;
  catalyst?: CatalystQuality;
  forgemarks?: ForgemarkEntry[];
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
  | "preserved_collarbone"
  | "preserved_cranium"
  // PoE 2 1.0 Forgemarks & Reforging
  | "forgemark"
  | "greater_forgemark"
  | "perfect_forgemark"
  | "bloodmark"
  | "reforge_bench"
  // Breach Catalysts
  | "catalyst_flesh"
  | "catalyst_neural"
  | "catalyst_carapace"
  | "catalyst_uul_netol"
  | "catalyst_xoph"
  | "catalyst_tul"
  | "catalyst_esh"
  | "catalyst_chayula"
  | "catalyst_reaver"
  | "catalyst_sibilant"
  | "catalyst_skittering"
  | "catalyst_adaptive"
  | "catalyst_necrotic";

export type CurrencyGroup =
  | "Basic Orbs"
  | "Tiered Orbs"
  | "Meta & Finishing"
  | "Essences"
  | "Abyssal Bones"
  | "Forgemarks & Bench"
  | "Catalysts";

export interface CurrencyDef {
  id: CurrencyId;
  name: string;
  shortName: string;
  group: CurrencyGroup;
  description: string;
  restriction: string;
  costExaltEq: number;
  accent: string;
  iconUrl?: string;
  minModIlvl?: number;
  essenceTag?: ModTag;
  essenceModId?: string;
  isPerfectEssence?: boolean;
  desecrateCategories?: ItemCategory[];
  catalystType?: CatalystType;
  catalystTag?: ModTag;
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
  | "catalysing_exaltation"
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
  | "sovereign"
  | "liege"
  | "blackblooded"
  | "putrefaction"
  | "light"
  | "corruption"
  | "blessed"
  | "sanctification";

export interface OmenDef {
  id: OmenId;
  name: string;
  appliesTo: string;
  effect: string;
  costExaltEq: number;
  accent: string;
  exclusiveGroup: string;
  iconUrl?: string;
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
  errorCode?: string;
  errorHint?: string;
  omensConsumed: OmenId[];
  costExaltEq: number;
}

export interface Checkpoint {
  id: string;
  name: string;
  createdAt: number;
  item: CraftedItem;
  totalCost: number;
  stepsCount: number;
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

export interface DiagnosticEntry {
  id: string;
  timestamp: string;
  severity: "error" | "warning" | "info";
  source:
    | "craft"
    | "api"
    | "oauth"
    | "parser"
    | "data"
    | "icon"
    | "storage"
    | "montecarlo";
  code: string;
  message: string;
  details?: string;
  hint?: string;
}

export interface ComputedBaseStatLine {
  label: string;
  value: string;
  augmented: boolean;
  elementalKind?: "fire" | "cold" | "lightning" | "chaos";
}

export interface MonteCarloTargetMod {
  modId: string;
  maxTierCoe: number; // 1 = T1 only, 2 = T1-T2, etc.
}

export type MonteCarloRuleCondition =
  | "always"
  | "if_normal"
  | "if_magic"
  | "if_rare"
  | "if_open_prefix"
  | "if_open_suffix"
  | "if_mods_lt_4"
  | "if_mods_lt_6"
  | "if_missing_target";

export interface MonteCarloRuleStep {
  id: string;
  currencyId: CurrencyId;
  omens: OmenId[];
  condition: MonteCarloRuleCondition;
  maxRepeats: number;
}

export type MonteCarloStrategy =
  | "preset_essence_exalt"
  | "preset_chaos_whittle"
  | "preset_omen_exalt"
  | "preset_alchemy_spam"
  | "custom_rules";

export interface MonteCarloConfig {
  base: BaseItem;
  ilvl: number;
  targets: MonteCarloTargetMod[];
  strategy: MonteCarloStrategy;
  customRules?: MonteCarloRuleStep[];
  trials: number;
  maxStepsPerTrial: number;
  essenceId?: CurrencyId;
}

export interface MonteCarloHistogramBucket {
  bucketLabel: string;
  count: number;
  minEx: number;
  maxEx: number;
}

export interface MonteCarloResult {
  trialsRun: number;
  successes: number;
  successRatePct: number;
  avgCostEx: number;
  medianCostEx: number;
  p90CostEx: number;
  minCostEx: number;
  maxCostEx: number;
  avgSteps: number;
  currencyUsageAvg: Record<string, number>;
  histogram: MonteCarloHistogramBucket[];
  durationMs: number;
  sampleSuccessItem?: CraftedItem;
}

export interface Poe2ManifestClassEntry {
  subClass: ItemSubClass;
  category: ItemCategory;
  slug: string;
  file: string;
  baseCount: number;
  modCount: number;
}

export interface Poe2DataManifest {
  version: string;
  syncedAt: string;
  source: string;
  totalBases: number;
  totalMods: number;
  classes: Poe2ManifestClassEntry[];
  iconMap: Record<string, string>;
}

export interface Poe2ClassCatalog {
  subClass: ItemSubClass;
  category: ItemCategory;
  bases: BaseItem[];
  mods: ModDefinition[];
  desecratedMods: ModDefinition[];
}
