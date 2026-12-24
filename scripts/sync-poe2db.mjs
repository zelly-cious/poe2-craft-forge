#!/usr/bin/env node
/**
 * PoE2DB 1.0 Full-Catalog Sync Script
 * Fetches live Path of Exile 2 (1.0) item bases, modifiers, desecrated modifiers,
 * and CDN icon URLs from https://poe2db.tw/us/ for all 34 item classes, plus
 * Currencies, Omens, Runes/Soul Cores, and Liquid Emotions.
 *
 * Outputs:
 *   - public/data/poe2/classes/<slug>.json  (Poe2ClassCatalog)
 *   - public/data/poe2/manifest.json        (Poe2DataManifest)
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "data", "poe2");
const CLASSES_DIR = path.join(OUT_DIR, "classes");

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

/** @type {Array<{ slug: string; subClass: string; category: string; modSlugs?: string[]; tableMods?: { normalId: string; desecratedId?: string }; maxSockets: number }>} */
const CLASS_SPECS = [
  // One-Handed Weapons
  { slug: "Claws", subClass: "Claw", category: "weapon", maxSockets: 1 },
  { slug: "Daggers", subClass: "Dagger", category: "weapon", maxSockets: 1 },
  { slug: "Wands", subClass: "Wand", category: "weapon", maxSockets: 1 },
  { slug: "One_Hand_Swords", subClass: "One Hand Sword", category: "weapon", maxSockets: 1 },
  { slug: "One_Hand_Axes", subClass: "One Hand Axe", category: "weapon", maxSockets: 1 },
  { slug: "One_Hand_Maces", subClass: "One Hand Mace", category: "weapon", maxSockets: 1 },
  { slug: "Sceptres", subClass: "Sceptre", category: "weapon", maxSockets: 1 },
  { slug: "Spears", subClass: "Spear", category: "weapon", maxSockets: 1 },
  { slug: "Flails", subClass: "Flail", category: "weapon", maxSockets: 1 },

  // Two-Handed Weapons
  { slug: "Bows", subClass: "Bow", category: "weapon", maxSockets: 2 },
  { slug: "Staves", subClass: "Staff", category: "weapon", maxSockets: 2 },
  { slug: "Two_Hand_Swords", subClass: "Two Hand Sword", category: "weapon", maxSockets: 2 },
  { slug: "Two_Hand_Axes", subClass: "Two Hand Axe", category: "weapon", maxSockets: 2 },
  { slug: "Two_Hand_Maces", subClass: "Two Hand Mace", category: "weapon", maxSockets: 2 },
  { slug: "Quarterstaves", subClass: "Quarterstaff", category: "weapon", maxSockets: 2 },
  { slug: "Crossbows", subClass: "Crossbow", category: "weapon", maxSockets: 2 },
  { slug: "Traps", subClass: "Trap", category: "weapon", maxSockets: 2 },
  { slug: "Talismans", subClass: "Talisman", category: "weapon", maxSockets: 2 },

  // Off-hand
  { slug: "Quivers", subClass: "Quiver", category: "offhand", maxSockets: 0 },
  { slug: "Tower_Shields", subClass: "Tower Shield", category: "offhand", maxSockets: 1 },
  { slug: "Targes", subClass: "Targe", category: "offhand", maxSockets: 1 },
  { slug: "Bucklers", subClass: "Buckler", category: "offhand", maxSockets: 1 },
  { slug: "Crest_Shields", subClass: "Crest Shield", category: "offhand", maxSockets: 1 },
  { slug: "Foci", subClass: "Focus", category: "offhand", maxSockets: 1 },

  // Armour (mods live on _str / _dex / _int sub-pages)
  {
    slug: "Body_Armours",
    subClass: "Body Armour",
    category: "armour",
    modSlugs: ["Body_Armours_str", "Body_Armours_dex", "Body_Armours_int"],
    maxSockets: 2,
  },
  {
    slug: "Helmets",
    subClass: "Helmet",
    category: "armour",
    modSlugs: ["Helmets_str", "Helmets_dex", "Helmets_int"],
    maxSockets: 1,
  },
  {
    slug: "Gloves",
    subClass: "Gloves",
    category: "armour",
    modSlugs: ["Gloves_str", "Gloves_dex", "Gloves_int"],
    maxSockets: 1,
  },
  {
    slug: "Boots",
    subClass: "Boots",
    category: "armour",
    modSlugs: ["Boots_str", "Boots_dex", "Boots_int"],
    maxSockets: 1,
  },

  // Jewellery
  { slug: "Rings", subClass: "Ring", category: "jewellery", maxSockets: 0 },
  { slug: "Amulets", subClass: "Amulet", category: "jewellery", maxSockets: 0 },
  { slug: "Belts", subClass: "Belt", category: "jewellery", maxSockets: 0 },

  // Endgame / Jewels
  {
    slug: "Jewels",
    subClass: "Jewel",
    category: "jewel",
    modSlugs: ["Ruby", "Emerald", "Sapphire"],
    maxSockets: 0,
  },
  {
    slug: "Waystones",
    subClass: "Waystone",
    category: "waystone",
    tableMods: { normalId: "WaystonesMods", desecratedId: "DesecratedWaystoneMods" },
    maxSockets: 0,
  },
  {
    slug: "Tablet",
    subClass: "Tablet",
    category: "tablet",
    tableMods: { normalId: "PrecursorTowersMods" },
    maxSockets: 0,
  },
];

