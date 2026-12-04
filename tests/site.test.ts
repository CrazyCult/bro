import { describe, expect, it } from 'vitest';
import { activity, companiesOf, contributions, countryOf, coverage, overview, presence, producerMap, skillsOf } from '../src/analysis';
import { decodeBundle, encodeBundle, validateBundle } from '../src/codec';
import { demoStore } from '../src/demo';
import { parsePlayerCompanies, parseProfile, parseWorldPlayers } from '../src/parse';
import { merge, onlyTrackedParty } from '../src/store';
import { idDepuisAdresse } from '../src/config';
import { emptyStore, type Bundle } from '../src/types';

const NOW = Date.parse('2026-12-04T20:00:00Z');

describe('liste blanche', () => {
  it('le profil ignore le pays réel, la présentation et les champs inconnus', () => {
    const p = parseProfile({ id: 'c1', name: 'A', level: 3, realCountryIso: 'FR', about: 'secret', gold: '999', region: { slug: 'id-bali', name: 'Bali' } })!;
    const json = JSON.stringify(p);
    expect(json).not.toContain('FR'); expect(json).not.toContain('secret'); expect(json).not.toContain('999');
    expect(p.region?.name).toBe('Bali');
  });
  it('un compte système est rejeté', () => expect(parseProfile({ id: 'c', name: 'Sys', isSystem: true })).toBeNull());
});

describe('code BRO1', () => {
  const b: Bundle = { v: 1, at: '2026-12-04T19:00:00Z', by: { id: 'c1', name: 'Aster' }, party: null, profiles: [], listings: [],
    companies: { ownerId: 'c1', list: [{ id: 'co1', produces: 'WEAPON', tier: 'T2', level: 3, region: null, maxEmployees: 6, employees: 1 }] } };
  it('aller-retour avec accents', () => {
    const r = decodeBundle(encodeBundle({ ...b, by: { id: 'c1', name: 'Loïza Ñ' } }));
    expect(r.ok && r.bundle.by?.name).toBe('Loïza Ñ');
  });
  it('code coupé ou étranger : message clair', () => {
    expect(decodeBundle('hello').ok).toBe(false);
    expect(decodeBundle(encodeBundle(b).slice(0, 30)).ok).toBe(false);
  });
});

describe('fusion', () => {
  it('des entreprises sans propriétaire demandent qui les possède', () => {
    const s = emptyStore();
    const r = merge(s, { v: 1, at: 'x', by: null, party: null, profiles: [], listings: [], companies: { ownerId: null, list: [{ id: 'a', produces: 'FOOD', tier: 'T1', level: 1, region: null, maxEmployees: null, employees: null }] } });
    expect(r.needsOwner).toBe(true);
    merge(s, { v: 1, at: 'x', by: null, party: null, profiles: [], listings: [], companies: { ownerId: null, list: [{ id: 'a', produces: 'FOOD', tier: 'T1', level: 1, region: null, maxEmployees: null, employees: null }] } }, 'c9');
    expect(s.companies.c9?.list).toHaveLength(1);
  });
  it('un vrai import remplace la démo', () => {
    const s = demoStore(NOW);
    merge(s, { v: 1, at: 'y', by: null, party: { id: 'p', name: 'Unione', abbr: 'UM', description: '', stateName: null, hqRegionName: null, leaderId: null, seats: 0, membershipMode: null, members: [] }, profiles: [], listings: [], companies: null });
    expect(s.demo).toBe(false); expect(Object.keys(s.profiles)).toHaveLength(0); expect(s.party?.name).toBe('Unione');
  });
});

describe('analyses (démo)', () => {
  const s = demoStore(NOW);
  it('vue d’ensemble cohérente', () => {
    const o = overview(s, NOW);
    expect(o.members).toBe(24); expect(o.citizens + o.foreigners).toBe(24);
    expect(o.activeDay).toBeLessThanOrEqual(o.activeWeek); expect(o.shared).toBe(8);
  });
  it('activité', () => {
    expect(activity(new Date(NOW - 3_600_000).toISOString(), NOW)).toBe('jour');
    expect(activity(new Date(NOW - 10 * 86_400_000).toISOString(), NOW)).toBe('inactif');
    expect(activity(null, NOW)).toBe('inconnu');
  });
  it('les armes ont besoin de fer, produit par un autre membre', () => {
    const c = contributions(s);
    expect(producerMap(s).get('IRON_RAW')?.length).toBeGreaterThan(0);
    expect(c.trades.some((t) => t.input === 'IRON_RAW' && t.product === 'WEAPON')).toBe(true);
  });
  it('trou de chaîne : matériaux de construction sans bois', () => {
    expect(contributions(s).gaps.some((g) => g.input === 'TIMBER_RAW') || producerMap(s).has('TIMBER_RAW')).toBe(true);
  });
  it('présence : statut chez lui / visite / étranger', () => {
    expect(countryOf('es-valencia')).toBe('es');
    const all = presence(s).flatMap((g) => g.rows);
    expect(all.length).toBe(18);
    for (const r of all) if (r.profile.region?.slug === r.profile.citizenRegion?.slug) expect(r.status).toBe('chez lui');
  });
});

