import type { CurrencyDef, CurrencyId, OmenDef, OmenId } from "./types";

export const CURRENCIES: CurrencyDef[] = [
  // ==========================================
  // BASIC ORBS
  // ==========================================
  {
    id: "transmutation",
    name: "Orb of Transmutation",
    shortName: "Transmute",
    group: "Basic Orbs",
    description: "Upgrades a Normal item to a Magic item with 1 random modifier.",
    restriction: "Normal items only",
    costExaltEq: 0.05,
    accent: "#60a5fa",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeToMagic.webp",
  },
  {
    id: "augmentation",
    name: "Orb of Augmentation",
    shortName: "Augment",
    group: "Basic Orbs",
    description:
      "Adds a random modifier to a Magic item with fewer than 2 modifiers.",
    restriction: "Magic items with 1 modifier",
    costExaltEq: 0.05,
    accent: "#38bdf8",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToMagic.webp",
  },
  {
    id: "alchemy",
    name: "Orb of Alchemy",
    shortName: "Alchemy",
    group: "Basic Orbs",
    description: "Upgrades a Normal item to a Rare item with 4 random modifiers.",
    restriction: "Normal items only",
    costExaltEq: 0.35,
    accent: "#facc15",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeToRare.webp",
  },
  {
    id: "regal",
    name: "Regal Orb",
    shortName: "Regal",
    group: "Basic Orbs",
    description:
      "Upgrades a Magic item to a Rare item, adding 1 new random modifier.",
    restriction: "Magic items only",
    costExaltEq: 0.5,
    accent: "#eab308",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeMagicToRare.webp",
  },
  {
    id: "exalted",
    name: "Exalted Orb",
    shortName: "Exalt",
    group: "Basic Orbs",
    description:
      "Augments a Rare item with a new random modifier (up to 6 total).",
    restriction: "Rare items with < 6 modifiers",
    costExaltEq: 1,
    accent: "#f59e0b",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToRare.webp",
  },
  {
    id: "chaos",
    name: "Chaos Orb",
    shortName: "Chaos",
    group: "Basic Orbs",
    description:
      "Removes 1 random non-fractured modifier and adds 1 new random modifier.",
    restriction: "Rare items only",
    costExaltEq: 3,
    accent: "#d97706",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyRerollRare.webp",
  },
  {
    id: "annulment",
    name: "Orb of Annulment",
    shortName: "Annul",
    group: "Basic Orbs",
    description:
      "Removes 1 random non-fractured modifier from a Magic or Rare item.",
    restriction: "Magic or Rare items",
    costExaltEq: 8,
    accent: "#f43f5e",
    iconUrl: "https://cdn.poe2db.tw/image/Art/2DItems/Currency/AnnullOrb.webp",
  },
  {
    id: "divine",
    name: "Divine Orb",
    shortName: "Divine",
    group: "Basic Orbs",
    description:
      "Randomises the numeric values of all random modifiers on an item within their current tiers.",
    restriction: "Magic or Rare items",
    costExaltEq: 120,
    accent: "#fde047",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyModValues.webp",
  },

  // ==========================================
  // TIERED ORBS (Greater & Perfect)
  // ==========================================
  {
    id: "greater_transmutation",
    name: "Greater Orb of Transmutation",
    shortName: "Gr. Transmute",
    group: "Tiered Orbs",
    description:
      "Upgrades a Normal item to Magic with 1 modifier guaranteed to have minimum level requirement 50+.",
    restriction: "Normal items only",
    costExaltEq: 1.5,
    accent: "#60a5fa",
    minModIlvl: 50,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeToMagic.webp",
  },
  {
    id: "perfect_transmutation",
    name: "Perfect Orb of Transmutation",
    shortName: "Perf. Transmute",
    group: "Tiered Orbs",
    description:
      "Upgrades a Normal item to Magic with 1 modifier guaranteed to have minimum level requirement 70+.",
    restriction: "Normal items only",
    costExaltEq: 12,
    accent: "#93c5fd",
    minModIlvl: 70,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeToMagic.webp",
  },
  {
    id: "greater_augmentation",
    name: "Greater Orb of Augmentation",
    shortName: "Gr. Augment",
    group: "Tiered Orbs",
    description:
      "Augments a Magic item with a modifier guaranteed to have minimum level requirement 50+.",
    restriction: "Magic items with 1 modifier",
    costExaltEq: 1.5,
    accent: "#38bdf8",
    minModIlvl: 50,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToMagic.webp",
  },
  {
    id: "perfect_augmentation",
    name: "Perfect Orb of Augmentation",
    shortName: "Perf. Augment",
    group: "Tiered Orbs",
    description:
      "Augments a Magic item with a modifier guaranteed to have minimum level requirement 70+.",
    restriction: "Magic items with 1 modifier",
    costExaltEq: 14,
    accent: "#7dd3fc",
    minModIlvl: 70,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToMagic.webp",
  },
  {
    id: "greater_regal",
    name: "Greater Regal Orb",
    shortName: "Gr. Regal",
    group: "Tiered Orbs",
    description:
      "Upgrades a Magic item to Rare, adding a modifier with minimum level requirement 35+.",
    restriction: "Magic items only",
    costExaltEq: 4,
    accent: "#eab308",
    minModIlvl: 35,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeMagicToRare.webp",
  },
  {
    id: "perfect_regal",
    name: "Perfect Regal Orb",
    shortName: "Perf. Regal",
    group: "Tiered Orbs",
    description:
      "Upgrades a Magic item to Rare, adding a modifier with minimum level requirement 50+.",
    restriction: "Magic items only",
    costExaltEq: 25,
    accent: "#fef08a",
    minModIlvl: 50,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyUpgradeMagicToRare.webp",
  },
  {
    id: "greater_exalted",
    name: "Greater Exalted Orb",
    shortName: "Gr. Exalt",
    group: "Tiered Orbs",
    description:
      "Augments a Rare item with a modifier guaranteed to have minimum level requirement 35+.",
    restriction: "Rare items with < 6 modifiers",
    costExaltEq: 8,
    accent: "#f59e0b",
    minModIlvl: 35,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToRare.webp",
  },
  {
    id: "perfect_exalted",
    name: "Perfect Exalted Orb",
    shortName: "Perf. Exalt",
    group: "Tiered Orbs",
    description:
      "Augments a Rare item with a modifier guaranteed to have minimum level requirement 50+.",
    restriction: "Rare items with < 6 modifiers",
    costExaltEq: 45,
    accent: "#fcd34d",
    minModIlvl: 50,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddModToRare.webp",
  },
  {
    id: "greater_chaos",
    name: "Greater Chaos Orb",
    shortName: "Gr. Chaos",
    group: "Tiered Orbs",
    description:
      "Removes 1 random modifier and adds a new modifier with minimum level requirement 35+.",
    restriction: "Rare items only",
    costExaltEq: 12,
    accent: "#ea580c",
    minModIlvl: 35,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyRerollRare.webp",
  },
  {
    id: "perfect_chaos",
    name: "Perfect Chaos Orb",
    shortName: "Perf. Chaos",
    group: "Tiered Orbs",
    description:
      "Removes 1 random modifier and adds a new modifier with minimum level requirement 65+.",
    restriction: "Rare items only",
    costExaltEq: 65,
    accent: "#fb923c",
    minModIlvl: 65,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyRerollRare.webp",
  },

  // ==========================================
  // META & FINISHING
  // ==========================================
  {
    id: "fracturing",
    name: "Fracturing Orb",
    shortName: "Fracture",
    group: "Meta & Finishing",
    description:
      "Fractures 1 random modifier on a Rare item with at least 4 modifiers, locking it permanently.",
    restriction: "Rare items with 4+ modifiers (not fractured)",
    costExaltEq: 85,
    accent: "#d6b97a",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/FracturingOrb.webp",
  },
  {
    id: "artificer",
    name: "Artificer's Orb",
    shortName: "Artificer",
    group: "Meta & Finishing",
    description:
      "Adds a Rune Socket to a Martial Weapon or Armour piece up to its base maximum.",
    restriction: "Items with available socket capacity",
    costExaltEq: 1,
    accent: "#a1a1aa",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddEquipmentSocket.webp",
  },
  {
    id: "quality",
    name: "Quality Currency (+5%)",
    shortName: "Quality +5%",
    group: "Meta & Finishing",
    description:
      "Improves Quality by +5% (Whetstone / Armourer's Scrap / Arcanist's Etcher / Catalyst) up to 20% (50% on Breach Ring).",
    restriction: "Uncorrupted items below max Quality",
    costExaltEq: 0.5,
    accent: "#e2e8f0",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyWeaponQuality.webp",
  },
  {
    id: "vaal",
    name: "Vaal Orb",
    shortName: "Vaal Orb",
    group: "Meta & Finishing",
    description:
      "Corrupts an item unpredictably: may add a Corruption Enchant, extra Socket, reroll 1–3 mods, overcap Quality, or do nothing.",
    restriction: "Uncorrupted items only (irreversible)",
    costExaltEq: 2,
    accent: "#dc2626",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyVaal.webp",
  },
  {
    id: "scour_reset",
    name: "Fresh Base (Reset)",
    shortName: "Fresh Base",
    group: "Meta & Finishing",
    description:
      "Simulator utility: replaces the current item with a clean Normal copy of the same base (PoE 2 has no Orb of Scouring).",
    restriction: "Always available in simulator",
    costExaltEq: 0,
    accent: "#94a3b8",
  },

  // ==========================================
  // ESSENCES (Regular & Perfect)
  // ==========================================
  {
    id: "essence_life",
    name: "Essence of the Body",
    shortName: "Ess. Life",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Life modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 2,
    accent: "#ef4444",
    essenceTag: "life",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/LifeEssence.webp",
  },
  {
    id: "essence_physical",
    name: "Essence of Abrasion",
    shortName: "Ess. Phys",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Physical modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 3,
    accent: "#cbd5e1",
    essenceTag: "physical",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/PhysicalEssence.webp",
  },
  {
    id: "essence_fire",
    name: "Essence of Flames",
    shortName: "Ess. Fire",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Fire modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 2,
    accent: "#f97316",
    essenceTag: "fire",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/FireEssence.webp",
  },
  {
    id: "essence_cold",
    name: "Essence of Ice",
    shortName: "Ess. Cold",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Cold modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 2,
    accent: "#22d3ee",
    essenceTag: "cold",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/ColdEssence.webp",
  },
  {
    id: "essence_lightning",
    name: "Essence of Electricity",
    shortName: "Ess. Light",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Lightning modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 2.5,
    accent: "#60a5fa",
    essenceTag: "lightning",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/LightningEssence.webp",
  },
  {
    id: "essence_speed",
    name: "Essence of Haste",
    shortName: "Ess. Speed",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Speed modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 5,
    accent: "#34d399",
    essenceTag: "speed",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/SpeedEssence.webp",
  },
  {
    id: "essence_critical",
    name: "Essence of Seeking",
    shortName: "Ess. Crit",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Critical modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 5,
    accent: "#f472b6",
    essenceTag: "critical",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/CriticalEssence.webp",
  },
  {
    id: "essence_defence",
    name: "Essence of Enhancement",
    shortName: "Ess. Defence",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Defence modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 2.5,
    accent: "#a78bfa",
    essenceTag: "defence",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/DefencesEssence.webp",
  },
  {
    id: "essence_chaos",
    name: "Essence of Ruin",
    shortName: "Ess. Chaos",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Chaos modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 4,
    accent: "#c084fc",
    essenceTag: "chaos",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/ChaosEssence.webp",
  },
  {
    id: "essence_caster",
    name: "Essence of Sorcery",
    shortName: "Ess. Caster",
    group: "Essences",
    description:
      "Upgrades a Normal item to Magic (or Magic to Rare) with a guaranteed Caster modifier.",
    restriction: "Normal or Magic items",
    costExaltEq: 4,
    accent: "#818cf8",
    essenceTag: "caster",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/CasterEssence.webp",
  },
  {
    id: "perfect_essence_physical",
    name: "Perfect Essence of Abrasion",
    shortName: "Perf. Phys",
    group: "Essences",
    description:
      "Removes 1 random modifier from a Rare item and guarantees a high-tier Physical modifier.",
    restriction: "Rare items only",
    costExaltEq: 35,
    accent: "#e2e8f0",
    essenceTag: "physical",
    essenceModId: "local_phys_pct",
    isPerfectEssence: true,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/PhysicalEssencePerfect.webp",
  },
  {
    id: "perfect_essence_life",
    name: "Perfect Essence of the Body",
    shortName: "Perf. Life",
    group: "Essences",
    description:
      "Removes 1 random modifier from a Rare item and guarantees a high-tier Maximum Life modifier.",
    restriction: "Rare items only",
    costExaltEq: 28,
    accent: "#f87171",
    essenceTag: "life",
    essenceModId: "flat_life",
    isPerfectEssence: true,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/LifeEssencePerfect.webp",
  },
  {
    id: "perfect_essence_speed",
    name: "Perfect Essence of Haste",
    shortName: "Perf. Speed",
    group: "Essences",
    description:
      "Removes 1 random modifier from a Rare item and guarantees a high-tier Speed modifier.",
    restriction: "Rare items only",
    costExaltEq: 45,
    accent: "#4ade80",
    essenceTag: "speed",
    essenceModId: "attack_speed",
    isPerfectEssence: true,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/SpeedEssencePerfect.webp",
  },
  {
    id: "perfect_essence_critical",
    name: "Perfect Essence of Seeking",
    shortName: "Perf. Crit",
    group: "Essences",
    description:
      "Removes 1 random modifier from a Rare item and guarantees a high-tier Critical modifier.",
    restriction: "Rare items only",
    costExaltEq: 42,
    accent: "#f472b6",
    essenceTag: "critical",
    essenceModId: "crit_damage_bonus",
    isPerfectEssence: true,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/CriticalEssencePerfect.webp",
  },
  {
    id: "perfect_essence_caster",
    name: "Perfect Essence of Sorcery",
    shortName: "Perf. Caster",
    group: "Essences",
    description:
      "Removes 1 random modifier from a Rare item and guarantees a high-tier Spell Damage modifier.",
    restriction: "Rare items only",
    costExaltEq: 40,
    accent: "#a5b4fc",
    essenceTag: "caster",
    essenceModId: "spell_damage",
    isPerfectEssence: true,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/CasterEssencePerfect.webp",
  },

  // ==========================================
  // ABYSSAL BONES (Desecration)
  // ==========================================
  {
    id: "preserved_jawbone",
    name: "Preserved Jawbone",
    shortName: "Jawbone",
    group: "Abyssal Bones",
    description:
      "Desecrates a Rare Weapon or Off-hand, adding an unrevealed Abyssal modifier to unveil at the Well of Souls (replaces a random mod if full).",
    restriction: "Rare Weapons & Off-hands",
    costExaltEq: 18,
    accent: "#2dd4bf",
    desecrateCategories: ["weapon", "offhand"],
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Abyss/PreservedJawbone.webp",
  },
  {
    id: "preserved_rib",
    name: "Preserved Rib",
    shortName: "Rib",
    group: "Abyssal Bones",
    description:
      "Desecrates a Rare Armour piece, adding an unrevealed Abyssal modifier to unveil at the Well of Souls (replaces a random mod if full).",
    restriction: "Rare Armour only",
    costExaltEq: 15,
    accent: "#14b8a6",
    desecrateCategories: ["armour"],
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Abyss/PreservedRibs.webp",
  },
  {
    id: "preserved_collarbone",
    name: "Preserved Collarbone",
    shortName: "Collarbone",
    group: "Abyssal Bones",
    description:
      "Desecrates a Rare Ring, Amulet, or Belt, adding an unrevealed Abyssal modifier to unveil at the Well of Souls (replaces a random mod if full).",
    restriction: "Rare Jewellery only",
    costExaltEq: 22,
    accent: "#0d9488",
    desecrateCategories: ["jewellery"],
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Abyss/PreservedCalvicle.webp",
  },
  {
    id: "preserved_cranium",
    name: "Preserved Cranium",
    shortName: "Cranium",
    group: "Abyssal Bones",
    description:
      "Desecrates a Rare Jewel, Waystone, or Tablet, adding an unrevealed Abyssal modifier to unveil at the Well of Souls.",
    restriction: "Rare Jewels, Waystones & Tablets",
    costExaltEq: 26,
    accent: "#5eead4",
    desecrateCategories: ["jewel", "waystone", "tablet"],
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Abyss/PreservedCranium.webp",
  },

  // ==========================================
  // FORGEMARKS & BENCH (PoE 2 1.0)
  // ==========================================
  {
    id: "forgemark",
    name: "Forgemark",
    shortName: "Forgemark",
    group: "Forgemarks & Bench",
    description:
      "Stamps a Forgemark onto a Normal or Magic item, priming it to roll an additional modifier (min ilvl 35+) when next upgraded.",
    restriction: "Uncorrupted Normal or Magic items",
    costExaltEq: 6,
    accent: "#f97316",
    minModIlvl: 35,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/RawBloodstone.webp",
  },
  {
    id: "greater_forgemark",
    name: "Greater Forgemark",
    shortName: "Gr. Forgemark",
    group: "Forgemarks & Bench",
    description:
      "Stamps a Greater Forgemark onto an item, guaranteeing minimum modifier level 55+ on its forged modifier.",
    restriction: "Uncorrupted Normal or Magic items",
    costExaltEq: 24,
    accent: "#fb923c",
    minModIlvl: 55,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/EzomyteBossBloodVial.webp",
  },
  {
    id: "perfect_forgemark",
    name: "Perfect Forgemark",
    shortName: "Perf. Forgemark",
    group: "Forgemarks & Bench",
    description:
      "Stamps a Perfect Forgemark onto an item, guaranteeing minimum modifier level 72+ on its forged modifier.",
    restriction: "Uncorrupted Normal or Magic items",
    costExaltEq: 75,
    accent: "#fdba74",
    minModIlvl: 72,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/KaruiBossBloodVial.webp",
  },
  {
    id: "bloodmark",
    name: "Bloodmark",
    shortName: "Bloodmark",
    group: "Forgemarks & Bench",
    description:
      "Etches a Bloodforged mark onto a Rare item, unlocking an exclusive high-tier Bloodforged modifier (min ilvl 65+).",
    restriction: "Uncorrupted Rare items",
    costExaltEq: 95,
    accent: "#dc2626",
    minModIlvl: 65,
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/ConquerorsofWraeclast/BloodmoonCurrencyItem.webp",
  },
  {
    id: "reforge_bench",
    name: "Reforging Bench (3-to-1)",
    shortName: "Reforge 3:1",
    group: "Forgemarks & Bench",
    description:
      "Combines 3 copies of the same base at the Reforging Bench into a freshly rolled Rare item of the same base and item level.",
    restriction: "Any uncorrupted item",
    costExaltEq: 2,
    accent: "#a8a29e",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/CurrencyAddEquipmentSocket.webp",
  },

  // ==========================================
  // BREACH CATALYSTS (Jewellery Quality)
  // ==========================================
  {
    id: "catalyst_flesh",
    name: "Flesh Catalyst",
    shortName: "Flesh Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Life Quality to a Ring or Amulet (up to 20%, or 50% on Breach Ring), scaling Life modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 1.5,
    accent: "#ef4444",
    catalystType: "flesh",
    catalystTag: "life",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystLife.webp",
  },
  {
    id: "catalyst_neural",
    name: "Neural Catalyst",
    shortName: "Neural Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Mana Quality to a Ring or Amulet, scaling Mana modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2,
    accent: "#3b82f6",
    catalystType: "neural",
    catalystTag: "mana",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystMana.webp",
  },
  {
    id: "catalyst_carapace",
    name: "Carapace Catalyst",
    shortName: "Carapace Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Defence Quality to a Ring or Amulet, scaling Armour, Evasion, and Energy Shield modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 1.5,
    accent: "#a78bfa",
    catalystType: "carapace",
    catalystTag: "defence",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystDefences.webp",
  },
  {
    id: "catalyst_uul_netol",
    name: "Uul-Netol's Catalyst",
    shortName: "Uul-Netol Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Physical Quality to a Ring or Amulet, scaling Physical modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2,
    accent: "#cbd5e1",
    catalystType: "uul_netol",
    catalystTag: "physical",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystPhysical.webp",
  },
  {
    id: "catalyst_xoph",
    name: "Xoph's Catalyst",
    shortName: "Xoph Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Fire Quality to a Ring or Amulet, scaling Fire modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 1.5,
    accent: "#f97316",
    catalystType: "xoph",
    catalystTag: "fire",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystFire.webp",
  },
  {
    id: "catalyst_tul",
    name: "Tul's Catalyst",
    shortName: "Tul Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Cold Quality to a Ring or Amulet, scaling Cold modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 1.5,
    accent: "#22d3ee",
    catalystType: "tul",
    catalystTag: "cold",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystCold.webp",
  },
  {
    id: "catalyst_esh",
    name: "Esh's Catalyst",
    shortName: "Esh Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Lightning Quality to a Ring or Amulet, scaling Lightning modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2,
    accent: "#60a5fa",
    catalystType: "esh",
    catalystTag: "lightning",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystLightning.webp",
  },
  {
    id: "catalyst_chayula",
    name: "Chayula's Catalyst",
    shortName: "Chayula Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Chaos Quality to a Ring or Amulet, scaling Chaos modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 3,
    accent: "#c084fc",
    catalystType: "chayula",
    catalystTag: "chaos",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystChaos.webp",
  },
  {
    id: "catalyst_reaver",
    name: "Reaver Catalyst",
    shortName: "Reaver Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Attack Quality to a Ring or Amulet, scaling Attack modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2.5,
    accent: "#f43f5e",
    catalystType: "reaver",
    catalystTag: "attack",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystAttack.webp",
  },
  {
    id: "catalyst_sibilant",
    name: "Sibilant Catalyst",
    shortName: "Sibilant Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Caster Quality to a Ring or Amulet, scaling Caster modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2.5,
    accent: "#818cf8",
    catalystType: "sibilant",
    catalystTag: "caster",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystCaster.webp",
  },
  {
    id: "catalyst_skittering",
    name: "Skittering Catalyst",
    shortName: "Skittering Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Speed Quality to a Ring or Amulet, scaling Speed modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 3,
    accent: "#34d399",
    catalystType: "skittering",
    catalystTag: "speed",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystSpeed.webp",
  },
  {
    id: "catalyst_adaptive",
    name: "Adaptive Catalyst",
    shortName: "Adaptive Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Attribute Quality to a Ring or Amulet, scaling Strength, Dexterity, and Intelligence modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 3.5,
    accent: "#fbbf24",
    catalystType: "adaptive",
    catalystTag: "attribute",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystAttribute.webp",
  },
  {
    id: "catalyst_necrotic",
    name: "Necrotic Catalyst",
    shortName: "Necrotic Cat.",
    group: "Catalysts",
    description:
      "Adds +5% Minion Quality to a Ring or Amulet, scaling Minion and Spirit modifiers.",
    restriction: "Rings & Amulets",
    costExaltEq: 2.5,
    accent: "#2dd4bf",
    catalystType: "necrotic",
    catalystTag: "minion",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Breach/BreachCatalystNecrotic.webp",
  },
];

