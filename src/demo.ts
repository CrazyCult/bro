// Données de démonstration ENTIÈREMENT FICTIVES (parti, noms, usines), au format exact des
// réponses du jeu. Elles passent par le même chemin que les vrais imports (parse → merge).
import { parseCompanies, parseListings, parseParty, parsePlayerCompanies, parseProfile, parseWorldPlayers } from './parse';
import { merge } from './store';
import { emptyStore, type Store } from './types';

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
const id = (i: number) => `cdemo${String(i).padStart(4, '0')}${'x'.repeat(16)}`;

const NAMES = ['Aster', 'Bruma', 'Cobalt', 'Dalia', 'Eskel', 'Fenra', 'Gwenn', 'Hoel', 'Ilda', 'Jarno', 'Kael', 'Loïza',
  'Morvan', 'Nolwenn', 'Orin', 'Perig', 'Quill', 'Riwal', 'Sterenn', 'Tanguy', 'Ulla', 'Vefa', 'Yann-Lo', 'Zoé'];
const REGIONS = [
  { slug: 'id-jawa-barat', name: 'Jawa Barat' }, { slug: 'id-lampung', name: 'Lampung' },
  { slug: 'id-bali', name: 'Bali' }, { slug: 'id-jakarta', name: 'Jakarta' }, { slug: 'es-valencia', name: 'Valencia' },
];
const FACTORIES = [
  { produces: 'IRON_RAW', tier: 'T1' }, { produces: 'GRAIN_RAW', tier: 'T1' }, { produces: 'WEAPON', tier: 'T2' },
  { produces: 'FOOD', tier: 'T1' }, { produces: 'WEAPON', tier: 'T1' }, { produces: 'CONSTRUCTION_MATERIALS', tier: 'T1' },
  { produces: 'COAL_RAW', tier: 'T1' }, { produces: 'FOOD', tier: 'T2' },
];

const TOP = [{ produces: 'TIMBER_RAW', tier: 'T1' }, { produces: 'COPPER_RAW', tier: 'T1' }, { produces: 'OIL_RAW', tier: 'T1' },
  { produces: 'GRAIN_RAW', tier: 'T1' }, { produces: 'COTTON_RAW', tier: 'T1' }, { produces: 'IRON_RAW', tier: 'T1' }];

