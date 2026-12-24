import type { AnointNotable } from "./types";

export interface LiquidEmotionDef {
  id: string;
  name: string;
  tier: number;
  accent: string;
  iconUrl?: string;
}

export const LIQUID_EMOTIONS: LiquidEmotionDef[] = [
  {
    id: "ire",
    name: "Diluted Liquid Ire",
    tier: 1,
    accent: "#ef4444",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DilutedDistilledIre.webp",
  },
  {
    id: "guilt",
    name: "Diluted Liquid Guilt",
    tier: 2,
    accent: "#94a3b8",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DilutedDistilledGuilt.webp",
  },
  {
    id: "greed",
    name: "Diluted Liquid Greed",
    tier: 3,
    accent: "#eab308",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DilutedDistilledGreed.webp",
  },
  {
    id: "paranoia",
    name: "Liquid Paranoia",
    tier: 4,
    accent: "#a855f7",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DistilledParanoia.webp",
  },
  {
    id: "envy",
    name: "Liquid Envy",
    tier: 5,
    accent: "#22c55e",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DistilledEnvy.webp",
  },
  {
    id: "disgust",
    name: "Liquid Disgust",
    tier: 6,
    accent: "#84cc16",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DistilledDisgust.webp",
  },
  {
    id: "despair",
    name: "Liquid Despair",
    tier: 7,
    accent: "#6366f1",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/DistilledDespair.webp",
  },
  {
    id: "fear",
    name: "Concentrated Liquid Fear",
    tier: 8,
    accent: "#c084fc",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/ConcentratedDistilledFear.webp",
  },
  {
    id: "suffering",
    name: "Concentrated Liquid Suffering",
    tier: 9,
    accent: "#f43f5e",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/ConcentratedDistilledSuffering.webp",
  },
  {
    id: "isolation",
    name: "Concentrated Liquid Isolation",
    tier: 10,
    accent: "#38bdf8",
    iconUrl:
      "https://cdn.poe2db.tw/image/Art/2DItems/Currency/DistilledEmotions/ConcentratedDistilledIsolation.webp",
  },
];

