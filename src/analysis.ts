// Analyses du parti à partir du stock importé. Fonctions pures, testées.
import { PRODUCTS, recipe, type ProductKey, type Tier } from './catalog';
import type { Member, Profile, Store } from './types';

const DAY = 86_400_000;

export const productLabel = (k: string) => (PRODUCTS as Record<string, { label: string }>)[k]?.label ?? k;
export const productIcon = (k: string) => (PRODUCTS as Record<string, { icon: string }>)[k]?.icon ?? '📦';
/** Pays d'une région d'après son identifiant (« id-lampung » → « id »). */
export const countryOf = (slug: string | null | undefined) => (slug && /^[a-z]{2}-/.test(slug) ? slug.slice(0, 2) : null);

export type Activity = 'jour' | 'semaine' | 'inactif' | 'inconnu';
export function activity(lastSeenAt: string | null, now: number): Activity {
  if (!lastSeenAt) return 'inconnu';
  const d = now - Date.parse(lastSeenAt);
  return Number.isNaN(d) ? 'inconnu' : d <= DAY ? 'jour' : d <= 7 * DAY ? 'semaine' : 'inactif';
}

export type Overview = {
  members: number; activeDay: number; activeWeek: number; inactive: number;
  citizens: number; foreigners: number; avgLevel: number;
  profiles: number; shared: number; companies: number; producers: number;
  roles: [string, number][];
};

export function overview(s: Store, now: number): Overview {
  const m = s.party?.members ?? [];
  const act = m.map((x) => activity(x.lastSeenAt, now));
  const roles = new Map<string, number>();
  for (const x of m) roles.set(x.role, (roles.get(x.role) ?? 0) + 1);
  const ids = new Set(m.map((x) => x.id));
  return {
    members: m.length,
    activeDay: act.filter((a) => a === 'jour').length,
    activeWeek: act.filter((a) => a === 'jour' || a === 'semaine').length,
    inactive: act.filter((a) => a === 'inactif').length,
    citizens: m.filter((x) => x.citizen).length,
    foreigners: m.filter((x) => !x.citizen).length,
    avgLevel: m.length ? m.reduce((a, x) => a + x.level, 0) / m.length : 0,
    profiles: Object.keys(s.profiles).filter((id) => ids.has(id)).length,
    shared: Object.keys(s.shared).filter((id) => ids.has(id)).length,
    companies: Object.entries(s.companies).filter(([id]) => ids.has(id)).reduce((a, [, c]) => a + c.list.length, 0),
    producers: producerMap(s).size,
    roles: [...roles.entries()].sort((a, b) => b[1] - a[1]),
  };
}

/** Compétences d'un membre : profil importé d'abord, sinon classement mondial. */
export function skillsOf(s: Store, id: string): { economy: number; strength: number; education: number; xp: number | null; source: 'profil' | 'classement' } | null {
  const p = s.profiles[id], w = s.stats[id];
  if (p) return { economy: p.economySkill, strength: p.strength, education: p.education, xp: w?.xp ?? null, source: 'profil' };
  if (w) return { economy: w.economySkill, strength: w.strength, education: w.education, xp: w.xp, source: 'classement' };
  return null;
}

/** Usines connues d'un membre et d'où elles viennent : fiche partagée > page de ses entreprises > aperçu du profil. */
export function companiesOf(s: Store, id: string): { count: number | null; source: 'fiche' | 'profil' | 'aperçu' | null } {
  if (s.companies[id]) return { count: s.companies[id]!.list.length, source: 'fiche' };
  if (s.playerCompanies[id]) return { count: s.playerCompanies[id]!.list.length, source: 'profil' };
  const p = s.profiles[id];
  if (p) return { count: p.companyCount ?? p.topCompanies.length, source: p.topCompanies.length ? 'aperçu' : null };
  return { count: null, source: null };
}

/** Membres dont le profil a été importé, et ceux qui manquent. */
export function coverage(s: Store): { known: number; total: number; missing: Member[]; withCompanies: number } {
  const m = s.party?.members ?? [];
  const missing = m.filter((x) => !s.profiles[x.id]);
  return { known: m.length - missing.length, total: m.length, missing, withCompanies: m.filter((x) => s.companies[x.id] || s.playerCompanies[x.id]).length };
}

/** usine = fiche partagée ou page des entreprises du joueur (sûr) · profil = aperçu ≤ 3 usines (sûr mais partiel) · marché = indice. */
export type Source = 'usine' | 'profil' | 'marché';
export type Producer = { memberId: string; name: string; tier: string; source: Source; detail: string };

