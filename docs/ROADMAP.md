# Feuille de route

Chaque étape : code + tests (`npm test`, `npm run check`, `python3 tests/e2e.py`) + note dans ce fichier.

## Fait
- [x] v0.1 — prototype local : 5 pages, favori d'import, liste blanche, démo fictive, tests unitaires et e2e.
- [x] Parti suivi réglable (`src/config.ts`) : le favori et l'import écartent tout autre parti.
- [x] Phase 1 bis (4 décembre) : `topCompanies` du profil, `/api/players/:id/companies`, `/api/world/players` filtré
      aux membres (favori ET fusion), colonne XP, « inactif (jeu) », couverture « Profils connus » sur Importer.
- [x] v0.5 — favori : bouton « Envoyer au site BRO » (fenêtre + postMessage, origines vérifiées, sans copier-coller ;
      code de secours si la fenêtre est bloquée ou si le site ne répond pas). `validateBundle` re-valide tout envoi,
      le filtre du parti suivi s'applique aussi à l'envoi direct. E2E : envoi direct + secours.
- [x] Relevé en un clic (5 décembre) : `src/harvest.ts` lit parti + profil + usines de chaque membre + marché
      (membres seulement), GET, 1,5 s entre deux pages, 429 → pause 30 s, 401 → arrêt. Avancement en direct sur le site.
      Règles 1 et 4 de CLAUDE.md mises à jour. E2E : faux jeu qui exige son en-tête de session, jeton absent des données.
- [x] Lien du parti réglable sur la page Importer (une fois) ; le favori relève ce parti-là, sans rebâtir le site.
- [x] Correctif « Le site n’a pas répondu » : l'onglet du site est rechargé à chaque envoi (`?r=`), messages acceptés
      de tout sous-domaine de parlamentum.org ; si le lien entre onglets est coupé, envoi par l'adresse (`#import=`,
      import seulement après clic, adresse nettoyée aussitôt). E2E : 2e clic, lien coupé, fenêtre bloquée.

## Phase 1 bis — compléter les fiches des membres (avant la mise en ligne)
- [x] `src/parse.ts` + favori : garder `record.topCompanies` du profil (liste blanche, voir API-JEU.md) et les
      afficher dans Membres et Production (source « profil », entre « usine » sûre et « marché » indice).
- [x] **Toutes les usines d'un joueur** : capter `GET /api/players/:id/companies` (voir API-JEU.md) dans le favori
      et `src/parse.ts` ; source « profil » sûre. Remplace `topCompanies` et rend la fiche partagée inutile pour les usines.
- [x] Favori : capter `/api/world/players` en ne gardant **que les membres du parti capté** (par `id`), pour
      compléter compétences, XP et inactivité. Ignorer `/api/world/parties|countries|regions|stats`.
- [x] Page Importer : indiquer combien de membres ont un profil connu (« 18/27 ») et lesquels manquent.

## Phase 2 — en ligne
1. [x] Mettre le projet sur GitHub (dépôt privé), `.gitignore` (node_modules, dist, .env*, .vercel).
2. [~] En-têtes de sécurité dans `vercel.json` (fait) ; premier déploiement statique sur Vercel.
3. [ ] Fonctions `api/` : session signée, connexion Discord (§4.2 de SPEC), page « Se connecter avec Discord »,
       accès refusé sans rôle BRO. Tests : signature/expiration de session, refus sans rôle (Discord simulé).
4. [ ] Base Postgres + migrations SQL (`db/migrations/*.sql`), couche d'accès typée.
5. [ ] `POST /api/import` : décoder avec `src/codec.ts`, re-valider, règles de droits (§4.3), journal. `GET /api/state`.
       Le client remplace `localStorage` par l'API ; `merge()` reste la logique de fusion (déplacée côté serveur).
6. [ ] Lien Discord ↔ joueur, avec validation par un responsable.
7. [ ] Votes (§5) : création, bulletin, clôture, historique, page « Votes ». Tests : une voix par personne,
       vote secret sans lien personne/choix, quorum, majorité deux tiers, électeur trop récent refusé.
8. [ ] Option : annonces du bot Discord.
9. [ ] Bascule sur BRO quand le parti existe dans le jeu (coller le lien du parti BRO sur la page Importer ; mettre aussi `adresse`, `nom`, `test: false` dans `src/config.ts`) ; puis branchement de l'extension Parlamentum Brain.

## Plus tard
- Hors périmètre actuel, si l'équipe change d'avis : partis rivaux, atlas des régions, pays et blocs (formes dans API-JEU.md).
- Joueurs non membres présents dans une région (après relevé de la page région).
- Historique (évolution des membres, de la production) à partir des imports successifs.
