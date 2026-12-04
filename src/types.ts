// Modèle du site BRO. Uniquement des champs sur liste blanche, tirés des réponses du jeu
// observées le 4 décembre 2026 (reconnaissance v2). Jamais de jeton, d'argent, de code de parrainage
// ni de pays réel.

export type Member = {
  id: string; name: string; level: number; role: string;
  joinedAt: string | null; lastSeenAt: string | null; citizen: boolean;
};

export type Party = {
  id: string; name: string; abbr: string; description: string;
  stateName: string | null; hqRegionName: string | null; leaderId: string | null;
  seats: number; membershipMode: string | null; members: Member[];
};

export type Place = { slug: string; name: string };

export type Profile = {
  id: string; name: string; level: number;
  strength: number; education: number; economySkill: number; rank: string | null;
  lastSeenAt: string | null;
  citizenState: string | null; region: Place | null; citizenRegion: Place | null;
  partyId: string | null; partyRole: string | null;
  companyCount: number | null;
  employer: { name: string; produces: string | null } | null;
  work: { shifts: number; units: number } | null;
  war: { damage: number; hits: number; wars: number } | null;
  ministerRoles: string[];
  /** Aperçu des plus grosses usines (≤ 3), visible sur le profil de n'importe quel joueur. */
  topCompanies: PubCompany[];
};

/** Usine d'un joueur vue de l'extérieur (profil, ou page de ses entreprises). Pas d'effectifs. */
export type PubCompany = { id: string; name: string; produces: string; tier: string; level: number; regionName: string | null };

/** Ligne du classement mondial (Stats), gardée seulement pour les membres du parti. */
export type WorldPlayer = {
  id: string; name: string; level: number; strength: number; education: number; economySkill: number;
  xp: number | null; citizenSince: string | null; inactiveAt: string | null; citizenState: string | null;
};

export type Company = {
  id: string; produces: string; tier: string; level: number;
  region: Place | null; maxEmployees: number | null; employees: number | null;
};

export type Listing = { ownerId: string; ownerName: string; itemType: string; tier: string; price: number; remaining: number };

/** Ce qu'un import apporte. `by` = joueur qui a fait l'import, quand on le sait. */
export type Bundle = {
  v: 1; at: string; by: { id: string; name: string } | null;
  party: Party | null; profiles: Profile[]; listings: Listing[];
  companies: { ownerId: string | null; list: Company[] } | null;
  /** Toutes les usines de joueurs (GET /api/players/:id/companies). Absent des anciens codes. */
  playerCompanies?: { playerId: string; list: PubCompany[] }[];
  /** Classement mondial, déjà filtré aux membres du parti par le favori. Absent des anciens codes. */
  stats?: WorldPlayer[];
};

export type Store = {
  party: Party | null;
  profiles: Record<string, Profile & { importedAt: string }>;
  companies: Record<string, { list: Company[]; importedAt: string }>;
  listings: { at: string; items: Listing[] } | null;
  /** Toutes les usines d'un joueur, vues sur sa page profil. */
  playerCompanies: Record<string, { list: PubCompany[]; importedAt: string }>;
  /** Classement mondial (membres du parti seulement). */
  stats: Record<string, WorldPlayer & { importedAt: string }>;
  /** Membres qui ont importé eux-mêmes leur fiche. */
  shared: Record<string, string>;
  demo: boolean;
};

export const emptyStore = (): Store => ({ party: null, profiles: {}, companies: {}, playerCompanies: {}, stats: {}, listings: null, shared: {}, demo: false });