describe('parti suivi', () => {
  const party = (id: string, name: string) => ({ id, name, abbr: 'X', description: '', stateName: null, hqRegionName: null, leaderId: null, seats: 0, membershipMode: null, members: [] });
  const ID = 'cdemoparty0000000000000001';
  it('l’identifiant est tiré de l’adresse du jeu', () => {
    expect(idDepuisAdresse(`https://parlamentum.org/parties/${ID}`)).toBe(ID);
    expect(idDepuisAdresse('')).toBeNull();
  });
  it('la page d’un autre parti est écartée, le reste de l’import est gardé', () => {
    const b: Bundle = { v: 1, at: 'z', by: null, party: party('cdemoparty0000000000000002', 'Autre'), profiles: [], listings: [], companies: null };
    expect(onlyTrackedParty(b, ID, 'Unione Milan')).toContain('Autre');
    expect(b.party).toBeNull();
  });
  it('le parti suivi passe, et sans réglage tout passe', () => {
    const b: Bundle = { v: 1, at: 'z', by: null, party: party(ID, 'Unione Milan'), profiles: [], listings: [], companies: null };
    expect(onlyTrackedParty(b, ID, 'Unione Milan')).toBeNull(); expect(b.party?.id).toBe(ID);
    const c: Bundle = { ...b, party: party('cdemoparty0000000000000002', 'Autre') };
    expect(onlyTrackedParty(c, null, 'Unione Milan')).toBeNull(); expect(c.party).not.toBeNull();
  });
});

