// Relevé automatique, lancé par le favori dans l'onglet du jeu du membre.
// Lecture seule et lente : une requête GET à la fois, sur une liste fermée de routes, avec une pause entre deux.
// La fonction `get` est fournie par le favori (elle passe par la session du jeu, qui ne quitte jamais la page) ;
// ici on ne voit que les réponses, qui passent toutes par la liste blanche de parse.ts.
import { parseListings, parseParty, parsePlayerCompanies, parseProfile } from './parse';
import type { Bundle, Profile } from './types';

export type Get = (path: string) => Promise<{ status: number; body: unknown }>;
export type Progress = { done: number; total: number; label: string };
export type HarvestResult = { ok: true; bundle: Bundle; skipped: number } | { ok: false; error: string; bundle: Bundle };

/** Pause entre deux requêtes : le relevé d'un parti de 30 membres prend environ 1 min 30. */
export const HARVEST_DELAY_MS = 1500;
/** Pause si le jeu demande de ralentir (429), une seule fois par requête. */
export const SLOWDOWN_MS = 30_000;

const ID = /^[A-Za-z0-9_-]{6,64}$/; // un identifiant du jeu ne va dans une adresse que s'il a cette forme

/** Les seules adresses que le relevé peut lire. */
export const routes = {
  me: () => '/api/me',
  party: (id: string) => `/api/parties/${id}`,
  profile: (id: string) => `/api/players/${id}/profile`,
  companies: (id: string) => `/api/players/${id}/companies`,
  market: () => '/api/market',
};

export async function harvest(o: {
  get: Get; partyId: string | null; market?: boolean;
  delayMs?: number; slowdownMs?: number; sleep?: (ms: number) => Promise<void>;
  onProgress?: (p: Progress) => void; shouldStop?: () => boolean;
}): Promise<HarvestResult> {
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const delay = o.delayMs ?? HARVEST_DELAY_MS, slow = o.slowdownMs ?? SLOWDOWN_MS;
  const b: Bundle = { v: 1, at: new Date().toISOString(), by: null, party: null, profiles: [], listings: [], companies: null, playerCompanies: [], stats: [] };
  let first = true, skipped = 0;
  const fail = (error: string): HarvestResult => ({ ok: false, error, bundle: b });

  /** Une lecture : pause avant (sauf la première), une seule relance si le jeu demande de ralentir. */
  async function read(path: string): Promise<unknown | 'refusé' | null> {
    if (!first) await sleep(delay);
    first = false;
    let r = await o.get(path);
    if (r.status === 429) { await sleep(slow); r = await o.get(path); }
    if (r.status === 401 || r.status === 403) return 'refusé';
    if (r.status !== 200) { skipped++; return null; }
    return r.body;
  }
  const stopped = () => !!o.shouldStop?.();
  const REFUS = 'Le jeu refuse la lecture : es-tu bien connecté ? Change de page une fois dans le jeu, puis reclique le favori.';

  o.onProgress?.({ done: 0, total: 0, label: 'Qui es-tu ?' });
  const me = await read(routes.me());
  if (me === 'refusé') return fail(REFUS);
  const m = (me ?? {}) as { id?: unknown; name?: unknown };
  if (typeof m.id === 'string' && typeof m.name === 'string') b.by = { id: m.id, name: m.name }; // uniquement id et nom

  let partyId = o.partyId;
  if (!partyId && b.by && ID.test(b.by.id)) {
    const mine = await read(routes.profile(b.by.id));
    if (mine === 'refusé') return fail(REFUS);
    const p = parseProfile(mine);
    if (p) b.profiles.push(p);
    partyId = p?.partyId ?? null;
  }
  if (!partyId || !ID.test(partyId)) return fail('Aucun parti à relever : tu n’es dans aucun parti et aucun parti n’est réglé sur le site.');

  o.onProgress?.({ done: 0, total: 0, label: 'Page du parti' });
  const rawParty = await read(routes.party(partyId));
  if (rawParty === 'refusé') return fail(REFUS);
  b.party = parseParty(rawParty);
  if (!b.party) return fail('Page du parti illisible : le jeu a peut-être changé.');

  const members = b.party.members.filter((x) => ID.test(x.id));
  const total = members.length;
  const have = new Set(b.profiles.map((p) => p.id));
  for (const [i, x] of members.entries()) {
    if (stopped()) return fail(`Arrêté : ${i}/${total} membres relevés.`);
    o.onProgress?.({ done: i, total, label: x.name });
    if (!have.has(x.id)) {
      const pr = await read(routes.profile(x.id));
      if (pr === 'refusé') return fail(REFUS);
      const p: Profile | null = parseProfile(pr);
      if (p) b.profiles.push(p);
    }
    if (stopped()) return fail(`Arrêté : ${i}/${total} membres relevés.`);
    const co = await read(routes.companies(x.id));
    if (co === 'refusé') return fail(REFUS);
    if (co !== null) b.playerCompanies!.push({ playerId: x.id, list: parsePlayerCompanies(co) });
  }
  if (o.market && !stopped()) {
    o.onProgress?.({ done: total, total, label: 'Marché' });
    const mk = await read(routes.market());
    const ids = new Set(members.map((x) => x.id)); // seules les offres des membres : aucun vendeur extérieur n'est gardé
    if (mk !== 'refusé' && mk !== null) b.listings = parseListings(mk).filter((l) => ids.has(l.ownerId));
  }
  o.onProgress?.({ done: total, total, label: 'Terminé' });
  b.at = new Date().toISOString();
  return { ok: true, bundle: b, skipped };
}