const VALID_MOD_TAGS = new Set([
  "life",
  "mana",
  "defence",
  "armour",
  "evasion",
  "energy_shield",
  "physical",
  "fire",
  "cold",
  "lightning",
  "chaos",
  "elemental",
  "attack",
  "caster",
  "speed",
  "critical",
  "attribute",
  "resistance",
  "gem",
  "spirit",
  "minion",
  "desecrated",
  "ailment",
  "waystone",
  "tablet",
  "jewel",
]);

const TAG_ALIASES = {
  damage: "attack",
  physical_damage: "physical",
  elemental_damage: "elemental",
  fire_damage: "fire",
  cold_damage: "cold",
  lightning_damage: "lightning",
  chaos_damage: "chaos",
  defences: "defence",
  energy_shield: "energy_shield",
  armour: "armour",
  evasion: "evasion",
  resistances: "resistance",
  elemental_resistance: "resistance",
  chaos_resistance: "chaos",
  attributes: "attribute",
  crit: "critical",
  critical: "critical",
  gem_level: "gem",
  bleed: "ailment",
  poison: "ailment",
  ignite: "ailment",
  freeze: "ailment",
  shock: "ailment",
  chill: "ailment",
  electrocute: "ailment",
  ailment: "ailment",
  resource: "life",
  flask: "life",
};