describe('fiches des membres complétées (phase 1 bis)', () => {
  const party = { id: 'cdemoparty0000000000000009', name: 'P', abbr: 'P', description: '', stateName: null, hqRegionName: null, leaderId: null, seats: 0, membershipMode: null,
    members: [{ id: 'cdemoa', name: 'Aster', level: 3, role: 'MEMBER', joinedAt: null, lastSeenAt: null, citizen: true },
              { id: 'cdemob', name: 'Bruma', level: 4, role: 'MEMBER', joinedAt: null, lastSeenAt: null, citizen: true }] };
  const base: Bundle = { v: 1, at: '2026-12-04T20:00:00Z', by: null, party, profiles: [], listings: [], companies: null };

  it('profil : topCompanies gardé (3 au plus), sans champ inconnu', () => {
    const p = parseProfile({ id: 'cdemoa', name: 'Aster', record: { topCompanies: [1, 2, 3, 4].map((i) => ({ id: `c${i}`, name: 'U', produces: 'FOOD', tier: 'T1', level: i, type: 'RAW', gold: '999' })) } })!;
    expect(p.topCompanies).toHaveLength(3);
    expect(JSON.stringify(p.topCompanies)).not.toContain('999');
  });
  it('usines d’un joueur : lues depuis /api/players/:id/companies', () => {
    const l = parsePlayerCompanies([{ id: 'x', name: 'Mine', type: 'RAW', produces: 'IRON_RAW', tier: 'T1', level: 2, regionName: 'Bali' }, { name: 'sans id' }]);
    expect(l).toEqual([{ id: 'x', name: 'Mine', produces: 'IRON_RAW', tier: 'T1', level: 2, regionName: 'Bali' }]);
  });
  it('classement : seuls les membres du parti sont gardés, même si le code en contient d’autres', () => {
    const stats = parseWorldPlayers({ total: 2, players: [{ id: 'cdemoa', name: 'Aster', economySkill: 42, xp: 900 }, { id: 'cdemozz', name: 'Dehors', economySkill: 99 }] });
    const s = emptyStore();
    const r = merge(s, { ...base, stats });
    expect(Object.keys(s.stats)).toEqual(['cdemoa']);
    expect(r.lines.join(' ')).toContain('1 non-membre(s) ignoré(s)');
    expect(skillsOf(s, 'cdemoa')).toMatchObject({ economy: 42, xp: 900, source: 'classement' });
  });
  it('production : usines du joueur (sûr) puis aperçu du profil, le marché ne double pas', () => {
    const s = emptyStore();
    const prof = parseProfile({ id: 'cdemob', name: 'Bruma', companyCount: 5, record: { topCompanies: [{ id: 't', produces: 'COAL_RAW', tier: 'T1', level: 1 }] } })!;
    merge(s, { ...base, profiles: [prof], playerCompanies: [{ playerId: 'cdemoa', list: parsePlayerCompanies([{ id: 'u', produces: 'IRON_RAW', tier: 'T1', level: 3, regionName: 'Bali' }]) }],
      listings: [{ ownerId: 'cdemoa', ownerName: 'Aster', itemType: 'IRON_RAW', tier: 'T1', price: 1, remaining: 10 }] });
    const pm = producerMap(s);
    expect(pm.get('IRON_RAW')).toEqual([expect.objectContaining({ memberId: 'cdemoa', source: 'usine' })]);
    expect(pm.get('COAL_RAW')?.[0]?.source).toBe('profil');
    expect(companiesOf(s, 'cdemob')).toEqual({ count: 5, source: 'aperçu' });
    expect(companiesOf(s, 'cdemoa')).toEqual({ count: 1, source: 'profil' });
  });
  it('couverture : profils connus et membres manquants', () => {
    const s = emptyStore();
    merge(s, { ...base, profiles: [parseProfile({ id: 'cdemoa', name: 'Aster' })!] });
    const c = coverage(s);
    expect([c.known, c.total]).toEqual([1, 2]); expect(c.missing.map((m) => m.name)).toEqual(['Bruma']);
  });
  it('anciens codes BRO1 sans les nouveaux champs : toujours lisibles', () => {
    const old = encodeBundle(base).replace(/^BRO1:/, '');
    const r = decodeBundle('BRO1:' + old);
    expect(r.ok && r.bundle.stats).toEqual([]);
  });
  it('démo : le classement complète les membres sans profil', () => {
    const d = demoStore(NOW);
    expect(coverage(d).known).toBe(18);
    expect(Object.keys(d.stats)).toHaveLength(6);
    expect(d.party!.members.filter((m) => skillsOf(d, m.id)).length).toBe(24);
  });
});

describe('envoi direct (v0.5)', () => {
  it('un envoi est re-validé : champs privés retirés, envoi vide ou étranger refusé', () => {
    const r = validateBundle({ v: 1, at: '2026-12-04T20:00:00Z', by: { id: 'c1', name: 'A' }, profiles: [{ id: 'c1', name: 'A', realCountryIso: 'FR', about: 'x', gold: '999' }] });
    expect(r.ok).toBe(true);
    const json = JSON.stringify(r.ok && r.bundle);
    expect(json).not.toContain('"FR"'); expect(json).not.toContain('999');
    expect(validateBundle({ v: 1 }).ok).toBe(false);
    expect(validateBundle('n’importe quoi').ok).toBe(false);
    expect(validateBundle([{ v: 1 }]).ok).toBe(false);
  });
  it('date invalide remplacée, ancienne forme { ownerId } des usines acceptée', () => {
    const r = validateBundle({ v: 1, at: 'pas une date', by: null, playerCompanies: [{ ownerId: 'cdemob', list: [{ id: 'k', produces: 'IRON_RAW', tier: 'T1', level: 2, regionName: 'Lampung' }] }] });
    expect(r.ok && Number.isNaN(Date.parse(r.bundle.at))).toBe(false);
    expect(r.ok && r.bundle.playerCompanies?.[0]?.playerId).toBe('cdemob');
  });
});

