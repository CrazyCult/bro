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
};

export type Store = {
  party: Party | null;
  profiles: Record<string, Profile & { importedAt: string }>;
  companies: Record<string, { list: Company[]; importedAt: string }>;
  listings: { at: string; items: Listing[] } | null;
  /** Membres qui ont importé eux-mêmes leur fiche. */
  shared: Record<string, string>;
  demo: boolean;
};

export const emptyStore = (): Store => ({ party: null, profiles: {}, companies: {}, listings: null, shared: {}, demo: false });
