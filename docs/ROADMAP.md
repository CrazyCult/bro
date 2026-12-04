# Feuille de route

Chaque étape : code + tests (`npm test`, `npm run check`, `python3 tests/e2e.py`) + note dans ce fichier.

## Fait
- [x] v0.1 — prototype local : 5 pages, favori d'import, liste blanche, démo fictive, tests unitaires et e2e.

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
9. [ ] Bascule sur BRO quand le parti existe dans le jeu (changer `adresse`, `nom`, `test: false` dans `src/config.ts`) ; puis branchement de l'extension Parlamentum Brain.

## Plus tard
- Joueurs non membres présents dans une région (après relevé de la page région).
- Historique (évolution des membres, de la production) à partir des imports successifs.
