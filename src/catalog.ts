// Catalogue industriel (Livre, « Entreprises et production »). Seule source des recettes :
// l'extension (domain/industry.ts) et le simulateur la lisent ici.
export type Tier = 'T1' | 'T2' | 'T3' | 'T4' | 'T5';
export const TIERS: Tier[] = ['T1', 'T2', 'T3', 'T4', 'T5'];
export const TIER_YIELD: Record<Tier, number> = { T1: 1, T2: 0.8, T3: 0.65, T4: 0.5, T5: 0.4 };

export type CompanyClass = 'RAW' | 'MANUFACTURING' | 'LIGHT_INDUSTRY' | 'HEAVY_INDUSTRY';
export const CLASS_INFO: Record<CompanyClass, { label: string; costGold: number; tiered: boolean; note: string }> = {
  RAW: { label: 'Site d’extraction', costGold: 100, tiered: false, note: 'Seulement la ressource de la région ; taxe de production en nature.' },
  MANUFACTURING: { label: 'Usine', costGold: 100, tiered: true, note: 'Palier T1–T5 choisi à la fondation, définitif.' },
  LIGHT_INDUSTRY: { label: 'Industrie légère', costGold: 250, tiered: false, note: 'Composants : construction, électronique, carburant.' },
  HEAVY_INDUSTRY: { label: 'Industrie lourde', costGold: 500, tiered: true, note: 'Chantier naval (région côtière) ou usine de drones (partout).' },
};

export type ProductKey =
  | 'GRAIN_RAW' | 'COTTON_RAW' | 'TIMBER_RAW' | 'IRON_RAW' | 'COAL_RAW' | 'COPPER_RAW' | 'OIL_RAW'
  | 'FOOD' | 'WEAPON' | 'TICKET'
  | 'CONSTRUCTION_MATERIALS' | 'ELECTRONICS' | 'FUEL'
  | 'SHIP' | 'DRONE';

export type Product = { key: ProductKey; label: string; cls: CompanyClass; icon: string; listingMin: number; storageBase: Record<Tier, number> };
const same = (n: number): Record<Tier, number> => ({ T1: n, T2: n, T3: n, T4: n, T5: n });
const FIN = { T1: 150, T2: 90, T3: 52, T4: 30, T5: 15 };
const VEH = { T1: 30, T2: 18, T3: 10, T4: 6, T5: 3 };
const raw = (key: ProductKey, label: string, icon: string): Product => ({ key, label, cls: 'RAW', icon, listingMin: 100, storageBase: same(750) });

export const PRODUCTS: Record<ProductKey, Product> = {
  GRAIN_RAW: raw('GRAIN_RAW', 'Céréales', '🌾'),
  COTTON_RAW: raw('COTTON_RAW', 'Coton', '☁️'),
  TIMBER_RAW: raw('TIMBER_RAW', 'Bois', '🪵'),
  IRON_RAW: raw('IRON_RAW', 'Fer', '⛓️'),
  COAL_RAW: raw('COAL_RAW', 'Charbon', '⚫'),
  COPPER_RAW: raw('COPPER_RAW', 'Cuivre', '🟠'),
  OIL_RAW: raw('OIL_RAW', 'Pétrole', '🛢️'),
  FOOD: { key: 'FOOD', label: 'Nourriture', cls: 'MANUFACTURING', icon: '🍞', listingMin: 10, storageBase: FIN },
  WEAPON: { key: 'WEAPON', label: 'Armes', cls: 'MANUFACTURING', icon: '🔫', listingMin: 10, storageBase: FIN },
  TICKET: { key: 'TICKET', label: 'Billets', cls: 'MANUFACTURING', icon: '🎫', listingMin: 10, storageBase: FIN },
  CONSTRUCTION_MATERIALS: { key: 'CONSTRUCTION_MATERIALS', label: 'Matériaux de construction', cls: 'LIGHT_INDUSTRY', icon: '🧱', listingMin: 10, storageBase: same(150) },
  ELECTRONICS: { key: 'ELECTRONICS', label: 'Électronique', cls: 'LIGHT_INDUSTRY', icon: '🔌', listingMin: 10, storageBase: same(150) },
  FUEL: { key: 'FUEL', label: 'Carburant', cls: 'LIGHT_INDUSTRY', icon: '⛽', listingMin: 10, storageBase: same(150) },
  SHIP: { key: 'SHIP', label: 'Navires', cls: 'HEAVY_INDUSTRY', icon: '🚢', listingMin: 1, storageBase: VEH },
  DRONE: { key: 'DRONE', label: 'Drones', cls: 'HEAVY_INDUSTRY', icon: '🛸', listingMin: 1, storageBase: VEH },
};
export const PRODUCT_KEYS = Object.keys(PRODUCTS) as ProductKey[];
export const isTiered = (k: ProductKey) => CLASS_INFO[PRODUCTS[k].cls].tiered;