export const ANOINT_NOTABLES: AnointNotable[] = [
  // Elemental / Caster / Mana
  {
    id: "catalysis",
    name: "Catalysis",
    emotions: ["despair", "fear", "suffering"],
    effects: [
      "20% increased Elemental Damage with Attacks",
      "5% of Physical Damage from Hits taken as a random Element",
    ],
  },
  {
    id: "well_of_power",
    name: "Well of Power",
    emotions: ["paranoia", "despair", "fear"],
    effects: [
      "15% increased maximum Mana",
      "20% increased Mana Regeneration Rate",
    ],
  },
  {
    id: "stormcharged",
    name: "Stormcharged",
    emotions: ["greed", "envy", "despair"],
    effects: [
      "40% increased Elemental Damage if you've dealt a Critical Hit Recently",
      "20% increased Critical Hit Chance",
    ],
  },
  {
    id: "pure_power",
    name: "Pure Power",
    emotions: ["disgust", "despair", "suffering"],
    effects: [
      "2% increased Lightning Damage per 10 Intelligence",
    ],
  },
  {
    id: "wild_storm",
    name: "Wild Storm",
    emotions: ["envy", "fear", "isolation"],
    effects: [
      "15% more Maximum Lightning Damage",
    ],
  },
  {
    id: "lightning_rod",
    name: "Lightning Rod",
    emotions: ["paranoia", "suffering", "isolation"],
    effects: [
      "30% increased Lightning Damage",
      "Lightning Damage with Non-Critical Hits is Lucky",
    ],
  },
  {
    id: "spaghetti_bolt",
    name: "Spaghettification",
    emotions: ["fear", "suffering", "isolation"],
    effects: [
      "3% increased Movement Speed",
      "29% increased Chaos Damage",
      "-13% to Chaos Resistance",
      "23% increased Light Radius",
      "7% increased Attributes",
    ],
  },
  {
    id: "arcane_intensity",
    name: "Arcane Intensity",
    emotions: ["greed", "disgust", "fear"],
    effects: [
      "3% increased Spell Damage per 100 Maximum Mana",
    ],
  },
  {
    id: "raw_mana",
    name: "Raw Mana",
    emotions: ["guilt", "paranoia", "envy"],
    effects: [
      "12% increased maximum Mana",
      "10% increased Mana Cost of Skills",
    ],
  },
  {
    id: "conservatism",
    name: "Conservative Casting",
    emotions: ["ire", "greed", "paranoia"],
    effects: [
      "20% increased Mana Regeneration Rate",
      "8% reduced Mana Cost of Skills",
    ],
  },
  {
    id: "breath_of_ice",
    name: "Breath of Ice",
    emotions: ["guilt", "envy", "despair"],
    effects: [
      "30% increased Cold Damage",
      "20% increased Freeze Buildup",
    ],
  },
  {
    id: "breath_of_fire",
    name: "Breath of Fire",
    emotions: ["ire", "greed", "envy"],
    effects: [
      "30% increased Fire Damage",
      "20% increased Magnitude of Ignite you inflict",
    ],
  },
  {
    id: "exploited_weakness",
    name: "Exploit the Elements",
    emotions: ["paranoia", "envy", "disgust"],
    effects: [
      "30% increased Damage with Hits against Enemies affected by Elemental Ailments",
      "15% increased Elemental Ailment Threshold",
    ],
  },

  // Attack / Bow / Crossbow / Crit
  {
    id: "deadly_force",
    name: "Deadly Force",
    emotions: ["greed", "paranoia", "fear"],
    effects: [
      "30% increased Damage if you've dealt a Critical Hit in the past 8 seconds",
      "12% increased Critical Hit Chance",
    ],
  },
  {
    id: "falcon_dive",
    name: "Falcon Dive",
    emotions: ["envy", "disgust", "fear"],
    effects: [
      "1% increased Attack Speed per 250 Accuracy Rating",
    ],
  },
  {
    id: "savagery",
    name: "Savagery",
    emotions: ["ire", "paranoia", "suffering"],
    effects: [
      "+1 to Maximum Frenzy Charges",
      "50% increased Evasion if you've consumed a Frenzy Charge Recently",
    ],
  },
  {
    id: "frenetic",
    name: "Frenetic",
    emotions: ["greed", "despair", "suffering"],
    effects: [
      "5% chance that if you would gain Frenzy Charges, you instead gain up to your maximum number of Frenzy Charges",
      "+1 to Maximum Frenzy Charges",
    ],
  },
  {
    id: "heartstopping",
    name: "Heartstopping",
    emotions: ["paranoia", "disgust", "suffering"],
    effects: [
      "+1% to Critical Hit Chance",
      "15% increased Critical Damage Bonus",
    ],
  },
  {
    id: "direct_approach",
    name: "Direct Approach",
    emotions: ["ire", "guilt", "envy"],
    effects: [
      "40% increased Critical Hit Chance against Enemies that are affected by no Elemental Ailments",
    ],
  },
  {
    id: "killer_instinct",
    name: "Killer Instinct",
    emotions: ["ire", "greed", "disgust"],
    effects: [
      "30% increased Attack Damage when on Full Life",
      "50% increased Attack Damage when on Low Life",
    ],
  },
  {
    id: "feathered_fletching",
    name: "Feathered Fletching",
    emotions: ["guilt", "greed", "envy"],
    effects: [
      "Increases and Reductions to Projectile Speed also apply to Damage with Bows",
    ],
  },
  {
    id: "master_fletcher",
    name: "Master Fletcher",
    emotions: ["envy", "despair", "fear"],
    effects: [
      "30% increased Bonuses gained from Equipped Quiver",
    ],
  },
  {
    id: "heavy_ammunition",
    name: "Heavy Ammunition",
    emotions: ["ire", "disgust", "despair"],
    effects: [
      "40% increased Projectile Damage",
      "40% increased Projectile Stun Buildup",
      "8% reduced Attack Speed",
    ],
  },
  {
    id: "crushing_verdict",
    name: "Crushing Verdict",
    emotions: ["ire", "envy", "fear"],
    effects: [
      "50% increased Attack Damage",
      "30% increased Stun Buildup",
      "5% reduced Attack Speed",
    ],
  },

  // Defence / Energy Shield / Armour / Evasion
  {
    id: "patient_barrier",
    name: "Patient Barrier",
    emotions: ["guilt", "despair", "fear"],
    effects: [
      "60% increased maximum Energy Shield",
      "20% slower start of Energy Shield Recharge",
    ],
  },
  {
    id: "heavy_buffer",
    name: "Heavy Buffer",
    emotions: ["guilt", "paranoia", "despair"],
    effects: [
      "40% increased maximum Energy Shield",
      "Damage taken bypasses 10% of Energy Shield",
    ],
  },
  {
    id: "eternal_youth_notable",
    name: "Melding",
    emotions: ["envy", "despair", "suffering"],
    effects: [
      "40% increased maximum Energy Shield",
      "10% reduced maximum Mana",
    ],
  },
  {
    id: "spectral_ward",
    name: "Spectral Ward",
    emotions: ["paranoia", "envy", "fear"],
    effects: [
      "+1 to Maximum Energy Shield per 12 Evasion Rating on Equipped Body Armour",
    ],
  },
  {
    id: "subterfuge_mask",
    name: "Subterfuge Mask",
    emotions: ["greed", "envy", "fear"],
    effects: [
      "+2 to Evasion Rating per 1 Maximum Energy Shield on Equipped Helmet",
    ],
  },
  {
    id: "general_electric",
    name: "Enhanced Reflexes",
    emotions: ["ire", "guilt", "greed"],
    effects: [
      "30% increased Evasion Rating",
      "8% increased Dexterity",
    ],
  },
  {
    id: "prism_guard",
    name: "Prism Guard",
    emotions: ["greed", "disgust", "despair"],
    effects: [
      "+1% to all Maximum Elemental Resistances",
      "10% increased Armour",
    ],
  },
  {
    id: "unnatural_resilience",
    name: "Unnatural Resilience",
    emotions: ["ire", "fear", "suffering"],
    effects: [
      "+2% to Maximum Fire Resistance",
      "30% increased Fire Resistance",
    ],
  },
  {
    id: "blade_catcher",
    name: "Blade Catcher",
    emotions: ["guilt", "disgust", "despair"],
    effects: [
      "Take 25% reduced Extra Damage from Critical Hits",
      "25% increased Armour",
    ],
  },

  // Minions / Spirit / Utility
  {
    id: "lord_of_horrors",
    name: "Lord of Horrors",
    emotions: ["despair", "suffering", "isolation"],
    effects: [
      "Minions have 12% reduced Reservation",
    ],
  },
  {
    id: "necrotised_flesh",
    name: "Necrotised Flesh",
    emotions: ["guilt", "envy", "disgust"],
    effects: [
      "Minions have 40% increased maximum Life",
      "Minions have 10% reduced Life Recovery Rate",
    ],
  },
  {
    id: "polymathy",
    name: "Polymathy",
    emotions: ["disgust", "fear", "isolation"],
    effects: [
      "10% increased Attributes",
    ],
  },
];