export const CURRENCY_MAP: Record<CurrencyId, CurrencyDef> = CURRENCIES.reduce(
  (acc, cur) => {
    acc[cur.id] = cur;
    return acc;
  },
  {} as Record<CurrencyId, CurrencyDef>
);

export const OMENS: OmenDef[] = [
  // Alchemy Omens
  {
    id: "sinistral_alchemy",
    name: "Omen of Sinistral Alchemy",
    appliesTo: "Orb of Alchemy",
    effect:
      "Your next Orb of Alchemy results in the maximum number of Prefix modifiers (3 Prefixes, 1 Suffix).",
    costExaltEq: 12,
    accent: "#facc15",
    exclusiveGroup: "alchemy_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens1Green.webp",
  },
  {
    id: "dextral_alchemy",
    name: "Omen of Dextral Alchemy",
    appliesTo: "Orb of Alchemy",
    effect:
      "Your next Orb of Alchemy results in the maximum number of Suffix modifiers (1 Prefix, 3 Suffixes).",
    costExaltEq: 12,
    accent: "#eab308",
    exclusiveGroup: "alchemy_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens2Green.webp",
  },

  // Regal (Coronation) Omens
  {
    id: "sinistral_coronation",
    name: "Omen of Sinistral Coronation",
    appliesTo: "Regal Orbs",
    effect: "Your next Regal Orb is guaranteed to add a Prefix modifier.",
    costExaltEq: 15,
    accent: "#fbbf24",
    exclusiveGroup: "regal_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens1Red.webp",
  },
  {
    id: "dextral_coronation",
    name: "Omen of Dextral Coronation",
    appliesTo: "Regal Orbs",
    effect: "Your next Regal Orb is guaranteed to add a Suffix modifier.",
    costExaltEq: 15,
    accent: "#f59e0b",
    exclusiveGroup: "regal_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens2Red.webp",
  },
  {
    id: "homogenising_coronation",
    name: "Omen of Homogenising Coronation",
    appliesTo: "Regal Orbs",
    effect:
      "Your next Regal Orb adds a modifier that shares a tag with an existing modifier on the item.",
    costExaltEq: 65,
    accent: "#fde047",
    exclusiveGroup: "regal_homog",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnRegalAddExistingModType.webp",
  },

  // Exalted Omens
  {
    id: "greater_exaltation",
    name: "Omen of Greater Exaltation",
    appliesTo: "Exalted Orbs",
    effect:
      "Your next Exalted Orb adds two random modifiers instead of one (if space permits).",
    costExaltEq: 40,
    accent: "#fb923c",
    exclusiveGroup: "exalt_count",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens1Yellow.webp",
  },
  {
    id: "sinistral_exaltation",
    name: "Omen of Sinistral Exaltation",
    appliesTo: "Exalted Orbs",
    effect: "Your next Exalted Orb is guaranteed to add a Prefix modifier.",
    costExaltEq: 25,
    accent: "#f59e0b",
    exclusiveGroup: "exalt_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens2Yellow.webp",
  },
  {
    id: "dextral_exaltation",
    name: "Omen of Dextral Exaltation",
    appliesTo: "Exalted Orbs",
    effect: "Your next Exalted Orb is guaranteed to add a Suffix modifier.",
    costExaltEq: 25,
    accent: "#d97706",
    exclusiveGroup: "exalt_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens3Yellow.webp",
  },
  {
    id: "homogenising_exaltation",
    name: "Omen of Homogenising Exaltation",
    appliesTo: "Exalted Orbs",
    effect:
      "Your next Exalted Orb adds a modifier that shares a tag with an existing modifier on the item.",
    costExaltEq: 95,
    accent: "#fcd34d",
    exclusiveGroup: "exalt_homog",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnExaltAddExistingModType.webp",
  },
  {
    id: "catalysing_exaltation",
    name: "Omen of Catalysing Exaltation",
    appliesTo: "Exalted Orbs",
    effect:
      "Your next Exalted Orb consumes the item's Catalyst Quality to strongly bias the added modifier toward that Catalyst's tag.",
    costExaltEq: 85,
    accent: "#fb7185",
    exclusiveGroup: "exalt_catalyse",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnExaltConsumeQuality.webp",
  },

  // Annulment Omens
  {
    id: "greater_annulment",
    name: "Omen of Greater Annulment",
    appliesTo: "Orb of Annulment",
    effect: "Your next Orb of Annulment removes two modifiers instead of one.",
    costExaltEq: 35,
    accent: "#fb7185",
    exclusiveGroup: "annul_count",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens1Purple.webp",
  },
  {
    id: "sinistral_annulment",
    name: "Omen of Sinistral Annulment",
    appliesTo: "Orb of Annulment",
    effect: "Your next Orb of Annulment removes only Prefix modifiers.",
    costExaltEq: 55,
    accent: "#f43f5e",
    exclusiveGroup: "annul_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens2Purple.webp",
  },
  {
    id: "dextral_annulment",
    name: "Omen of Dextral Annulment",
    appliesTo: "Orb of Annulment",
    effect: "Your next Orb of Annulment removes only Suffix modifiers.",
    costExaltEq: 55,
    accent: "#e11d48",
    exclusiveGroup: "annul_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens3Purple.webp",
  },

  // Chaos (Erasure & Whittling) Omens
  {
    id: "sinistral_erasure",
    name: "Omen of Sinistral Erasure",
    appliesTo: "Chaos Orbs",
    effect:
      "Your next Chaos Orb removes only a Prefix modifier before adding a new modifier.",
    costExaltEq: 110,
    accent: "#f97316",
    exclusiveGroup: "chaos_target",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens2Dark.webp",
  },
  {
    id: "dextral_erasure",
    name: "Omen of Dextral Erasure",
    appliesTo: "Chaos Orbs",
    effect:
      "Your next Chaos Orb removes only a Suffix modifier before adding a new modifier.",
    costExaltEq: 110,
    accent: "#ea580c",
    exclusiveGroup: "chaos_target",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens3Dark.webp",
  },
  {
    id: "whittling",
    name: "Omen of Whittling",
    appliesTo: "Chaos Orbs",
    effect:
      "Your next Chaos Orb removes the non-fractured modifier with the lowest item level requirement.",
    costExaltEq: 180,
    accent: "#c084fc",
    exclusiveGroup: "chaos_target",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens1Dark.webp",
  },

  // Essence (Crystallisation) Omens
  {
    id: "sinistral_crystallisation",
    name: "Omen of Sinistral Crystallisation",
    appliesTo: "Perfect Essences",
    effect:
      "Your next Perfect Essence removes only a Prefix modifier when applying its Essence modifier.",
    costExaltEq: 45,
    accent: "#38bdf8",
    exclusiveGroup: "essence_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnPerfectEssencePrefix.webp",
  },
  {
    id: "dextral_crystallisation",
    name: "Omen of Dextral Crystallisation",
    appliesTo: "Perfect Essences",
    effect:
      "Your next Perfect Essence removes only a Suffix modifier when applying its Essence modifier.",
    costExaltEq: 45,
    accent: "#0284c7",
    exclusiveGroup: "essence_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnPerfectEssenceSuffix.webp",
  },

  // Abyssal Desecration Omens
  {
    id: "sinistral_necromancy",
    name: "Omen of Sinistral Necromancy",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone is guaranteed to place the Desecrated modifier in a Prefix slot.",
    costExaltEq: 35,
    accent: "#2dd4bf",
    exclusiveGroup: "desecrate_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssAddPrefixes.webp",
  },
  {
    id: "dextral_necromancy",
    name: "Omen of Dextral Necromancy",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone is guaranteed to place the Desecrated modifier in a Suffix slot.",
    costExaltEq: 35,
    accent: "#14b8a6",
    exclusiveGroup: "desecrate_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssAddSuffixes.webp",
  },
  {
    id: "abyssal_echoes",
    name: "Omen of Abyssal Echoes",
    appliesTo: "Well of Souls",
    effect:
      "Allows you to reroll the 3 unveiled Desecrated modifier choices once at the Well of Souls.",
    costExaltEq: 50,
    accent: "#5eead4",
    exclusiveGroup: "desecrate_echo",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssRerollOptions.webp",
  },
  {
    id: "sovereign",
    name: "Omen of the Sovereign",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone guarantees an Ulaman Lich Desecrated modifier among the unveiled choices.",
    costExaltEq: 65,
    accent: "#10b981",
    exclusiveGroup: "desecrate_lich",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssGuarenteedLichTypeMod1.webp",
  },
  {
    id: "liege",
    name: "Omen of the Liege",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone guarantees an Amanamu Lich Desecrated modifier among the unveiled choices.",
    costExaltEq: 65,
    accent: "#06b6d4",
    exclusiveGroup: "desecrate_lich",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssGuarenteedLichTypeMod2.webp",
  },
  {
    id: "blackblooded",
    name: "Omen of the Blackblooded",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone guarantees a Kurgal Lich Desecrated modifier among the unveiled choices.",
    costExaltEq: 65,
    accent: "#8b5cf6",
    exclusiveGroup: "desecrate_lich",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssGuarenteedLichTypeMod3.webp",
  },
  {
    id: "putrefaction",
    name: "Omen of Putrefaction",
    appliesTo: "Abyssal Bones",
    effect:
      "Your next Abyssal Bone replaces all modifiers on the item with Desecrated modifiers and Corrupts it.",
    costExaltEq: 90,
    accent: "#84cc16",
    exclusiveGroup: "desecrate_putrefaction",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAbyssVeilAllAndCorrupt.webp",
  },
  {
    id: "light",
    name: "Omen of Light",
    appliesTo: "Orb of Annulment",
    effect:
      "Your next Orb of Annulment targets and removes only a Desecrated modifier.",
    costExaltEq: 70,
    accent: "#fef9c3",
    exclusiveGroup: "annul_side",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnAnnulRemoveAbyssMod.webp",
  },

  // Corruption, Divine & Sanctification Omens
  {
    id: "corruption",
    name: "Omen of Corruption",
    appliesTo: "Vaal Orb",
    effect:
      "Removes the 'no change' outcome from your next Vaal Orb, guaranteeing a dramatic Corruption result.",
    costExaltEq: 60,
    accent: "#ef4444",
    exclusiveGroup: "vaal_corrupt",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/VoodooOmens3Red.webp",
  },
  {
    id: "blessed",
    name: "Omen of the Blessed",
    appliesTo: "Divine Orb",
    effect:
      "Your next Divine Orb rerolls the numeric values of Implicit modifiers as well as explicit modifiers.",
    costExaltEq: 110,
    accent: "#fef08a",
    exclusiveGroup: "divine_omen",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnDivineRerollImplicits.webp",
  },
  {
    id: "sanctification",
    name: "Omen of Sanctification",
    appliesTo: "Divine Orb",
    effect:
      "Your next Divine Orb Sanctifies the item, multiplying modifier values (0.8x–1.2x) and permanently locking it without corrupting.",
    costExaltEq: 165,
    accent: "#fde047",
    exclusiveGroup: "divine_omen",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/Omens/OmenOnDivineSanctify.webp",
  },
];

export const OMEN_MAP: Record<OmenId, OmenDef> = OMENS.reduce(
  (acc, omen) => {
    acc[omen.id] = omen;
    return acc;
  },
  {} as Record<OmenId, OmenDef>
);