/** Qui produit quoi : usines importées (sûr) + offres de vente au marché (indice). Clé = produit. */
export function producerMap(s: Store): Map<string, Producer[]> {
  const members = new Map((s.party?.members ?? []).map((m) => [m.id, m]));
  const out = new Map<string, Producer[]>();
  const add = (k: string, p: Producer) => {
    const l = out.get(k) ?? [];
    if (!l.some((x) => x.memberId === p.memberId && x.tier === p.tier && x.source === p.source)) l.push(p);
    out.set(k, l);
  };
  const sure = new Map<string, Set<string>>(); // membre → produits connus par une usine
  const mark = (id: string, k: string) => (sure.get(id) ?? sure.set(id, new Set()).get(id)!).add(k);
  for (const m of members.values()) {
    const own = s.companies[m.id], pub = s.playerCompanies[m.id], top = s.profiles[m.id]?.topCompanies ?? [];
    if (own) for (const co of own.list) { mark(m.id, co.produces); add(co.produces, { memberId: m.id, name: m.name, tier: co.tier, source: 'usine', detail: `niv. ${co.level}${co.region ? ` · ${co.region.name}` : ''}` }); }
    else if (pub) for (const co of pub.list) { mark(m.id, co.produces); add(co.produces, { memberId: m.id, name: m.name, tier: co.tier, source: 'usine', detail: `niv. ${co.level}${co.regionName ? ` · ${co.regionName}` : ''}` }); }
    else for (const co of top) { mark(m.id, co.produces); add(co.produces, { memberId: m.id, name: m.name, tier: co.tier, source: 'profil', detail: `niv. ${co.level} · aperçu du profil` }); }
  }
  for (const l of s.listings?.items ?? []) {
    const m = members.get(l.ownerId); if (!m) continue;
    if (sure.get(l.ownerId)?.has(l.itemType)) continue; // déjà connu par une usine
    add(l.itemType, { memberId: l.ownerId, name: m.name, tier: l.tier, source: 'marché', detail: `vend ${Math.round(l.remaining)} à ${l.price.toFixed(2)}` });
  }
  return out;
}

export type Need = { product: string; consumers: Producer[]; inputs: { key: string; qty: number; producers: Producer[] }[] };
export type Contribution = {
  /** Intrants dont le parti a besoin et que personne ne produit. */
  gaps: { input: string; neededBy: string[] }[];
  /** Un membre produit ce dont un autre a besoin. */
  trades: { input: string; seller: Producer; buyer: Producer; product: string }[];
  /** Membres sans entreprise connue, classés par Économie : candidats pour combler un trou. */
  candidates: { member: Member; profile: Profile | null; economy: number; suggestion: string | null }[];
  needs: Need[];
};

export function contributions(s: Store): Contribution {
  const prod = producerMap(s);
  const needs: Need[] = [];
  for (const [product, producers] of prod) {
    const factories = producers.filter((p) => p.source !== 'marché' || recipe(product as ProductKey, 'T1').length);
    const r = recipe(product as ProductKey, (factories[0]?.tier ?? 'T1') as Tier);
    if (!r.length) continue;
    needs.push({ product, consumers: factories, inputs: r.map((i) => ({ key: i.key, qty: i.qty, producers: prod.get(i.key) ?? [] })) });
  }
  const gapMap = new Map<string, Set<string>>();
  const trades: Contribution['trades'] = [];
  for (const n of needs) for (const i of n.inputs) {
    if (!i.producers.length) { const g = gapMap.get(i.key) ?? new Set(); g.add(productLabel(n.product)); gapMap.set(i.key, g); continue; }
    for (const buyer of n.consumers) for (const seller of i.producers) {
      if (seller.memberId !== buyer.memberId) trades.push({ input: i.key, seller, buyer, product: n.product });
    }
  }
  const gaps = [...gapMap.entries()].map(([input, by]) => ({ input, neededBy: [...by] })).sort((a, b) => b.neededBy.length - a.neededBy.length);
  const owning = new Set([...prod.values()].flat().map((p) => p.memberId));
  const firstGap = gaps[0]?.input ?? null;
  const candidates = (s.party?.members ?? [])
    .filter((m) => !owning.has(m.id))
    .map((m) => { const p = s.profiles[m.id] ?? null, k = skillsOf(s, m.id); return { member: m, profile: p, economy: k?.economy ?? -1 }; })
    .filter((c) => c.economy >= 0)
    .sort((a, b) => b.economy - a.economy)
    .slice(0, 8)
    .map((c, i) => ({ ...c, suggestion: gaps[i % Math.max(1, gaps.length)]?.input ?? firstGap }));
  return { gaps, trades, candidates, needs };
}

export type PresenceRow = { member: Member; profile: Profile; status: 'chez lui' | 'visite' | 'étranger' };
/** Où sont les membres dont on a le profil, regroupés par région actuelle. */
export function presence(s: Store): { region: string; slug: string; rows: PresenceRow[] }[] {
  const groups = new Map<string, { region: string; slug: string; rows: PresenceRow[] }>();
  for (const m of s.party?.members ?? []) {
    const p = s.profiles[m.id];
    if (!p?.region) continue;
    const home = p.citizenRegion?.slug ?? null;
    const status: PresenceRow['status'] = home === p.region.slug ? 'chez lui'
      : countryOf(home) && countryOf(home) !== countryOf(p.region.slug) ? 'étranger' : 'visite';
    const g = groups.get(p.region.slug) ?? { region: p.region.name, slug: p.region.slug, rows: [] };
    g.rows.push({ member: m, profile: p, status });
    groups.set(p.region.slug, g);
  }
  return [...groups.values()].sort((a, b) => b.rows.length - a.rows.length || a.region.localeCompare(b.region));
}
