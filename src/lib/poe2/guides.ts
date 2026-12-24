import type { CraftingGuide } from "./types";

export const CRAFTING_GUIDES: CraftingGuide[] = [
  {
    id: "beginner_dualstring_bow",
    title: "League-Start Dualstring Bow",
    subtitle: "High-pDPS progression bow using Essences & Greater Orbs",
    difficulty: "Beginner",
    estimatedBudget: "15–35 Exalts",
    targetBaseId: "dualstring_bow",
    targetIlvl: 78,
    tags: ["Bow", "League Start", "Physical", "Essence"],
    summary:
      "Dualstring Bow's implicit (+1 Arrow) carries clear speed into red-tier Waystones. Use Essence of Abrasion and Greater Orbs to reliably build a 400+ pDPS bow without spending expensive Omens.",
    steps: [
      {
        title: "Prep the Base with Quality & Sockets",
        currency: "Quality Currency (+5%) & Artificer's Orb",
        explanation:
          "Apply Quality to 20% and punch 2 Rune Sockets with Artificer's Orbs before rolling. On a Dualstring Bow, quality multiplies local Physical Damage directly.",
        tip: "Buy an ilvl 77+ base so Flaring (T1 Flat Phys) and high-tier % Phys are unlocked.",
      },
      {
        title: "Guarantee Physical Damage on Magic Upgrade",
        currency: "Essence of Abrasion",
        explanation:
          "Use Essence of Abrasion on the Normal base to force a Physical prefix (% Physical Damage, Hybrid % Phys/Acc, or Flat Physical). If you hit a low tier, grab a fresh base.",
      },
      {
        title: "Add a Second High-Tier Modifier",
        currency: "Greater Orb of Augmentation",
        explanation:
          "Because Greater Augmentation enforces a minimum mod level of 50+, it cuts out low-tier junk when filling the second Magic slot—aiming for Attack Speed, Critical Hit Chance, or a second Phys prefix.",
      },
      {
        title: "Promote to Rare with Greater Regal",
        currency: "Greater Regal Orb",
        explanation:
          "Upgrade to Rare with a level 35+ guaranteed third modifier. If you land two strong Physical prefixes plus either Attack Speed or Crit, you have a keeper.",
      },
      {
        title: "Finish with Exalts & Iron Runes",
        currency: "Exalted Orb / Greater Exalted Orb",
        explanation:
          "Fill remaining affixes with Exalted Orbs and socket two Iron Runes (+40% total local Physical Damage) to spike DPS immediately.",
        tip: "Skip Vaal Orbing your only usable bow until you have a backup ready.",
      },
    ],
  },
  {
    id: "endgame_gemini_bow",
    title: "Mirror-Tier Gemini Bow (Omens & Desecration)",
    subtitle: "Deterministic triple-prefix + +4 Projectile Skills bow via Fracturing, Homogenising & Well of Souls",
    difficulty: "Endgame",
    estimatedBudget: "800–1,600+ Exalts",
    targetBaseId: "gemini_bow",
    targetIlvl: 82,
    tags: ["Bow", "Endgame", "Omens", "Desecration", "Fracturing"],
    summary:
      "Gemini Bow is the premier endgame bow base. Combine Perfect Transmute/Augment fishing, Fracturing Orb lock-in, Homogenising Exaltation, and an Abyssal Preserved Jawbone to forge a 6-mod monster.",
    steps: [
      {
        title: "Fish for T1 Merciless or Flaring on ilvl 82 Base",
        currency: "Perfect Orb of Transmutation & Perfect Orb of Augmentation",
        explanation:
          "Start on an ilvl 82 Gemini Bow (unlocks T1 Merciless 170–179% Phys). Use Perfect Transmutation (ilvl 70+ floor) to fish for T1 % Physical or T1 Flat Physical.",
        tip: "Never waste a Fracturing Orb on anything below T1 on an endgame base.",
      },
      {
        title: "Fill to 4 Mods & Lock the T1 Anchor",
        currency: "Regal Orb, Exalted Orb & Fracturing Orb",
        explanation:
          "Bring the item to 4 modifiers and apply a Fracturing Orb for a 1-in-4 shot to permanently lock your T1 Merciless or Flaring prefix.",
      },
      {
        title: "Force Complementary Physical Prefixes",
        currency: "Perfect Exalted Orb",
        omen: "Omen of Sinistral Exaltation + Omen of Homogenising Exaltation",
        explanation:
          "With a fractured Physical prefix, pair Sinistral Exaltation (Prefix only) and Homogenising Exaltation (shared 'physical'/'attack' tag) with a Perfect Exalted Orb to heavily weight the remaining Physical prefixes.",
      },
      {
        title: "Target-Prune Low-Tier Misses with Whittling",
        currency: "Perfect Chaos Orb",
        omen: "Omen of Whittling",
        explanation:
          "Whenever an Exalt lands a lower-ilvl filler mod, activate Omen of Whittling so your Chaos Orb deterministically removes only the lowest-ilvl non-fractured modifier.",
      },
      {
        title: "Unveil a Lich Suffix at the Well of Souls",
        currency: "Preserved Jawbone",
        omen: "Omen of Dextral Necromancy + Omen of Abyssal Echoes",
        explanation:
          "Once prefixes are locked, use a Preserved Jawbone with Dextral Necromancy to force a Desecrated Suffix, then use Abyssal Echoes for a free reroll to hunt Ulaman's Attack Speed + Onslaught or Amanamu's Crit Damage + Wither.",
        tip: "If the unveil misses completely, Omen of Light + Orb of Annulment cleanly strips only the Desecrated mod so you can retry safely.",
      },
      {
        title: "Divine to Near-Max & Sanctify",
        currency: "Divine Orb & Vaal Orb",
        omen: "Omen of the Blessed",
        explanation:
          "Divine the numeric rolls into the top 90th percentile, socket two Iron Runes (or Soul Cores), and finish with Omen of the Blessed + Vaal Orb for a safe Sanctified boost.",
      },
    ],
  },
  {
    id: "endgame_es_body_armour",
    title: "Endgame 900+ ES Expert Hexer's Robe",
    subtitle: "Stacking triple Energy Shield prefixes + Spirit/Resistances",
    difficulty: "Intermediate",
    estimatedBudget: "120–300 Exalts",
    targetBaseId: "expert_hexers_robe",
    targetIlvl: 82,
    tags: ["Body Armour", "Energy Shield", "Essence", "Desecration"],
    summary:
      "Expert Hexer's Robe boasts the highest base Energy Shield in PoE 2 1.0. Build triple Defence prefixes first, then sculpt Resistances and Spirit suffixes safely using Dextral Omens.",
    steps: [
      {
        title: "Quality to 20% & 2 Sockets",
        currency: "Quality Currency (+5%) & Artificer's Orb",
        explanation:
          "Quality acts as a local multiplier on Energy Shield. Max out Quality to 20% and open both Rune Sockets upfront.",
      },
      {
        title: "Roll High-Tier Defence Prefix",
        currency: "Essence of Enhancement / Perfect Orb of Transmutation",
        explanation:
          "Roll until you hit T1/T2 Unassailable (% Armour/Evasion/ES) or T1/T2 Resplendent (Flat ES). On ilvl 82, both T1 tiers are unlocked.",
      },
      {
        title: "Complete the Defence Prefixes",
        currency: "Greater Exalted Orb / Perfect Exalted Orb",
        omen: "Omen of Sinistral Exaltation + Omen of Homogenising Exaltation",
        explanation:
          "Use Sinistral + Homogenising Exaltation while only Defence-tagged prefixes are present so the new prefix shares the 'defence'/'energy_shield' tag.",
      },
      {
        title: "Add Kurgal's ES Recharge via Preserved Rib",
        currency: "Preserved Rib",
        omen: "Omen of Sinistral Necromancy + Omen of Abyssal Echoes",
        explanation:
          "If your third prefix is open, Desecrate a prefix with a Preserved Rib to hunt Kurgal's Flat ES + Faster Start of ES Recharge.",
      },
      {
        title: "Sculpt Resistances & Chaos Res Suffixes",
        currency: "Greater Chaos Orb / Greater Exalted Orb",
        omen: "Omen of Dextral Erasure / Omen of Dextral Annulment",
        explanation:
          "With prefixes complete, use Dextral Erasure or Dextral Annulment to reroll suffixes without ever risking your triple-ES prefixes until you land T1/T2 Elemental + Chaos Resistances.",
      },
    ],
  },
  {
    id: "high_dps_spell_wand",
    title: "Endgame +5 Spell Level Siphoning Wand",
    subtitle: "Hunting +5 Spell Skills, T1 Spell Damage & Gain Extra Elemental",
    difficulty: "Endgame",
    estimatedBudget: "250–600 Exalts",
    targetBaseId: "siphoning_wand",
    targetIlvl: 81,
    tags: ["Wand", "Caster", "Gem Levels", "Homogenising"],
    summary:
      "+5 to Level of all Spell Skills (ilvl 81+) is the single largest DPS multiplier for PoE 2 casters. Start by securing the +5 suffix, then deterministically build Spell Damage, Gain Extra Damage, and Cast Speed.",
    steps: [
      {
        title: "Acquire ilvl 81+ Siphoning Wand & Fish for +5 Spells",
        currency: "Perfect Orb of Transmutation & Perfect Orb of Augmentation",
        explanation:
          "You MUST use ilvl 81+ to unlock T1 'of the Archmage' (+5 to Level of all Spell Skills). Perfect Transmute/Augment eliminates sub-70 tiers and dramatically improves odds.",
        tip: "If you hit +4/+5 Spells alongside T1 Cast Speed or T1 Spell Crit, stop immediately and Regal.",
      },
      {
        title: "Homogenise the Regal for Caster Synergy",
        currency: "Perfect Regal Orb",
        omen: "Omen of Homogenising Coronation",
        explanation:
          "Since +5 Spell Skills carries the 'caster' tag, Homogenising Coronation forces your Regal Orb to roll another Caster-tagged modifier (Spell Damage, Gain Extra Elemental, Cast Speed, or Spell Crit).",
      },
      {
        title: "Fracture +5 Spell Skills (Optional High-Budget)",
        currency: "Fracturing Orb",
        explanation:
          "For mirror-tier projects, fill to 4 modifiers and Fracture. Locking +5 Spell Skills lets you freely spam Perfect Essence of Sorcery or Perfect Chaos Orbs on the remaining slots.",
      },
      {
        title: "Lock Spell Damage with Perfect Essence of Sorcery",
        currency: "Perfect Essence of Sorcery",
        omen: "Omen of Sinistral Crystallisation",
        explanation:
          "If your prefixes are weak, pair Perfect Essence of Sorcery with Sinistral Crystallisation so it only removes a bad Prefix while guaranteeing high-tier Spell Damage.",
      },
      {
        title: "Finish with Preserved Jawbone & Kurgal Unveil",
        currency: "Preserved Jawbone",
        omen: "Omen of Sinistral Necromancy + Omen of Abyssal Echoes",
        explanation:
          "Desecrate an open prefix for Kurgal's Spell Damage + Gain Non-Chaos as Extra Chaos or Amanamu's Gain Extra Chaos Damage to multiply your spell base damage.",
      },
    ],
  },
  {
    id: "endgame_breach_ring",
    title: "50% Quality Endgame Breach Ring",
    subtitle: "Maximizing flat attack damage, life, and attributes on PoE 2's highest-ceiling ring",
    difficulty: "Intermediate",
    estimatedBudget: "80–220 Exalts",
    targetBaseId: "breach_ring",
    targetIlvl: 82,
    tags: ["Ring", "Breach", "Catalysts", "Attributes"],
    summary:
      "Breach Rings allow up to 50% Quality instead of 20%, scaling tagged modifiers far beyond normal rings. Craft clean Life + Flat Damage prefixes and All-Attributes/Resistance suffixes, then crank Quality to 50%.",
    steps: [
      {
        title: "Raise Quality to 50%",
        currency: "Quality Currency (+5%)",
        explanation:
          "Breach Ring's implicit raises its Quality cap to 50%. Apply Quality currency repeatedly until the ring reaches 50% Quality.",
      },
      {
        title: "Seed a Core Prefix with Essences",
        currency: "Essence of the Body / Essence of Abrasion",
        explanation:
          "Start with Essence of the Body for guaranteed Life or Essence of Abrasion/Electricity for flat Attack damage on your Normal ilvl 82 Breach Ring.",
      },
      {
        title: "Force Prefix Expansion with Sinistral Coronation",
        currency: "Greater Regal Orb",
        omen: "Omen of Sinistral Coronation",
        explanation:
          "When upgrading a 2-mod Magic Breach Ring to Rare, use Sinistral Coronation to guarantee a Prefix roll and pursue double Flat Damage + Life.",
      },
      {
        title: "Fill Suffixes with Dextral Exaltation",
        currency: "Greater Exalted Orb / Perfect Exalted Orb",
        omen: "Omen of Dextral Exaltation",
        explanation:
          "Once prefixes are strong, use Dextral Exaltation to fill suffixes with T1 All Attributes, Chaos Resistance, or Elemental Resistances.",
      },
      {
        title: "Desecrate the Final Slot with Preserved Collarbone",
        currency: "Preserved Collarbone",
        omen: "Omen of Dextral Necromancy + Omen of Abyssal Echoes",
        explanation:
          "Leave 1 suffix open and apply a Preserved Collarbone to hunt Amanamu's All Attributes + Chaos Resistance or Ulaman's dual Fire + Chaos Resistance.",
      },
    ],
  },
  {
    id: "whittling_homogenising_mastery",
    title: "Omen of Whittling & Homogenising Mastery",
    subtitle: "Surgical modifier isolation on a Gothic Quarterstaff using ilvl manipulation & tag locking",
    difficulty: "Endgame",
    estimatedBudget: "400–900 Exalts",
    targetBaseId: "gothic_quarterstaff",
    targetIlvl: 82,
    tags: ["Quarterstaff", "Omens", "Whittling", "Homogenising", "Advanced"],
    summary:
      "Master PoE 2 1.0's two most powerful metamods: Homogenising Exaltation (forcing tag matches) and Omen of Whittling (deleting the lowest-ilvl modifier). This technique applies to every endgame weapon.",
    steps: [
      {
        title: "Establish a Pure-Tag 2-Mod Foundation",
        currency: "Perfect Orb of Transmutation & Perfect Orb of Augmentation",
        explanation:
          "On an ilvl 82 Gothic Quarterstaff (11.5% base Crit!), roll until you have only Attack/Physical/Critical tags—for example T1 Merciless (% Phys, ilvl 82) + T1 of Incision (Crit Chance, ilvl 81).",
        tip: "Avoid dead tags like Mana on Kill or Attribute suffixes early—they pollute the Homogenising tag pool!",
      },
      {
        title: "Chain Homogenising Coronation & Exaltation",
        currency: "Perfect Regal Orb & Perfect Exalted Orb",
        omen: "Omen of Homogenising Coronation / Omen of Homogenising Exaltation",
        explanation:
          "Because every existing modifier has 'physical', 'attack', or 'critical' tags, Homogenising guarantees the new modifier shares one of those tags—dramatically spiking odds of Flaring, Dictator's, Crit Damage Bonus, or Attack Speed.",
      },
      {
        title: "Inspect Modifier Item Levels Before Chaos Crafting",
        currency: "Greater Chaos Orb / Perfect Chaos Orb",
        omen: "Omen of Whittling",
        explanation:
          "Omen of Whittling ALWAYS removes the non-fractured modifier with the lowest ilvl requirement. If you rolled a T4 Accuracy (ilvl 24) alongside ilvl 77–82 T1 mods, Whittling removes ONLY that T4 Accuracy with 100% certainty.",
        tip: "Always check the ilvl badge on every mod before clicking Chaos! Ties are broken randomly among lowest-ilvl mods.",
      },
      {
        title: "Swap Unwanted Sides with Sinistral/Dextral Erasure",
        currency: "Perfect Chaos Orb",
        omen: "Omen of Dextral Erasure",
        explanation:
          "When all 3 Prefixes are T1 (Merciless + Dictator's + Flaring) and you need better Suffixes, switch from Whittling to Dextral Erasure so Chaos Orbs only ever touch Suffixes.",
      },
      {
        title: "Safe Reset of Desecrated Misses with Omen of Light",
        currency: "Preserved Jawbone & Orb of Annulment",
        omen: "Omen of Light",
        explanation:
          "Finish the 6th slot with a Preserved Jawbone. If the Well of Souls unveil misses your target Lich mod, activate Omen of Light + Orb of Annulment to delete ONLY the Desecrated mod without risking your 5 finished affixes.",
      },
    ],
  },
];
