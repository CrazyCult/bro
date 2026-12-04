# Site BRO — prototype

> Pour reprendre le projet (humain ou Claude Code) : lire `CLAUDE.md`, puis `docs/SPEC.md`, `docs/API-JEU.md`, `docs/ROADMAP.md`.

Site du parti BRO (Parlamentum) : membres, usines, ce que chacun peut apporter, présence par région.
Indépendant de l'extension Parlamentum Brain.

## Principe
- Le site **ne lit jamais le jeu lui-même** (toutes les adresses du jeu exigent une connexion).
- Les données viennent des membres, avec le **favori « Import BRO »** : un clic sur parlamentum.org (connecté) et il
  lit tranquillement la page du parti, puis le profil et les usines de chaque membre (GET seulement, une page toutes
  les 1,5 s), filtre par **liste blanche** (ni jeton, ni argent, ni pays réel, ni présentation, aucun non-membre)
  et envoie le tout au site, qui s'ouvre et affiche l'avancement. Code `BRO1:…` à coller en secours.
- Prototype : les données restent dans le navigateur. Étape suivante : connexion Discord + base partagée.

## Lancer en local
```
npm install
npm run build      # produit dist/
npm test           # tests unitaires
```
Ouvre `dist/index.html` dans un navigateur.

## Adresse du site dans le favori
Le favori envoie directement au site (fenêtre + postMessage, origine vérifiée des deux côtés). Son adresse est figée
à la construction : variable `BRO_SITE_URL`, sinon l'adresse de production Vercel (`VERCEL_PROJECT_PRODUCTION_URL`),
sinon `http://localhost:8765` (tests). Si le jeu bloque la fenêtre, le favori affiche un code de secours à coller.

## Mettre en ligne sur Vercel (gratuit)
1. Crée un compte sur vercel.com (connexion avec GitHub conseillée).
2. Mets ce dossier dans un dépôt GitHub (privé), puis sur Vercel : **Add New → Project → Import** ce dépôt.
3. Vercel lit `vercel.json` : commande `npm run build`, dossier `dist`. Clique **Deploy**.
4. Le site est en ligne sur une adresse `….vercel.app`. Un nom de domaine peut être ajouté ensuite.

## Étape suivante : connexion Discord
- Application Discord (discord.com/developers) avec la portée `identify` + `guilds.members.read`.
- Accès réservé aux membres ayant le **rôle BRO** sur le serveur du parti.
- Base de données hébergée (ex. Vercel Postgres ou Upstash) pour partager les imports entre membres.
- Chaque membre n'importe que sa propre fiche ; seuls les responsables importent la page du parti.

## Fichiers
- `src/parse.ts` — lecture des réponses du jeu, liste blanche.
- `src/codec.ts` — code d'import `BRO1:`.
- `src/analysis.ts` — vue d'ensemble, producteurs, trous de chaîne, échanges, présence.
- `src/demo.ts` — données de démo entièrement fictives.
- `bookmarklet/src.ts` — le favori d'import.
- `src/catalog.ts` — recettes de production (copie du simulateur BRO).
