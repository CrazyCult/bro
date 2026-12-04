// Lecture défensive des réponses du jeu → modèle à liste blanche. Tout champ inconnu est ignoré.
import type { Company, Listing, Member, Party, Place, Profile, PubCompany, WorldPlayer } from './types';

type O = Record<string, unknown>;
const o = (v: unknown): O => (v && typeof v === 'object' && !Array.isArray(v) ? (v as O) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v.length ? v : null);
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const n0 = (v: unknown) => num(v) ?? 0;
const place = (v: unknown): Place | null => { const p = o(v); const slug = str(p.slug), name = str(p.name); return slug || name ? { slug: slug ?? '', name: name ?? slug ?? '' } : null; };

export function parseParty(raw: unknown): Party | null {
  const d = o(raw);
  const id = str(d.id), name = str(d.name);
  if (!id || !name || !Array.isArray(d.members)) return null;
  const members: Member[] = arr(d.members).map(o).flatMap((m) => {
    const mid = str(m.id), mname = str(m.name);
    return mid && mname ? [{ id: mid, name: mname, level: n0(m.level), role: str(m.role) ?? 'MEMBER', joinedAt: str(m.joinedAt), lastSeenAt: str(m.lastSeenAt), citizen: m.citizen === true }] : [];
  });
  return {
    id, name, abbr: str(d.abbr) ?? '', description: str(d.description) ?? '',
    stateName: str(d.stateName), hqRegionName: str(d.hqRegionName), leaderId: str(d.leaderId),
    seats: n0(d.seats), membershipMode: str(d.membershipMode), members,
  };
}

export function parseProfile(raw: unknown): Profile | null {
  const d = o(raw);
  const id = str(d.id), name = str(d.name);
  if (!id || !name || d.isSystem === true) return null;
  const rec = o(d.record), work = o(rec.work), war = o(rec.war), emp = o(rec.employer), party = o(d.party);
  return {
    id, name, level: n0(d.level),
    strength: n0(d.strength), education: n0(d.education), economySkill: n0(d.economySkill), rank: str(d.rank),
    lastSeenAt: str(d.lastSeenAt),
    citizenState: str(o(d.citizenState).name), region: place(d.region), citizenRegion: place(d.citizenRegion),
    partyId: str(party.id), partyRole: str(party.role),
    companyCount: num(d.companyCount),
    employer: str(emp.name) ? { name: str(emp.name)!, produces: str(emp.produces) } : null,
    work: Object.keys(work).length ? { shifts: n0(work.shifts), units: n0(work.units) } : null,
    war: Object.keys(war).length ? { damage: n0(war.damage), hits: n0(war.hits), wars: n0(war.wars) } : null,
    ministerRoles: arr(d.ministerRoles).flatMap((r) => (typeof r === 'string' ? [r] : [])),
    topCompanies: parsePlayerCompanies(rec.topCompanies).slice(0, 3),
  };
}

/** Usines d'un joueur vues de l'extérieur : `record.topCompanies` du profil, ou GET /api/players/:id/companies. */
export function parsePlayerCompanies(raw: unknown): PubCompany[] {
  const list = Array.isArray(raw) ? raw : arr(o(raw).companies);
  return list.map(o).flatMap((c) => {
    const id = str(c.id), produces = str(c.produces);
    if (!id || !produces) return [];
    return [{ id, name: str(c.name) ?? '', produces, tier: str(c.tier) ?? 'T1', level: num(c.level) ?? 1,
      regionName: str(c.regionName) ?? str(o(c.region).name) }];
  });
}

/** Classement mondial (GET /api/world/players). Le filtrage aux membres du parti se fait à l'appel. */
export function parseWorldPlayers(raw: unknown): WorldPlayer[] {
  const list = Array.isArray(raw) ? raw : arr(o(raw).players);
  return list.map(o).flatMap((p) => {
    const id = str(p.id), name = str(p.name);
    if (!id || !name) return [];
    return [{ id, name, level: n0(p.level), strength: n0(p.strength), education: n0(p.education), economySkill: n0(p.economySkill),
      xp: num(p.xp), citizenSince: str(p.citizenSince), inactiveAt: str(p.inactiveAt), citizenState: str(o(p.citizenState).name) }];
  });
}

/** Réponse de /api/companies (ses propres entreprises). */
export function parseCompanies(raw: unknown): Company[] {
  const list = Array.isArray(raw) ? raw : arr(o(raw).companies);
  return list.map(o).flatMap((c) => {
    const id = str(c.id), produces = str(c.produces);
    if (!id || !produces || 'slug' in c) return [];
    return [{
      id, produces, tier: str(c.tier) ?? 'T1', level: num(c.level) ?? 1, region: place(c.region),
      maxEmployees: num(c.maxEmployees), employees: Array.isArray(c.employments) ? c.employments.length : num(c.employees),
    }];
  });
}

/** Offres du marché national : seules les ventes, avec le vendeur. Prix en centièmes → unités. */
export function parseListings(raw: unknown): Listing[] {
  return arr(raw).map(o).flatMap((l) => {
    const ownerId = str(l.ownerId), itemType = str(l.itemType);
    if (!ownerId || !itemType || (str(l.side) && str(l.side) !== 'SELL') || l.cancelledAt) return [];
    const remaining = n0(l.remaining ?? l.quantity);
    if (remaining <= 0) return [];
    return [{ ownerId, ownerName: str(o(l.owner).name) ?? '?', itemType, tier: str(l.tier) ?? 'T1', price: n0(l.pricePerUnit) / 100, remaining }];
  });
}
