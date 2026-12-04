# CLAUDE.md — Site BRO

Site du parti **BRO — Bretagne Réunie et Ouverte**, pour le jeu en ligne Parlamentum (parlamentum.org).
Propriétaire : CrazyCult (co-fondateur avec erylios). Langue de l'interface et des messages : **français**.

Lire d'abord : `docs/SPEC.md` (ce qu'on construit), `docs/API-JEU.md` (ce que le jeu renvoie), `docs/ROADMAP.md` (ordre de travail).

## Règles non négociables
1. **Le site ne lit jamais le jeu lui-même.** Toutes les adresses du jeu exigent un jeton de connexion. Le site et le
   serveur ne demandent, ne stockent, ne reçoivent et n'utilisent jamais le jeton, les cookies ou les en-têtes d'un joueur.
   Seul le favori, dans l'onglet du jeu du membre, se sert de la session du jeu pour ses lectures (règle 4) : elle reste
   dans cette page, en mémoire, et n'entre jamais dans les données envoyées (test e2e : « FAKE » absent).
2. **Aucune action dans le jeu** : pas de vote, travail, achat/vente, candidature, message, réaction, récolte de
   récompenses ni consommation automatique. Les votes du site sont internes au parti.
3. **Liste blanche** : toute donnée du jeu passe par `src/parse.ts` (côté favori ET côté serveur, re-validée). Jamais :
   jeton, or/argent, code de parrainage, `realCountryIso` (pays réel), `about`, e-mail.
4. **Lecture douce** (décidée le 5 décembre par CrazyCult) : un clic sur le favori lance `src/harvest.ts`, qui lit en
   GET seulement, une requête à la fois, pause `HARVEST_DELAY_MS` (1,5 s), longue pause si le jeu répond 429, arrêt net
   sur 401/403. Liste fermée de routes (`routes` dans harvest.ts) : `/api/me`, `/api/parties/:id`,
   `/api/players/:id/profile`, `/api/players/:id/companies`, `/api/market`. Identifiants vérifiés avant d'entrer dans une
   adresse. Seuls les membres du parti sont gardés. Jamais de POST/PUT/DELETE.
5. **Données de test fictives** : noms inventés, identifiants `cdemo…`. Jamais de vraies données de joueurs dans le dépôt.
6. **Ne pas inventer de règles du jeu ni de dates.** Marquer toute estimation comme telle.
7. **Secrets** : uniquement en variables d'environnement Vercel, jamais dans le dépôt. `.env*` est ignoré.

## Commandes
```
npm install
npm run build     # esbuild → dist/ (site statique + favori intégré)
npm test          # vitest (tests unitaires)
npm run check     # tsc --noEmit
python3 tests/e2e.py   # Playwright : favori sur un faux site du jeu → envoi direct + secours → vues (Chrome requis, build local)
```

## Architecture actuelle (prototype v0.1)
- TypeScript strict, sans framework, rendu par chaînes HTML échappées (`esc`). esbuild IIFE.
- Stockage local (`src/store.ts`, localStorage) — à remplacer par l'API serveur en phase 2 sans changer `merge()`.
- `src/catalog.ts` est une copie du catalogue du simulateur BRO (recettes) : ne pas le modifier ici sans le noter.
- Parti suivi : lien collé sur la page Importer (localStorage `broSite.parti`), transmis au favori dans `bro:ready` ; par défaut `src/config.ts` (`PARTI_SUIVI`, en test sur parties/cmv2nywyp04pyrohdl00ylgrk). Changer de parti efface les données de l'ancien. Le favori et l'import écartent la page de tout autre parti.
- Relevé : `src/harvest.ts` (pur, testé avec un faux jeu) ; le favori fournit `get` et affiche l'avancement, aussi envoyé au site (`bro:progress`).
- Envoi direct favori → site : `#recevoir` (src/main.ts) n'accepte que les messages de parlamentum.org venant de la fenêtre qui l'a ouvert ; adresse du site figée au build (`BRO_SITE_URL` / `VERCEL_PROJECT_PRODUCTION_URL`).
- Routage par hash simple : `#membres`, `#presence`, `#production`, `#importer` (pas de `#/chemin`).
- Pas de `alert`/`confirm`/`prompt` (bloqués dans l'aperçu Claude) : messages et confirmations dans la page.

## Conventions
- Interface sombre or/bleu nuit (voir `public/style.css`), sobre.
- Tout texte venant du jeu ou des membres est échappé avant insertion HTML.
- Chaque nouvelle analyse = fonction pure dans `src/analysis.ts` + test dans `tests/`.
- Messages de commit en français, courts.
