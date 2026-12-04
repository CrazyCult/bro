import { describe, expect, it } from 'vitest';
import { activity, contributions, countryOf, overview, presence, producerMap } from '../src/analysis';
import { decodeBundle, encodeBundle } from '../src/codec';
import { demoStore } from '../src/demo';
import { parseProfile } from '../src/parse';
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
