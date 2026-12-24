import { BASE_ITEMS } from "./bases";
import { DESECRATED_MOD_POOL, MOD_POOL } from "./mods";
import type {
  ItemCategory,
  ItemSubClass,
  Poe2ClassCatalog,
  Poe2DataManifest,
} from "./types";

export interface CatalogError {
  code: string;
  message: string;
  hint: string;
}

export const ALL_SUBCLASSES: {
  subClass: ItemSubClass;
  category: ItemCategory;
  slug: string;
}[] = [
  // One-Handed Weapons
  { subClass: "Claw", category: "weapon", slug: "Claws" },
  { subClass: "Dagger", category: "weapon", slug: "Daggers" },
  { subClass: "Wand", category: "weapon", slug: "Wands" },
  { subClass: "One Hand Sword", category: "weapon", slug: "One_Hand_Swords" },
  { subClass: "One Hand Axe", category: "weapon", slug: "One_Hand_Axes" },
  { subClass: "One Hand Mace", category: "weapon", slug: "One_Hand_Maces" },
  { subClass: "Sceptre", category: "weapon", slug: "Sceptres" },
  { subClass: "Spear", category: "weapon", slug: "Spears" },
  { subClass: "Flail", category: "weapon", slug: "Flails" },

  // Two-Handed Weapons
  { subClass: "Bow", category: "weapon", slug: "Bows" },
  { subClass: "Staff", category: "weapon", slug: "Staves" },
  { subClass: "Two Hand Sword", category: "weapon", slug: "Two_Hand_Swords" },
  { subClass: "Two Hand Axe", category: "weapon", slug: "Two_Hand_Axes" },
  { subClass: "Two Hand Mace", category: "weapon", slug: "Two_Hand_Maces" },
  { subClass: "Quarterstaff", category: "weapon", slug: "Quarterstaves" },
  { subClass: "Crossbow", category: "weapon", slug: "Crossbows" },
  { subClass: "Trap", category: "weapon", slug: "Traps" },
  { subClass: "Talisman", category: "weapon", slug: "Talismans" },

  // Off-hand
  { subClass: "Quiver", category: "offhand", slug: "Quivers" },
  { subClass: "Tower Shield", category: "offhand", slug: "Tower_Shields" },
  { subClass: "Targe", category: "offhand", slug: "Targes" },
  { subClass: "Buckler", category: "offhand", slug: "Bucklers" },
  { subClass: "Crest Shield", category: "offhand", slug: "Crest_Shields" },
  { subClass: "Focus", category: "offhand", slug: "Foci" },

  // Armour
  { subClass: "Body Armour", category: "armour", slug: "Body_Armours" },
  { subClass: "Helmet", category: "armour", slug: "Helmets" },
  { subClass: "Gloves", category: "armour", slug: "Gloves" },
  { subClass: "Boots", category: "armour", slug: "Boots" },

  // Jewellery
  { subClass: "Ring", category: "jewellery", slug: "Rings" },
  { subClass: "Amulet", category: "jewellery", slug: "Amulets" },
  { subClass: "Belt", category: "jewellery", slug: "Belts" },

  // Endgame / Jewels
  { subClass: "Jewel", category: "jewel", slug: "Jewels" },
  { subClass: "Waystone", category: "waystone", slug: "Waystones" },
  { subClass: "Tablet", category: "tablet", slug: "Tablet" },
];

const SUBCLASS_META = new Map(
  ALL_SUBCLASSES.map((entry) => [entry.subClass, entry])
);

let manifestCache: Poe2DataManifest | null = null;
let manifestInFlight: Promise<
  { manifest: Poe2DataManifest } | { error: CatalogError }
> | null = null;

const catalogCache = new Map<ItemSubClass, Poe2ClassCatalog>();
const catalogInFlight = new Map<
  ItemSubClass,
  Promise<
    | { catalog: Poe2ClassCatalog; warning?: CatalogError }
    | { error: CatalogError }
  >
>();

function buildFallbackCatalog(
  subClass: ItemSubClass,
  category: ItemCategory
): Poe2ClassCatalog {
  return {
    subClass,
    category,
    bases: BASE_ITEMS.filter((b) => b.subClass === subClass),
    mods: MOD_POOL.filter((m) => m.applicableTo.includes(subClass)),
    desecratedMods: DESECRATED_MOD_POOL.filter((m) =>
      m.applicableTo.includes(subClass)
    ),
  };
}

/**
 * Loads and caches the PoE 2 1.0 catalog manifest from `/data/poe2/manifest.json`.
 */
export async function loadManifest(): Promise<
  { manifest: Poe2DataManifest } | { error: CatalogError }
