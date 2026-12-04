# Spécification — Site BRO

Statut au 4 décembre 2026 : prototype v0.1 fait (local, sans serveur). Phase 2 à faire : mise en ligne Vercel,
connexion Discord, base partagée, votes internes. Document de référence côté équipe : « Proposition — page Mon parti
BRO » (Claude Doc).

## 1. But
Un site **à part de l'extension**, ouvert à tous les membres de BRO (avec ou sans extension), pour voir :
les membres, leurs usines, ce que chacun peut apporter, où ils sont, et décider ensemble par vote.
BRO n'existe pas encore dans le jeu : les tests se font avec les données publiques du parti **Unione Milan**,
limitées à ce que le jeu montre à tout joueur.

## 2. Pages (faites en v0.1)
| Page | Contenu |
| --- | --- |
| Vue d'ensemble | membres, actifs 24 h / 7 j, inactifs, citoyens / étrangers, fiches partagées, entreprises, trous de chaîne |
| Membres | tableau triable/filtrable : rôle, niveau, dernière connexion, région actuelle, Éco/Force/Édu, entreprises, produits, fiche |
| Présence | membres par région actuelle : chez lui / en visite (autre région) / à l'étranger (autre pays) |
| Production & apports | qui produit quoi (usine = sûr, marché = indice), trous de chaîne, candidats, échanges entre membres |
| Importer | favori « Import BRO », version console, zone de code `BRO1:…`, démo, effacer |
| **Votes (phase 2)** | voir §5 |

## 3. Données : d'où elles viennent
- Le jeu exige un jeton : le site et le serveur ne lisent **jamais** le jeu.
- **Favori « Import BRO »** (`bookmarklet/src.ts` + `src/harvest.ts`), depuis le 5 décembre : un clic sur parlamentum.org,
  connecté, et il lit lui-même, tranquillement, avec la session du jeu restée dans la page : `/api/me` (id + nom
  seulement), `/api/parties/:id`, puis pour chaque membre `/api/players/:id/profile` et `/api/players/:id/companies`,
  enfin `/api/market` (offres des membres seulement). GET seulement, une requête à la fois, 1,5 s entre deux, pause de
  30 s si le jeu répond 429, arrêt sur 401/403, bouton Arrêter. Environ 1 min 30 pour 30 membres. Liste blanche
  appliquée, puis envoi direct au site (postMessage) ou code `BRO1:` en secours.
- Qui importe quoi : **n'importe quel membre** peut relever tout le parti en un clic (ce qu'il pourrait voir à la main).

## 3 bis. Périmètre : le parti et ses membres seulement
Cible : **un parti de 20 à 30 membres**. Le site ne suit que ce parti et ses membres. Pas de partis rivaux,
d'atlas des régions ni de statistiques de pays (voir API-JEU.md si on change d'avis un jour).

Sources (lues par le relevé du favori, ou captées par l'extension) :
| Donnée | Source | Qui la fournit |
| --- | --- | --- |
| Liste des membres, rôles, activité | page du parti | un responsable |
| Région actuelle, compétences, 3 plus grosses usines (`topCompanies`), nombre d'usines | profil de chaque membre | un responsable qui ouvre les ~30 profils (5 min), ou chaque membre le sien |
| Compétences et XP | classement Stats (`/api/world/players`) | facultatif ; **filtré aux seuls membres du parti dans le favori** |
| Toutes les usines d'un membre | `/api/players/:id/companies` (page profil du joueur) | un responsable, en ouvrant la page de chaque membre |
| Ce que chacun vend | marché national | n'importe quel membre |

Le favori ne garde des listes mondiales que les lignes des membres du parti : le code reste petit et aucun
joueur extérieur au parti n'est stocké. Le relevé est automatique mais lent (≈ 60 pages par relevé pour 30 membres,
une page toutes les 1,5 s) : **à valider avec les admins du jeu** si possible, et ne pas le lancer en boucle.

## 4. Phase 2 — mise en ligne
### 4.1 Hébergement
Vercel : site statique `dist/` + fonctions serveur `api/*.ts` (runtime Node). Base : **Postgres** (Neon via la
Marketplace Vercel). Variables d'environnement :
`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_GUILD_ID`, `DISCORD_MEMBER_ROLE_ID` (rôle BRO),
`DISCORD_OFFICER_ROLE_ID`, `SESSION_SECRET`, `DATABASE_URL`, optionnel `DISCORD_BOT_TOKEN`, `DISCORD_VOTE_CHANNEL_ID`.

### 4.2 Connexion Discord
- OAuth2 « authorization code », portées `identify guilds.members.read`, paramètre `state` anti-CSRF.
- Après retour : `GET /users/@me/guilds/{guild}/member` → rôles. Accès seulement avec `DISCORD_MEMBER_ROLE_ID` ;
  responsable si `DISCORD_OFFICER_ROLE_ID`. Rôles revérifiés à chaque connexion et au plus toutes les 6 h.