async function fetchHtml(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
      });
      if (!res.ok) {
        if (attempt < retries && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        return { ok: false, status: res.status, html: "" };
      }
      return { ok: true, status: res.status, html: await res.text() };
    } catch (err) {
      if (attempt === retries) {
        return { ok: false, status: 0, html: "", error: err.message };
      }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  return { ok: false, status: 0, html: "" };
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function stripTags(html) {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, ", ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Parses PoE2DB mod HTML string (containing `<span class="mod-value">...</span>`)
 * into `{ template, values }` where each rolled number/range becomes `#` and
 * `values` holds `[min, max]` tuples.
 */
function parseModHtml(modHtml) {
  const values = [];
  // Unwrap nested <span class="ndash">—</span> before matching outer <span class="mod-value">...</span>
  const unwrapped = modHtml.replace(
    /<span\s+class=["']ndash["'][^>]*>([\s\S]*?)<\/span>/gi,
    "$1"
  );
  // First replace <span class="mod-value">...</span> blocks cleanly
  const withPlaceholders = unwrapped.replace(
    /<span\s+class=["']mod-value["'][^>]*>([\s\S]*?)<\/span>/gi,
    (_, inner) => {
      const clean = stripTags(inner);
      // Check for prefix sign like + or -
      const signMatch = clean.match(/^([+-]?)(.*)$/);
      const sign = signMatch ? signMatch[1] : "";
      const rest = signMatch ? signMatch[2].trim() : clean;

      // Range: (5—8) or 5—8 or (5.5–8.5)
      const rangeMatch = rest.match(
        /^\(?(-?\d+(?:\.\d+)?)\s*[—–-]\s*(-?\d+(?:\.\d+)?)\)?$/
      );
      if (rangeMatch) {
        const a = Number(rangeMatch[1]);
        const b = Number(rangeMatch[2]);
        values.push([Math.min(a, b), Math.max(a, b)]);
        return `${sign}#`;
      }

      // Single number: 15 or +15 or 1.5
      const singleMatch = rest.match(/^\(?(-?\d+(?:\.\d+)?)\)?$/);
      if (singleMatch) {
        const n = Number(singleMatch[1]);
        values.push([n, n]);
        return `${sign}#`;
      }

      // Fallback: extract any numbers inside
      const nums = rest.match(/-?\d+(?:\.\d+)?/g);
      if (nums && nums.length >= 2) {
        const a = Number(nums[0]);
        const b = Number(nums[1]);
        values.push([Math.min(a, b), Math.max(a, b)]);
        return `${sign}#`;
      } else if (nums && nums.length === 1) {
        const n = Number(nums[0]);
        values.push([n, n]);
        return `${sign}#`;
      }
      return clean;
    }
  );

  let template = stripTags(withPlaceholders);

  // If no mod-value spans existed, try to detect (min—max) ranges directly in text
  if (values.length === 0) {
    template = template.replace(
      /\((-?\d+(?:\.\d+)?)\s*[—–-]\s*(-?\d+(?:\.\d+)?)\)/g,
      (_, aStr, bStr) => {
        const a = Number(aStr);
        const b = Number(bStr);
        values.push([Math.min(a, b), Math.max(a, b)]);
        return "#";
      }
    );
  }

  return { template, values };
}

function mapTags(rawTags, template, extraCategoryTag) {
  const out = new Set();
  if (Array.isArray(rawTags)) {
    for (const raw of rawTags) {
      const t = String(raw).toLowerCase().trim();
      if (VALID_MOD_TAGS.has(t)) {
        out.add(t);
      } else if (TAG_ALIASES[t]) {
        out.add(TAG_ALIASES[t]);
      }
    }
  }

  const lower = template.toLowerCase();
  if (/\blife\b/.test(lower)) out.add("life");
  if (/\bmana\b/.test(lower)) out.add("mana");
  if (/\barmour\b/.test(lower)) {
    out.add("armour");
    out.add("defence");
  }
  if (/\bevasion\b/.test(lower)) {
    out.add("evasion");
    out.add("defence");
  }
  if (/\benergy shield\b/.test(lower)) {
    out.add("energy_shield");
    out.add("defence");
  }
  if (/\bphysical\b/.test(lower)) out.add("physical");
  if (/\bfire\b/.test(lower)) out.add("fire");
  if (/\bcold\b/.test(lower)) out.add("cold");
  if (/\blightning\b/.test(lower)) out.add("lightning");
  if (/\bchaos\b/.test(lower)) out.add("chaos");
  if (/\belemental\b/.test(lower)) out.add("elemental");
  if (/\battack\b|\baccuracy\b/.test(lower)) out.add("attack");
  if (/\bspell\b|\bcast speed\b/.test(lower)) out.add("caster");
  if (/\bspeed\b/.test(lower)) out.add("speed");
  if (/\bcritical\b/.test(lower)) out.add("critical");
  if (/\bstrength\b|\bdexterity\b|\bintelligence\b|\battribute\b/.test(lower))
    out.add("attribute");
  if (/\bresistance\b/.test(lower)) out.add("resistance");
  if (/\blevel of all\b|\bgem\b/.test(lower)) out.add("gem");
  if (/\bspirit\b/.test(lower)) out.add("spirit");
  if (/\bminion\b/.test(lower)) out.add("minion");
  if (/\bpoison\b|\bbleed\b|\bignite\b|\bfreeze\b|\bshock\b|\bailment\b/.test(lower))
    out.add("ailment");

  if (extraCategoryTag && VALID_MOD_TAGS.has(extraCategoryTag)) {
    out.add(extraCategoryTag);
  }
  if (out.size === 0) {
    out.add("attack");
  }
  return [...out];
}

/**
 * Extracts balanced JSON object from `new ModsView({...})` in HTML.
 */
function extractModsView(html) {
  const idx = html.indexOf("new ModsView(");
  if (idx === -1) return null;
  const start = html.indexOf("{", idx);
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
    } else {
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
  }
  if (end === -1) return null;
  try {
    return JSON.parse(html.slice(start, end));
  } catch {
    return null;
  }
}

/**
 * Extracts a tab pane's inner HTML by id="...".
 */
function extractTabPane(html, paneId) {
  const marker = `id="${paneId}"`;
  const idx = html.indexOf(marker);
  if (idx === -1) return "";
  // Slice until next tab-pane or end of document
  const rest = html.slice(idx);
  const nextPane = rest.indexOf('class="tab-pane', 40);
  return nextPane !== -1 ? rest.slice(0, nextPane) : rest;
}

/**
 * Parses base items from a PoE2DB item class page.
 */
function parseBaseItems(html, spec) {
  const tabId = `${spec.slug.replace(/_/g, "")}Item`;
  let section = extractTabPane(html, tabId);
  if (!section) {
    // Fallback: look for first id="*Item"
    const m = html.match(/id="([A-Za-z0-9]+Item)"/);
    if (m) section = extractTabPane(html, m[1]);
  }
  if (!section) section = html;

  const bases = [];
  const seen = new Set();

  // Split by <div class="col"><div class="d-flex
  const chunks = section.split(/<div class="col"><div class="d-flex/);
  for (let i = 1; i < chunks.length; i++) {
    const chunk = chunks[i];
    // Extract image URL
    const imgMatch = chunk.match(/src="(https:\/\/cdn\.poe2db\.tw\/image\/[^"]+)"/);
    const iconUrl = imgMatch ? imgMatch[1] : undefined;

    // Extract href & name from flex-grow-1
    const growIdx = chunk.indexOf("flex-grow-1");
    if (growIdx === -1) continue;
    const growPart = chunk.slice(growIdx);

    const linkMatch = growPart.match(
      /<a[^>]+href="([^"]+)"[^>]*>(?:<img[^>]*>)?([^<]+)<\/a>/
    );
    if (!linkMatch) continue;

    const rawHref = linkMatch[1].replace(/^\/us\//, "").trim();
    const name = decodeHtmlEntities(linkMatch[2]).trim();
    if (!name || name.length > 80) continue;

    // Skip unique items if any slipped into the section
    if (/class="uniqueitem\b/i.test(growPart.slice(0, 120))) continue;

    const id = slugify(name);
    if (!id || seen.has(id)) continue;
    seen.add(id);

    // Parse required level
    let reqLevel = 1;
    const reqMatch = growPart.match(/Level\s+(\d+)/i);
    if (reqMatch) reqLevel = Number(reqMatch[1]);

    // Parse properties into stats
    const stats = {};
    for (const pm of growPart.matchAll(/<div class="property">([\s\S]*?)<\/div>/gi)) {
      const text = stripTags(pm[1]);
      const colonIdx = text.indexOf(":");
      if (colonIdx !== -1) {
        const key = text.slice(0, colonIdx).trim();
        const val = text
          .slice(colonIdx + 1)
          .trim()
          .replace(/(\d)-(\d)/g, "$1–$2");
        if (key && val) stats[key] = val;
      }
    }

    // Parse implicitMod
    let implicit;
    const impMatch = growPart.match(/<div class="implicitMod">([\s\S]*?)<\/div>/i);
    if (impMatch) {
      const parsed = parseModHtml(impMatch[1]);
      if (parsed.template) {
        implicit = {
          template: parsed.template,
          values: parsed.values,
          tags: mapTags([], parsed.template),
        };
      }
    }

    const isEndgame =
      reqLevel >= 60 ||
      /Expert|Advanced|Breach|Waystone|Tablet|Jewel/i.test(name);

    bases.push({
      id,
      name,
      category: spec.category,
      subClass: spec.subClass,
      reqLevel,
      maxSockets: spec.maxSockets,
      ...(implicit ? { implicit } : {}),
      stats,
      poe2dbSlug: rawHref,
      ...(iconUrl ? { iconUrl } : {}),
      isEndgame,
    });
  }

  return bases;
}

/**
 * Converts raw ModsView entries into grouped, sorted ModDefinition[].
 */
function buildModDefinitions(entries, spec, isDesecrated = false) {
  /** @type {Map<string, { id: string; group: string; type: "prefix"|"suffix"; template: string; tags: Set<string>; lichSource?: string; rawTiers: Array<{ name: string; ilvl: number; weight: number; values: [number, number][] }> }>} */
  const groups = new Map();
  const extraCatTag =
    spec.category === "jewel" ||
    spec.category === "waystone" ||
    spec.category === "tablet"
      ? spec.category
      : undefined;

  for (const entry of entries) {
    if (!entry || !entry.str) continue;
    const genId = String(entry.ModGenerationTypeID || "");
    const type = genId === "1" ? "prefix" : genId === "2" ? "suffix" : null;
    if (!type) continue;

    const { template, values } = parseModHtml(entry.str);
    if (!template) continue;

    const group =
      (Array.isArray(entry.ModFamilyList) && entry.ModFamilyList[0]) ||
      slugify(template).slice(0, 40);
    const ilvl = Number(entry.Level) || 1;
    const weight = Math.max(1, Number(entry.DropChance) || 100);
    const name = decodeHtmlEntities(String(entry.Name || "")).trim() || "Mod";

    let lichSource;
    if (isDesecrated) {
      const checkStr = `${name} ${(entry.fossil_no || []).join(" ")}`.toLowerCase();
      if (checkStr.includes("ulaman")) lichSource = "Ulaman";
      else if (checkStr.includes("amanamu")) lichSource = "Amanamu";
      else if (checkStr.includes("kurgal")) lichSource = "Kurgal";
    }

    const key = `${type}::${group}::${template}`;
    let bucket = groups.get(key);
    if (!bucket) {
      bucket = {
        id: `${slugify(spec.slug)}_${type}_${slugify(group)}`,
        group,
        type,
        template,
        tags: new Set(mapTags(entry.fossil_no, template, extraCatTag)),
        lichSource,
        rawTiers: [],
      };
      if (isDesecrated) bucket.tags.add("desecrated");
      groups.set(key, bucket);
    } else {
      for (const t of mapTags(entry.fossil_no, template, extraCatTag)) {
        bucket.tags.add(t);
      }
      if (lichSource && !bucket.lichSource) bucket.lichSource = lichSource;
    }

    bucket.rawTiers.push({ name, ilvl, weight, values });
  }

  // Convert buckets to ModDefinition[] with deduplicated, T1=best sorted tiers
  const usedIds = new Set();
  const defs = [];
  for (const bucket of groups.values()) {
    // Deduplicate identical (ilvl, values) tiers
    const tierDedup = new Map();
    for (const t of bucket.rawTiers) {
      const sig = `${t.ilvl}::${JSON.stringify(t.values)}`;
      if (!tierDedup.has(sig)) {
        tierDedup.set(sig, t);
      }
    }

    const sorted = [...tierDedup.values()].sort((a, b) => {
      if (b.ilvl !== a.ilvl) return b.ilvl - a.ilvl;
      const aMax = a.values.reduce((s, v) => s + v[1], 0);
      const bMax = b.values.reduce((s, v) => s + v[1], 0);
      return bMax - aMax;
    });

    let id = bucket.id;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${bucket.id}_${suffix++}`;
    }
    usedIds.add(id);

    defs.push({
      id,
      group: bucket.group,
      type: bucket.type,
      template: bucket.template,
      tags: [...bucket.tags],
      applicableTo: [spec.subClass],
      ...(isDesecrated ? { isDesecrated: true } : {}),
      ...(bucket.lichSource ? { lichSource: bucket.lichSource } : {}),
      tiers: sorted.map((t, idx) => ({
        tier: idx + 1, // T1 = best
        name: t.name,
        ilvl: t.ilvl,
        weight: t.weight,
        values: t.values,
      })),
    });
  }

  return defs;
}

/**
 * Parses table-based modifiers (Waystones, Tablet) from a tab pane.
 */
function parseTableMods(html, paneId, spec, isDesecrated = false) {
  const pane = extractTabPane(html, paneId);
  if (!pane) return [];
  const entries = [];
  for (const rm of pane.matchAll(
    /<tr>\s*<td>(\d+)<\/td>\s*<td>(Prefix|Suffix)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/gi
  )) {
    const level = Number(rm[1]) || 1;
    const genId = rm[2].toLowerCase() === "prefix" ? "1" : "2";
    const descHtml = rm[3].trim();
    if (!descHtml) continue;
    entries.push({
      Name: isDesecrated ? "Desecrated" : rm[2],
      Level: String(level),
      ModGenerationTypeID: genId,
      ModFamilyList: [slugify(stripTags(descHtml)).slice(0, 36)],
      DropChance: "1000",
      str: descHtml,
      fossil_no: [spec.category],
    });
  }
  return buildModDefinitions(entries, spec, isDesecrated);
}

/**
 * Scans a PoE2DB listing page (Stackable_Currency, Omen, Augment) for item name -> CDN iconUrl.
 */
async function scanIconPage(url) {
  const res = await fetchHtml(url);
  const map = new Map();
  if (!res.ok) {
    console.warn(`[warn] Failed to fetch icon page ${url} (HTTP ${res.status})`);
    return map;
  }
  const html = res.html;
  // Pattern 1: <a ... href="slug"><img ... src="cdn">Name</a>
  for (const m of html.matchAll(
    /<a[^>]+href="([^"]+)"[^>]*><img[^>]+src="(https:\/\/cdn\.poe2db\.tw\/image\/[^"]+)"[^>]*>([^<]+)<\/a>/g
  )) {
    const name = decodeHtmlEntities(m[3]).trim();
    if (name && !map.has(name.toLowerCase())) {
      map.set(name.toLowerCase(), m[2]);
    }
  }
  // Pattern 2: <div class="col"><div class="d-flex...src="cdn"...flex-grow-1...<a ...>Name</a>
  for (const m of html.matchAll(
    /<div class="col"><div class="d-flex[^"]*">[\s\S]*?src="(https:\/\/cdn\.poe2db\.tw\/image\/[^"]+)"[\s\S]*?<div class="flex-grow-1[^"]*"><a[^>]*>(?:<img[^>]*>)?([^<]+)<\/a>/g
  )) {
    const name = decodeHtmlEntities(m[2]).trim();
    if (name && !map.has(name.toLowerCase())) {
      map.set(name.toLowerCase(), m[1]);
    }
  }
  return map;
}

/**
 * Builds iconMap mapping CurrencyId, OmenId, RuneId, and Liquid Emotion IDs
 * to their live cdn.poe2db.tw URLs.
 */
async function buildIconMap() {
  const [curMap, omenMap, augMap] = await Promise.all([
    scanIconPage("https://poe2db.tw/us/Stackable_Currency"),
    scanIconPage("https://poe2db.tw/us/Omen"),
    scanIconPage("https://poe2db.tw/us/Augment"),
  ]);

  const lookup = (name, ...maps) => {
    const key = name.toLowerCase();
    for (const m of maps) {
      if (m.has(key)) return m.get(key);
    }
    return undefined;
  };

  /** @type {Record<string, string>} */
  const iconMap = {};
  const setIfFound = (id, name, ...maps) => {
    const url = lookup(name, ...maps);
    if (url) iconMap[id] = url;
  };

  // Currencies
  const currencyNamePairs = [
    ["transmutation", "Orb of Transmutation"],
    ["greater_transmutation", "Greater Orb of Transmutation"],
    ["perfect_transmutation", "Perfect Orb of Transmutation"],
    ["augmentation", "Orb of Augmentation"],
    ["greater_augmentation", "Greater Orb of Augmentation"],
    ["perfect_augmentation", "Perfect Orb of Augmentation"],
    ["alchemy", "Orb of Alchemy"],
    ["regal", "Regal Orb"],
    ["greater_regal", "Greater Regal Orb"],
    ["perfect_regal", "Perfect Regal Orb"],
    ["exalted", "Exalted Orb"],
    ["greater_exalted", "Greater Exalted Orb"],
    ["perfect_exalted", "Perfect Exalted Orb"],
    ["chaos", "Chaos Orb"],
    ["greater_chaos", "Greater Chaos Orb"],
    ["perfect_chaos", "Perfect Chaos Orb"],
    ["annulment", "Orb of Annulment"],
    ["divine", "Divine Orb"],
    ["fracturing", "Fracturing Orb"],
    ["artificer", "Artificer's Orb"],
    ["quality", "Blacksmith's Whetstone"],
    ["vaal", "Vaal Orb"],
    ["essence_life", "Essence of the Body"],
    ["essence_physical", "Essence of Abrasion"],
    ["essence_fire", "Essence of Flames"],
    ["essence_cold", "Essence of Ice"],
    ["essence_lightning", "Essence of Electricity"],
    ["essence_speed", "Essence of Haste"],
    ["essence_critical", "Essence of Seeking"],
    ["essence_defence", "Essence of Enhancement"],
    ["essence_chaos", "Essence of Ruin"],
    ["essence_caster", "Essence of Sorcery"],
    ["perfect_essence_physical", "Perfect Essence of Abrasion"],
    ["perfect_essence_life", "Perfect Essence of the Body"],
    ["perfect_essence_speed", "Perfect Essence of Haste"],
    ["perfect_essence_critical", "Perfect Essence of Seeking"],
    ["perfect_essence_caster", "Perfect Essence of Sorcery"],
    ["preserved_jawbone", "Preserved Jawbone"],
    ["preserved_rib", "Preserved Rib"],
    ["preserved_collarbone", "Preserved Collarbone"],
    ["preserved_cranium", "Preserved Cranium"],
    ["forgemark", "Raw Bloodstone"],
    ["greater_forgemark", "Bloodvial of Eldra"],
    ["perfect_forgemark", "Bloodvial of Komaki"],
    ["bloodmark", "Mark of Silas"],
    ["reforge_bench", "Artificer's Orb"],
    ["catalyst_flesh", "Flesh Catalyst"],
    ["catalyst_neural", "Neural Catalyst"],
    ["catalyst_carapace", "Carapace Catalyst"],
    ["catalyst_uul_netol", "Uul-Netol's Catalyst"],
    ["catalyst_xoph", "Xoph's Catalyst"],
    ["catalyst_tul", "Tul's Catalyst"],
    ["catalyst_esh", "Esh's Catalyst"],
    ["catalyst_chayula", "Chayula's Catalyst"],
    ["catalyst_reaver", "Reaver Catalyst"],
    ["catalyst_sibilant", "Sibilant Catalyst"],
    ["catalyst_skittering", "Skittering Catalyst"],
    ["catalyst_adaptive", "Adaptive Catalyst"],
    ["catalyst_necrotic", "Necrotic Catalyst"],
  ];
  for (const [id, name] of currencyNamePairs) {
    setIfFound(id, name, curMap);
  }

  // Omens
  const omenNamePairs = [
    ["sinistral_alchemy", "Omen of Sinistral Alchemy"],
    ["dextral_alchemy", "Omen of Dextral Alchemy"],
    ["sinistral_coronation", "Omen of Sinistral Coronation"],
    ["dextral_coronation", "Omen of Dextral Coronation"],
    ["homogenising_coronation", "Omen of Homogenising Coronation"],
    ["greater_exaltation", "Omen of Greater Exaltation"],
    ["sinistral_exaltation", "Omen of Sinistral Exaltation"],
    ["dextral_exaltation", "Omen of Dextral Exaltation"],
    ["homogenising_exaltation", "Omen of Homogenising Exaltation"],
    ["catalysing_exaltation", "Omen of Catalysing Exaltation"],
    ["greater_annulment", "Omen of Greater Annulment"],
    ["sinistral_annulment", "Omen of Sinistral Annulment"],
    ["dextral_annulment", "Omen of Dextral Annulment"],
    ["sinistral_erasure", "Omen of Sinistral Erasure"],
    ["dextral_erasure", "Omen of Dextral Erasure"],
    ["whittling", "Omen of Whittling"],
    ["sinistral_crystallisation", "Omen of Sinistral Crystallisation"],
    ["dextral_crystallisation", "Omen of Dextral Crystallisation"],
    ["sinistral_necromancy", "Omen of Sinistral Necromancy"],
    ["dextral_necromancy", "Omen of Dextral Necromancy"],
    ["abyssal_echoes", "Omen of Abyssal Echoes"],
    ["sovereign", "Omen of the Sovereign"],
    ["liege", "Omen of the Liege"],
    ["blackblooded", "Omen of the Blackblooded"],
    ["putrefaction", "Omen of Putrefaction"],
    ["light", "Omen of Light"],
    ["corruption", "Omen of Corruption"],
    ["blessed", "Omen of the Blessed"],
    ["sanctification", "Omen of Sanctification"],
  ];
  for (const [id, name] of omenNamePairs) {
    setIfFound(`omen_${id}`, name, omenMap);
    // Also expose by raw OmenId for convenience
    setIfFound(id, name, omenMap);
  }

  // Runes & Soul Cores
  const runeNamePairs = [
    ["iron_rune", "Iron Rune"],
    ["storm_rune", "Storm Rune"],
    ["glacial_rune", "Glacial Rune"],
    ["desert_rune", "Desert Rune"],
    ["vision_rune", "Vision Rune"],
    ["body_rune", "Body Rune"],
    ["soul_core_azcapa", "Soul Core of Azcapa"],
    ["soul_core_tacati", "Soul Core of Tacati"],
    ["soul_core_citaqualotl", "Soul Core of Citaqualotl"],
    ["soul_core_zalatl", "Soul Core of Zalatl"],
  ];
  for (const [id, name] of runeNamePairs) {
    setIfFound(id, name, augMap);
  }

  // Liquid Emotions (Delirium Anoints)
  const emotionNamePairs = [
    ["emotion_ire", "Diluted Liquid Ire"],
    ["emotion_guilt", "Diluted Liquid Guilt"],
    ["emotion_greed", "Diluted Liquid Greed"],
    ["emotion_paranoia", "Liquid Paranoia"],
    ["emotion_envy", "Liquid Envy"],
    ["emotion_disgust", "Liquid Disgust"],
    ["emotion_despair", "Liquid Despair"],
    ["emotion_fear", "Concentrated Liquid Fear"],
    ["emotion_suffering", "Concentrated Liquid Suffering"],
    ["emotion_isolation", "Concentrated Liquid Isolation"],
  ];
  for (const [id, name] of emotionNamePairs) {
    setIfFound(id, name, curMap);
  }

  return iconMap;
}

async function syncClass(spec) {
  const mainUrl = `https://poe2db.tw/us/${spec.slug}`;
  const mainRes = await fetchHtml(mainUrl);
  if (!mainRes.ok) {
    console.warn(`[warn] ${spec.slug}: HTTP ${mainRes.status} (${mainRes.error || "failed"})`);
    return {
      spec,
      catalog: {
        subClass: spec.subClass,
        category: spec.category,
        bases: [],
        mods: [],
        desecratedMods: [],
      },
    };
  }

  const bases = parseBaseItems(mainRes.html, spec);
  let mods = [];
  let desecratedMods = [];

  if (spec.modSlugs && spec.modSlugs.length > 0) {
    // Merge ModsView from attribute/variant sub-pages (Armour _str/_dex/_int, Jewels Ruby/Emerald/Sapphire)
    const normalEntries = [];
    const desecEntries = [];
    const subResults = await Promise.all(
      spec.modSlugs.map((s) => fetchHtml(`https://poe2db.tw/us/${s}`))
    );
    for (let i = 0; i < subResults.length; i++) {
      const r = subResults[i];
      if (!r.ok) {
        console.warn(`[warn] ${spec.slug} sub-page ${spec.modSlugs[i]}: HTTP ${r.status}`);
        continue;
      }
      const mv = extractModsView(r.html);
      if (mv) {
        if (Array.isArray(mv.normal)) normalEntries.push(...mv.normal);
        if (Array.isArray(mv.desecrated)) desecEntries.push(...mv.desecrated);
      }
    }
    mods = buildModDefinitions(normalEntries, spec, false);
    desecratedMods = buildModDefinitions(desecEntries, spec, true);
  } else if (spec.tableMods) {
    mods = parseTableMods(mainRes.html, spec.tableMods.normalId, spec, false);
    if (spec.tableMods.desecratedId) {
      desecratedMods = parseTableMods(mainRes.html, spec.tableMods.desecratedId, spec, true);
    }
  } else {
    const mv = extractModsView(mainRes.html);
    if (mv) {
      mods = buildModDefinitions(Array.isArray(mv.normal) ? mv.normal : [], spec, false);
      desecratedMods = buildModDefinitions(
        Array.isArray(mv.desecrated) ? mv.desecrated : [],
        spec,
        true
      );
    } else {
      console.warn(`[warn] ${spec.slug}: no ModsView found on page`);
    }
  }

  if (bases.length === 0) {
    console.warn(`[warn] ${spec.slug}: 0 base items parsed`);
  }
  if (mods.length === 0) {
    console.warn(`[warn] ${spec.slug}: 0 normal modifiers parsed`);
  }

  return {
    spec,
    catalog: {
      subClass: spec.subClass,
      category: spec.category,
      bases,
      mods,
      desecratedMods,
    },
  };
}

async function main() {
  const startedAt = Date.now();
  await fs.mkdir(CLASSES_DIR, { recursive: true });

  console.log("Syncing PoE 2 1.0 icon map (Currencies, Omens, Runes, Emotions)...");
  const iconMap = await buildIconMap();
  console.log(`  Resolved ${Object.keys(iconMap).length} CDN icon URLs.`);

  console.log(`Syncing all ${CLASS_SPECS.length} item classes from poe2db.tw/us/...`);
  const results = [];
  const BATCH_SIZE = 5;
  for (let i = 0; i < CLASS_SPECS.length; i += BATCH_SIZE) {
    const batch = CLASS_SPECS.slice(i, i + BATCH_SIZE);
    const batchRes = await Promise.all(batch.map(syncClass));
    results.push(...batchRes);
  }

  let totalBases = 0;
  let totalMods = 0;
  const manifestClasses = [];

  for (const { spec, catalog } of results) {
    const fileName = `${spec.slug}.json`;
    const filePath = path.join(CLASSES_DIR, fileName);
    await fs.writeFile(filePath, JSON.stringify(catalog, null, 2) + "\n", "utf8");

    const modCount = catalog.mods.length + catalog.desecratedMods.length;
    totalBases += catalog.bases.length;
    totalMods += modCount;

    manifestClasses.push({
      subClass: spec.subClass,
      category: spec.category,
      slug: spec.slug,
      file: `/data/poe2/classes/${fileName}`,
      baseCount: catalog.bases.length,
      modCount,
    });

    console.log(
      `  ${spec.slug.padEnd(18)} bases=${String(catalog.bases.length).padStart(3)}  mods=${String(catalog.mods.length).padStart(3)}  desecrated=${String(catalog.desecratedMods.length).padStart(2)}`
    );
  }

  const manifest = {
    version: "1.0",
    syncedAt: new Date().toISOString(),
    source: "https://poe2db.tw/us/",
    totalBases,
    totalMods,
    classes: manifestClasses,
    iconMap,
  };

  await fs.writeFile(
    path.join(OUT_DIR, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\nDone in ${elapsed}s! Wrote ${manifestClasses.length} class files (${totalBases} bases, ${totalMods} mod definitions, ${Object.keys(iconMap).length} icons).`
  );
}

main().catch((err) => {
  console.error("Fatal sync error:", err);
  process.exit(1);
});
