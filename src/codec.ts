// Code d'import « BRO1: » : JSON compressé en base64 (UTF-8). Le favori l'écrit, le site le lit.
import { parseCompanies, parseListings, parseParty, parsePlayerCompanies, parseProfile, parseWorldPlayers } from './parse';
import type { Bundle, Company } from './types';

export const PREFIX = 'BRO1:';

function b64encode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(s: string): string {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export const encodeBundle = (b: Bundle) => PREFIX + b64encode(JSON.stringify(b));

/** Décode et RE-VALIDE tout le contenu (un code peut avoir été modifié à la main). */
export function decodeBundle(code: string): { ok: true; bundle: Bundle } | { ok: false; error: string } {
  const t = code.trim().replace(/\s+/g, '');
  if (!t.startsWith(PREFIX)) return { ok: false, error: 'Ce n’est pas un code BRO (il doit commencer par BRO1:).' };
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(b64decode(t.slice(PREFIX.length))); } catch { return { ok: false, error: 'Code illisible : il a peut-être été coupé pendant le copier-coller.' }; }
  if (!raw || raw.v !== 1) return { ok: false, error: 'Version de code inconnue.' };
  const by = raw.by && typeof raw.by === 'object' ? raw.by as { id?: unknown; name?: unknown } : null;
  const c = raw.companies && typeof raw.companies === 'object' ? raw.companies as { ownerId?: unknown; list?: unknown } : null;
  const list: Company[] = c ? parseCompanies(c.list) : [];
  const bundle: Bundle = {
    v: 1,
    at: typeof raw.at === 'string' ? raw.at : new Date().toISOString(),
    by: by && typeof by.id === 'string' && typeof by.name === 'string' ? { id: by.id, name: by.name } : null,
    party: raw.party ? parseParty(raw.party) : null,
    profiles: Array.isArray(raw.profiles) ? raw.profiles.flatMap((p) => { const x = parseProfile(p); return x ? [x] : []; }) : [],
    listings: parseListings(raw.listings),
    companies: list.length ? { ownerId: c && typeof c.ownerId === 'string' ? c.ownerId : null, list } : null,
    playerCompanies: Array.isArray(raw.playerCompanies) ? raw.playerCompanies.flatMap((x) => {
      const e = x && typeof x === 'object' ? x as { playerId?: unknown; list?: unknown } : {};
      return typeof e.playerId === 'string' ? [{ playerId: e.playerId, list: parsePlayerCompanies(e.list) }] : [];
    }) : [],
    stats: parseWorldPlayers(raw.stats),
  };
  if (!bundle.party && !bundle.profiles.length && !bundle.listings.length && !bundle.companies && !bundle.playerCompanies!.length && !bundle.stats!.length) return { ok: false, error: 'Le code ne contient rien d’utilisable.' };
  return { ok: true, bundle };
}