- Session : cookie `HttpOnly; Secure; SameSite=Lax`, signé HMAC (`SESSION_SECRET`), 7 jours. Rien d'autre stocké
  côté navigateur que les préférences d'affichage.
- On ne garde de Discord que : id, pseudo, rôles. Pas d'e-mail.

### 4.3 Lien Discord ↔ joueur du jeu
- Au premier import de son propre profil, le membre demande le lien ; un **responsable valide** (le code d'import
  est fabriqué côté client et donc falsifiable : la validation humaine compense).
- Ensuite, un membre ne peut importer que les données dont `by.id` = son joueur lié. Seuls les responsables importent
  la page du parti. Tout import est re-validé côté serveur avec `src/parse.ts`.

### 4.4 Base de données (proposition)
```
users(discord_id PK, discord_name, is_officer bool, player_id NULL UNIQUE, link_status 'none'|'pending'|'ok',
      roles_checked_at, created_at)
party_snapshot(id PK, data jsonb, imported_by, imported_at)                  -- dernier état du parti
profiles(player_id PK, data jsonb, imported_by, imported_at)
companies(player_id PK, data jsonb, imported_by, imported_at)
listings(id PK, data jsonb, imported_by, imported_at)                        -- dernier relevé du marché
imports_log(id, discord_id, kind, at, summary)                               -- journal, sans contenu
votes(id PK, title, body, kind 'yesno'|'single'|'multi', options jsonb, secret bool, show_live bool,
      opens_at, closes_at, quorum_pct int, majority 'simple'|'two_thirds', min_seniority_days int,
      created_by, status 'open'|'closed'|'cancelled', result jsonb)
vote_participation(vote_id, discord_id, voted_at, PRIMARY KEY(vote_id, discord_id))
vote_tally(vote_id, option, count, PRIMARY KEY(vote_id, option))             -- votes secrets
vote_ballot(vote_id, discord_id, choice jsonb, updated_at, PK(vote_id, discord_id)) -- votes publics seulement
```

### 4.5 API serveur
`GET /api/auth/login` · `GET /api/auth/callback` · `POST /api/auth/logout` · `GET /api/session` ·
`GET /api/state` (tout ce que les pages affichent) · `POST /api/import` (corps = code `BRO1:`) ·
`POST /api/link` / `POST /api/link/:discordId/approve` ·
`GET /api/votes` · `POST /api/votes` · `POST /api/votes/:id/ballot` · `POST /api/votes/:id/close`.
Toutes les écritures : vérifier session, rôle, en-tête `Origin` = site, taille du corps ≤ 512 Ko, limite de débit.
En-têtes de sécurité dans `vercel.json` (CSP stricte `default-src 'self'`, `frame-ancestors 'none'`, nosniff).

## 5. Votes internes
Internes au parti : **le site ne vote jamais dans le jeu**. Usages : consigne de vote aux élections du jeu, candidat,
dépenses de la caisse, adhésions, programme.

| Réglage | Choix | Défaut proposé |
| --- | --- | --- |
| Type | oui/non/abstention · un choix · plusieurs choix | oui/non/abstention |
| Secret | secret (totaux) ou public (noms) | secret |
| Résultats | en direct ou à la clôture | à la clôture |
| Durée | 1 h à 7 jours | 48 h |
| Quorum | % des membres actifs sur 7 jours (d'après `lastSeenAt` du dernier import du parti) | 30 % |
| Majorité | simple ou deux tiers | simple |
| Électeurs | rôle BRO + joueur lié + membre du parti depuis N jours (`joinedAt`) | 3 jours |

Règles :
- Une voix par compte Discord lié. **Vote public** : modifiable jusqu'à la clôture (`vote_ballot`).
  **Vote secret** : **définitif**, enregistré en deux tables séparées (`vote_participation` sans choix, `vote_tally`
  sans nom), dans une même transaction — aucun lien stocké entre la personne et son choix. Conséquence assumée :
  pas de modification d'un vote secret.
- Clôture automatique à `closes_at` (calculée à la lecture, ou tâche planifiée Vercel Cron) ; résultat figé dans
  `votes.result` avec participation, quorum atteint ou non, option gagnante.
- Option : le bot Discord annonce l'ouverture et le résultat dans `DISCORD_VOTE_CHANNEL_ID`.

## 6. À trancher par l'équipe
- Qui lance un vote : responsables seulement, ou tout membre avec N soutiens ?
- Valider les défauts du §5 (dont « vote secret = définitif »).
- Qui détient le compte Vercel et l'application Discord ; nom de domaine éventuel.
- Afficher les joueurs non membres présents dans une région : dépend de la page région du jeu (non relevée).
