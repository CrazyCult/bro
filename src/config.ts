// Parti suivi par le site. Tant que BRO n'existe pas dans le jeu, on teste avec un vrai parti.
// AU LANCEMENT DE BRO : remplacer `adresse` (et `nom`) par ceux de la page du parti BRO dans le jeu, puis rebâtir.
// L'adresse est celle qu'affiche le navigateur sur la page du parti (parlamentum.org/…/<identifiant>).
export const PARTI_SUIVI = {
  nom: 'Unione Milan',
  adresse: '',
  /** true tant que le site suit un autre parti que BRO (affiche un bandeau). */
  test: true,
};

/** Identifiant du jeu (c + ~24 caractères) tiré d'une adresse, ou null. */
export function idDepuisAdresse(adresse: string): string | null {
  return adresse.match(/\bc[a-z0-9]{20,32}\b/)?.[0] ?? null;
}

export const PARTI_ID = idDepuisAdresse(PARTI_SUIVI.adresse);