import { harvest, HARVEST_DELAY_MS, type Get } from '../src/harvest';
describe('relevé automatique (favori)', () => {
  const P = 'cdemoparty0000000000000042', A = 'cdemoaaaaaaaaaaaaaaaaaaaa', B = 'cdemobbbbbbbbbbbbbbbbbbbb';
  const party = { id: P, name: 'Parti Essai', abbr: 'ESS', members: [
    { id: A, name: 'Aster', level: 3, role: 'LEADER', citizen: true }, { id: B, name: 'Bruma', level: 4, role: 'MEMBER', citizen: true },
    { id: '../../api/admin', name: 'Piège', level: 1, role: 'MEMBER', citizen: true }] };
  const game: Record<string, unknown> = {
    '/api/me': { id: A, name: 'Aster', gold: '999', referralCode: 'SECRET' },
    [`/api/parties/${P}`]: party,
    [`/api/players/${A}/profile`]: { id: A, name: 'Aster', realCountryIso: 'FR', party: { id: P } },
    [`/api/players/${B}/profile`]: { id: B, name: 'Bruma' },
    [`/api/players/${A}/companies`]: [{ id: 'k1', produces: 'IRON_RAW', tier: 'T1', level: 2, regionName: 'Bali' }],
    [`/api/players/${B}/companies`]: [],
    '/api/market': [{ ownerId: B, side: 'SELL', itemType: 'FOOD', remaining: '5', pricePerUnit: '100' }, { ownerId: 'cdehors', side: 'SELL', itemType: 'FOOD', remaining: '9', pricePerUnit: '1', owner: { name: 'Dehors' } }],
  };
  const fake = (over: Record<string, number> = {}) => {
    const calls: string[] = [];
    const get: Get = async (path) => { calls.push(path); const st = over[path]; if (st) { delete over[path]; return { status: st, body: null }; } return path in game ? { status: 200, body: game[path] } : { status: 404, body: null }; };
    return { get, calls };
  };
  const sleeps: number[] = [];
  const sleep = async (ms: number) => { sleeps.push(ms); };

  it('relève le parti puis chaque membre, lentement, sur la seule liste de routes', async () => {
    const f = fake(); sleeps.length = 0;
    const r = await harvest({ get: f.get, partyId: P, market: true, sleep });
    expect(r.ok).toBe(true);
    expect(f.calls).toEqual(['/api/me', `/api/parties/${P}`, `/api/players/${A}/profile`, `/api/players/${A}/companies`, `/api/players/${B}/profile`, `/api/players/${B}/companies`, '/api/market']);
    expect(sleeps).toEqual(Array(f.calls.length - 1).fill(HARVEST_DELAY_MS)); // une pause entre chaque requête
    const json = JSON.stringify(r.bundle);
    for (const bad of ['SECRET', '999', '"FR"', 'Dehors']) expect(json).not.toContain(bad);
    expect(f.calls.some((c) => c.includes('admin'))).toBe(false); // un identifiant douteux n'entre jamais dans une adresse
    expect(r.bundle.profiles.map((p) => p.name)).toEqual(['Aster', 'Bruma']);
    expect(r.bundle.playerCompanies?.[0]).toMatchObject({ playerId: A });
    expect(r.bundle.listings.map((l) => l.ownerId)).toEqual([B]); // offres des seuls membres
  });
  it('sans parti réglé : prend le parti du joueur connecté', async () => {
    const f = fake();
    const r = await harvest({ get: f.get, partyId: null, sleep });
    expect(r.ok && r.bundle.party?.id).toBe(P);
    expect(f.calls.filter((c) => c === `/api/players/${A}/profile`)).toHaveLength(1); // pas relu deux fois
  });
  it('connexion refusée : arrêt net avec un message clair', async () => {
    const r = await harvest({ get: fake({ '/api/me': 401 }).get, partyId: P, sleep });
    expect(r.ok).toBe(false); expect(!r.ok && r.error).toContain('connecté');
  });
  it('le jeu demande de ralentir (429) : longue pause puis une relance', async () => {
    sleeps.length = 0;
    const f = fake({ [`/api/players/${B}/profile`]: 429 });
    const r = await harvest({ get: f.get, partyId: P, sleep, slowdownMs: 30_000 });
    expect(r.ok).toBe(true); expect(sleeps).toContain(30_000);
    expect(r.ok && r.bundle.profiles).toHaveLength(2);
  });
  it('bouton Arrêter : s’arrête, garde ce qui a été relevé', async () => {
    let n = 0;
    const f = fake();
    const r = await harvest({ get: async (p) => { n++; return f.get(p); }, partyId: P, sleep, shouldStop: () => n >= 4 });
    expect(r.ok).toBe(false); expect(r.bundle.party?.id).toBe(P); expect(n).toBeLessThan(6);
  });
});