> {
  if (manifestCache) {
    return { manifest: manifestCache };
  }
  if (manifestInFlight) {
    return manifestInFlight;
  }

  manifestInFlight = (async () => {
    try {
      const res = await fetch("/data/poe2/manifest.json");
      if (!res.ok) {
        return {
          error: {
            code: "MANIFEST_HTTP_ERROR",
            message: `Failed to load PoE 2 catalog manifest (HTTP ${res.status}).`,
            hint: "Run `node scripts/sync-poe2db.mjs` to generate public/data/poe2/manifest.json.",
          },
        };
      }
      const data = (await res.json()) as Poe2DataManifest;
      if (!data || !Array.isArray(data.classes)) {
        return {
          error: {
            code: "MANIFEST_INVALID_FORMAT",
            message: "PoE 2 catalog manifest JSON is malformed.",
            hint: "Re-run `node scripts/sync-poe2db.mjs` to regenerate the manifest.",
          },
        };
      }
      manifestCache = data;
      return { manifest: data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        error: {
          code: "MANIFEST_FETCH_FAILED",
          message: `Could not fetch PoE 2 catalog manifest: ${msg}`,
          hint: "Check that public/data/poe2/manifest.json is served and reachable.",
        },
      };
    } finally {
      manifestInFlight = null;
    }
  })();

  return manifestInFlight;
}

/**
 * Returns the cached class catalog synchronously if already loaded, or `null`.
 */
export function getCachedClassCatalog(
  subClass: ItemSubClass
): Poe2ClassCatalog | null {
  return catalogCache.get(subClass) ?? null;
}

/**
 * Lazily fetches `/data/poe2/classes/<slug>.json` for the given ItemSubClass and
 * caches it in memory. If fetching fails, falls back to the built-in
 * `BASE_ITEMS` / `MOD_POOL` / `DESECRATED_MOD_POOL` data while reporting a
 * diagnostic warning.
 */
export async function loadClassCatalog(
  subClass: ItemSubClass
): Promise<
  | { catalog: Poe2ClassCatalog; warning?: CatalogError }
  | { error: CatalogError }
> {
  const cached = catalogCache.get(subClass);
  if (cached) {
    return { catalog: cached };
  }

  const meta = SUBCLASS_META.get(subClass);
  if (!meta) {
    return {
      error: {
        code: "UNKNOWN_SUBCLASS",
        message: `Unknown item subclass: "${subClass}".`,
        hint: "Select a valid PoE 2 1.0 ItemSubClass from ALL_SUBCLASSES.",
      },
    };
  }

  const inFlight = catalogInFlight.get(subClass);
  if (inFlight) {
    return inFlight;
  }

  const promise = (async (): Promise<
    | { catalog: Poe2ClassCatalog; warning?: CatalogError }
    | { error: CatalogError }
  > => {
    const url = `/data/poe2/classes/${meta.slug}.json`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const fallback = buildFallbackCatalog(subClass, meta.category);
        catalogCache.set(subClass, fallback);
        const warning: CatalogError = {
          code: "CLASS_CATALOG_FALLBACK_HTTP",
          message: `Failed to fetch ${url} (HTTP ${res.status}); using built-in fallback data for ${subClass}.`,
          hint: "Run `node scripts/sync-poe2db.mjs` to sync full PoE2DB class catalogs.",
        };
        console.warn(`[poe2-catalog] ${warning.message}`);
        return { catalog: fallback, warning };
      }

      const data = (await res.json()) as Poe2ClassCatalog;
      if (
        !data ||
        !Array.isArray(data.bases) ||
        !Array.isArray(data.mods) ||
        !Array.isArray(data.desecratedMods)
      ) {
        const fallback = buildFallbackCatalog(subClass, meta.category);
        catalogCache.set(subClass, fallback);
        const warning: CatalogError = {
          code: "CLASS_CATALOG_FALLBACK_MALFORMED",
          message: `Malformed class catalog at ${url}; using built-in fallback data for ${subClass}.`,
          hint: "Re-run `node scripts/sync-poe2db.mjs` to regenerate class JSON files.",
        };
        console.warn(`[poe2-catalog] ${warning.message}`);
        return { catalog: fallback, warning };
      }

      catalogCache.set(subClass, data);
      return { catalog: data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const fallback = buildFallbackCatalog(subClass, meta.category);
      catalogCache.set(subClass, fallback);
      const warning: CatalogError = {
        code: "CLASS_CATALOG_FALLBACK_NETWORK",
        message: `Network error loading ${url} (${msg}); using built-in fallback data for ${subClass}.`,
        hint: "Verify the app server is serving /data/poe2/classes/*.json.",
      };
      console.warn(`[poe2-catalog] ${warning.message}`);
      return { catalog: fallback, warning };
    } finally {
      catalogInFlight.delete(subClass);
    }
  })();

  catalogInFlight.set(subClass, promise);
  return promise;
}
