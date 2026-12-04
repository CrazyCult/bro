// Stockage du prototype : dans le navigateur. À la mise en ligne, remplacé par la base Vercel
// derrière la connexion Discord (mêmes fonctions merge/summary).
import type { Bundle, Store } from './types';
import { emptyStore } from './types';

const KEY = 'broSite.v1';

export function load(): Store {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s && typeof s === 'object') return { ...emptyStore(), ...s }; } catch { /* ignorer */ }
  return emptyStore();
}
export function save(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* stockage plein ou bloqué */ } }

export type MergeReport = { lines: string[]; needsOwner: boolean };

/**
 * Ne garde la page de parti d'un import que si c'est le parti suivi (`partiId`, voir config.ts).
 * Sans parti suivi configuré, tout est gardé. Renvoie un message si la page a été écartée.
 */
export function onlyTrackedParty(b: Bundle, partiId: string | null, nom: string): string | null {
  if (!partiId || !b.party || b.party.id === partiId) return null;
  const autre = b.party.name;
  b.party = null;
  return `Page du parti « ${autre} » ignorée : ce n’est pas ${nom}.`;
}

/**
 * Fusionne un import. Les données plus récentes remplacent les anciennes.
 * `ownerId` sert quand des entreprises arrivent sans propriétaire connu.
 */
export function merge(s: Store, b: Bundle, ownerId?: string): MergeReport {
  const lines: string[] = [];
  if (s.demo) { Object.assign(s, emptyStore()); lines.push('Données de démo retirées.'); }
  if (b.party) {
    s.party = b.party;
    lines.push(`Parti ${b.party.name} : ${b.party.members.length} membres.`);
  }
  for (const p of b.profiles) {
    const old = s.profiles[p.id];
    if (!old || old.importedAt <= b.at) s.profiles[p.id] = { ...p, importedAt: b.at };
  }
  if (b.profiles.length) lines.push(`${b.profiles.length} profil(s) : ${b.profiles.map((p) => p.name).join(', ')}.`);
  if (b.listings.length) {
    if (!s.listings || s.listings.at <= b.at) s.listings = { at: b.at, items: b.listings };
    lines.push(`${b.listings.length} offre(s) du marché.`);
  }
  let needsOwner = false;
  if (b.companies) {
    const owner = b.companies.ownerId ?? b.by?.id ?? ownerId ?? null;
    if (!owner) needsOwner = true;
    else {
      s.companies[owner] = { list: b.companies.list, importedAt: b.at };
      lines.push(`${b.companies.list.length} entreprise(s) de ${b.by?.name ?? s.profiles[owner]?.name ?? 'ce membre'}.`);
    }
  }
  // Un membre qui importe sa propre fiche la partage avec le parti.
  if (b.by && (b.companies || b.profiles.some((p) => p.id === b.by!.id))) s.shared[b.by.id] = b.at;
  return { lines, needsOwner };
}
