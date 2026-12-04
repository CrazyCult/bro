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