export function demoStore(now = Date.now()): Store {
  seed = 42;
  const ago = (h: number) => new Date(now - h * 3_600_000).toISOString();
  const at = new Date(now).toISOString();
  const members = NAMES.map((name, i) => ({
    id: id(i), name, avatarUrl: '', frameKey: null, level: 5 + Math.floor(rnd() * 30),
    role: i === 0 ? 'LEADER' : i < 3 ? 'OFFICER' : 'MEMBER',
    joinedAt: ago(24 * (5 + Math.floor(rnd() * 60))), lastSeenAt: ago(pick([1, 3, 8, 20, 30, 70, 200, 400])),
    citizen: rnd() > 0.15,
  }));
  const party = parseParty({
    id: 'cdemoparty0000000000000000', name: 'Parti Démo', abbr: 'DEMO', avatarUrl: '',
    description: 'Parti fictif pour essayer le site. Importe ton vrai parti pour le remplacer.',
    membershipMode: 'OPEN', stateName: 'Republik Indonesia', hqRegionName: 'Jawa Barat', skipPresidential: false,
    leaderId: id(0), candidate: null, createdAt: ago(24 * 80), seats: 2, members, applications: [],
  });
  const s = emptyStore();
  const profiles = members.slice(0, 18).map((m, i) => {
    const home = pick(REGIONS.slice(0, 4));
    const here = rnd() < 0.7 ? home : pick(REGIONS);
    return parseProfile({
      id: m.id, name: m.name, level: m.level, isSystem: false, about: '', realCountryIso: 'XX',
      strength: Math.floor(rnd() * 60), education: Math.floor(rnd() * 60), economySkill: 5 + Math.floor(rnd() * 50),
      rank: pick(['RECRUIT', 'PRIVATE', 'CORPORAL', 'SERGEANT']), lastSeenAt: m.lastSeenAt,
      citizenState: { id: 'x', name: here.slug.startsWith('es') && !m.citizen ? 'España' : 'Republik Indonesia', color: '#c00' },
      region: here, citizenRegion: home,
      party: { id: 'cdemoparty0000000000000000', abbr: 'DEMO', name: 'Parti Démo', role: m.role },
      companyCount: i < 8 ? 1 : i < 12 ? 4 : 0, ministerRoles: i === 1 ? ['MINISTER_ECONOMY'] : [],
      record: { war: { damage: String(Math.floor(rnd() * 90000)), hits: Math.floor(rnd() * 300), wars: Math.floor(rnd() * 6), weapons: 0 },
        work: { shifts: Math.floor(rnd() * 400), units: String(Math.floor(rnd() * 30000)) },
        employer: { id: 'e', name: pick(['IRON MINE', 'PT. NUSANTARA FOOD', 'Bumi Resource']), produces: pick(['IRON_RAW', 'FOOD']), ownerName: '?' },
        // Aperçu des 3 plus grosses usines, visible sur le profil (membres 8 à 11).
        topCompanies: i >= 8 && i < 12 ? TOP.slice(i - 8, i - 5).map((t, k) => ({ id: `cdemotop${i}${k}${'z'.repeat(16)}`, name: `Usine ${t.produces}`, type: 'RAW', ...t, level: 1 + k })) : [] },
    });
  }).flatMap((p) => (p ? [p] : []));
  merge(s, { v: 1, at, by: null, party, profiles, listings: [], companies: null });
  // Toutes les usines des membres 10 et 11, vues sur leur page profil → entreprises.
  const playerCompanies = [10, 11].map((i) => ({ playerId: members[i]!.id, list: parsePlayerCompanies(TOP.slice(0, 4).map((t, k) => ({
    id: `cdemopc${i}${k}${'w'.repeat(17)}`, name: `Usine ${t.produces}`, type: 'RAW', ...t, level: 2 + k, regionName: REGIONS[k % 4]!.name }))) }));
  // Classement Stats : compétences des membres sans profil importé (18 à 23) + un non-membre, écarté à la fusion.
  const stats = parseWorldPlayers({ total: 7, players: [...members.slice(18), { id: 'cdemooutsider0000000000000', name: 'Étranger', level: 40 }].map((m) => ({
    id: m.id, name: m.name, level: m.level, strength: Math.floor(rnd() * 60), education: Math.floor(rnd() * 60), economySkill: 5 + Math.floor(rnd() * 50),
    xp: 1000 + Math.floor(rnd() * 50000), citizenSince: ago(24 * 30), inactiveAt: m.name === 'Zoé' ? ago(24 * 9) : null, citizenState: { name: 'Republik Indonesia' } })) });
  merge(s, { v: 1, at, by: null, party: null, profiles: [], listings: [], companies: null, playerCompanies, stats });
  // Fiches partagées : 8 membres ont importé leurs entreprises.
  FACTORIES.forEach((f, i) => {
    const m = members[i]!;
    const list = parseCompanies([{ id: `cdemoco${i}${'y'.repeat(18)}`, type: f.produces.endsWith('_RAW') ? 'RAW' : 'MANUFACTURING', produces: f.produces, tier: f.tier,
      level: 1 + Math.floor(rnd() * 5), maxEmployees: 6, employments: [], region: REGIONS[i % 4] }]);
    merge(s, { v: 1, at, by: { id: m.id, name: m.name }, party: null, profiles: [], listings: [], companies: { ownerId: m.id, list } });
  });
  // Offres au marché : quelques membres sans fiche vendent ce qu'ils produisent.
  const listings = parseListings([12, 14, 16, 20].map((i, k) => ({
    id: `l${k}`, ownerId: members[i]!.id, side: 'SELL', itemType: pick(['COPPER_RAW', 'COTTON_RAW', 'FOOD', 'OIL_RAW']), tier: 'T1',
    pricePerUnit: String(100 + Math.floor(rnd() * 300)), quantity: '500', remaining: String(100 + Math.floor(rnd() * 900)), cancelledAt: null, owner: { name: members[i]!.name },
  })));
  merge(s, { v: 1, at, by: null, party: null, profiles: [], listings, companies: null });
  s.demo = true;
  return s;
}