const PER_TIER = (a: number[]): Record<Tier, number> => ({ T1: a[0]!, T2: a[1]!, T3: a[2]!, T4: a[3]!, T5: a[4]! });
const FOOD_Q = PER_TIER([10, 20, 35, 60, 100]);
const TICKET_Q = PER_TIER([25, 50, 90, 150, 250]);
const VEH_MAIN = PER_TIER([2, 4, 6, 12, 20]);
const VEH_SIDE = PER_TIER([1, 2, 4, 6, 10]);

export type Input = { key: ProductKey; qty: number };
/** Intrants pour UNE unité. Les matières premières n'en ont pas. Palier ignoré pour les produits sans palier. */
export function recipe(key: ProductKey, tier: Tier = 'T1'): Input[] {
  switch (key) {
    case 'FOOD': return [{ key: 'GRAIN_RAW', qty: FOOD_Q[tier] }];
    case 'WEAPON': return [{ key: 'IRON_RAW', qty: FOOD_Q[tier] }];
    case 'TICKET': return [{ key: 'OIL_RAW', qty: TICKET_Q[tier] }];
    case 'CONSTRUCTION_MATERIALS': return [{ key: 'IRON_RAW', qty: 5 }, { key: 'TIMBER_RAW', qty: 5 }];
    case 'ELECTRONICS': return [{ key: 'COPPER_RAW', qty: 5 }, { key: 'COTTON_RAW', qty: 5 }];
    case 'FUEL': return [{ key: 'COAL_RAW', qty: 5 }, { key: 'OIL_RAW', qty: 5 }];
    case 'SHIP': return [{ key: 'CONSTRUCTION_MATERIALS', qty: VEH_MAIN[tier] }, { key: 'ELECTRONICS', qty: VEH_SIDE[tier] }, { key: 'FUEL', qty: VEH_SIDE[tier] }];
    case 'DRONE': return [{ key: 'CONSTRUCTION_MATERIALS', qty: VEH_SIDE[tier] }, { key: 'ELECTRONICS', qty: VEH_MAIN[tier] }, { key: 'FUEL', qty: VEH_SIDE[tier] }];
    default: return [];
  }
}

/** Besoins totaux en matières premières (et intermédiaires) pour qty unités, sans double comptage. */
export function chainNeeds(key: ProductKey, tier: Tier, qty: number): { direct: Record<string, number>; raw: Record<string, number> } {
  const direct: Record<string, number> = {}, rawNeeds: Record<string, number> = {};
  for (const i of recipe(key, tier)) direct[i.key] = (direct[i.key] ?? 0) + i.qty * qty;
  const walk = (k: ProductKey, n: number) => {
    const r = recipe(k, 'T1');
    if (!r.length) { rawNeeds[k] = (rawNeeds[k] ?? 0) + n; return; }
    for (const i of r) walk(i.key, i.qty * n);
  };
  for (const [k, n] of Object.entries(direct)) walk(k as ProductKey, n);
  return { direct, raw: rawNeeds };
}

/** Stockage personnel d'un objet (étagère par objet et par palier). force null → inconnu. */
export function personalStorage(key: ProductKey, tier: Tier, level: number, force: number, economy: number): number {
  return Math.floor(PRODUCTS[key].storageBase[tier] * (1 + 0.15 * (level - 1) + 0.03 * force + 0.02 * economy) + 1e-9);
}
