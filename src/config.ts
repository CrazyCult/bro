// Parti suivi par le site. Tant que BRO n'existe pas dans le jeu, on teste avec un vrai parti.
// AU LANCEMENT DE BRO : remplacer `adresse` (et `nom`) par ceux de la page du parti BRO dans le jeu, puis rebâtir.
// L'adresse est celle qu'affiche le navigateur sur la page du parti (parlamentum.org/…/<identifiant>).
export const PARTI_SUIVI = {
  /** Nom affiché tant qu'aucune page du parti n'a été importée (ensuite, le nom du jeu est utilisé). */
  nom: '',
  adresse: 'https://parlamentum.org/parties/cmv2nywyp04pyrohdl00ylgrk',
  /** true tant que le site suit un autre parti que BRO (affiche un bandeau). */
  test: true,
};

/** Identifiant du jeu (c + ~24 caractères) tiré d'une adresse, ou null. */
export function idDepuisAdresse(adresse: string): string | null {
  return adresse.match(/\bc[a-z0-9]{20,32}\b/)?.[0] ?? null;
}

export const PARTI_ID = idDepuisAdresse(PARTI_SUIVI.adresse);

/** Nom à afficher : celui du parti importé, sinon celui du réglage, sinon un libellé générique. */
export const nomParti = (importe?: string | null) => importe || PARTI_SUIVI.nom || 'le parti suivi';
