# Ce que le jeu renvoie (observé le 4 décembre 2026)

Relevé par reconnaissance passive (formes seulement, aucune valeur). Les montants du jeu sont des entiers en
**centièmes** (`"98"` = 0,98). Les identifiants ressemblent à `c` + 24 caractères (cuid).
Toutes les adresses répondent **401 sans jeton** : un site extérieur ne peut rien lire directement.

Légende : ✅ gardé par la liste blanche · ❌ jamais gardé · — ignoré.

## `GET /api/parties/:id` — page d'un parti
```
{ id✅, name✅, abbr✅, avatarUrl—, description✅, membershipMode✅, stateName✅, hqRegionName✅,
  skipPresidential—, leaderId✅, candidate {id,name,avatarUrl}—, createdAt—, abbrNextChangeAt—, seats✅,
  myRole—, myApplicationPending—,
  members: [{ id✅, name✅, avatarUrl—, frameKey—, level✅, role✅, joinedAt✅, lastSeenAt✅, citizen✅ }],
  applications: [] — }
```
`role` observé : `LEADER`, `OFFICER`, `MEMBER` (d'autres valeurs possibles : afficher tel quel).

## `GET /api/players/:id/profile` — profil d'un joueur
```
{ id✅, name✅, avatarUrl—, frameKey—, about❌, level✅, isSystem (rejeter si true), strength✅, education✅,
  economySkill✅, createdAt—, premiumUntil—, lastSeenAt✅, inactiveAt—,
  citizenState {id,name✅,color}, region {id,slug✅,name✅}, citizenRegion {id,slug✅,name✅},
  newspaper {id,name}—, premiumActive—, packageTier—, rank✅, titles—, realCountryIso❌,
  party {id✅,abbr,name,role✅}, ministerRoles [string]✅, ministries—, partyHistory—,
  presidentOf—, monarchOf—, sgOf—, governorOf—, companyCount✅, articleCount—, pressAwards—,
  record { war {damage✅,hits✅,wars✅,weapons}, work {shifts✅,units✅},
           employer {id,name✅,produces✅,ownerName}, recentArticles… (suite non relevée) } }
```
Le slug de région commence par le code pays : `id-jawa-barat` → `id`. La liste détaillée des entreprises d'un
autre joueur : `record.topCompanies` (3 au plus, voir plus bas).

## `GET /api/companies` — ses propres entreprises
```
[{ id✅, type, produces✅, tier✅, level✅, wageOffer (souvent null), exp, expForNext, maxEmployees✅,
   employments [..] (longueur ✅), inputs {clé:"quantité"}, producedStock, region {slug✅,name✅,resourceType} }]
```
Pas de champ propriétaire : le propriétaire = le joueur de `/api/me`.

## `GET /api/me` — soi-même
Contient des données privées (or, code de parrainage, énergie…). Le favori n'en garde **que `id` et `name`**.

## `GET /api/market` — marché national
```
[{ id, stateId, ownerId✅, side✅ ("SELL"…), itemType✅, tier✅, pricePerUnit✅ (centièmes), quantity, remaining✅,
   createdAt, expiredAt, cancelledAt (exclure si non nul), editedAt, slotKey, owner {name✅} }]
```
Révèle ce que chaque membre produit (indice, pas une preuve).

## `GET /api/politics/overview` — vie politique du pays (pas encore utilisé)
```
{ government, regimeSince, stateName, spectator, congressSeats, electoralThresholdPct,
  president {id,name,avatarUrl,partyAbbr}, monarch, presidentRole, myPartyId, myParty, myRole,
  parties [{ id, name, abbr, avatarUrl, description, membershipMode, memberCount, createdAt, seats, leaderId,
             leaderName, onBallot, skipPresidential, suspended }],
  parliament [{ partyId, abbr, name, avatarUrl, seats, vacant, occupants [{id,name,avatarUrl,role}] }],
  vacantSeats, current, alsoOpen [], next {id,type,opensAt},
  past [{ id, type, closesAt, results [{label,votes,partyAbbr}] }],
  voter {eligible,eligibleAt,minLevel,levelOk}, citizenCount, eligibleVoters, rulingParty }
```

## Listes mondiales (page Stats) — relevé du 4 décembre, 23 h 29
Périmètre actuel : seul `/api/world/players` sert, filtré aux membres du parti. Le reste est documenté pour plus tard.
Toutes exigent un joueur connecté (401 sans jeton, testé le 4 décembre) : elles arrivent par le favori ou l'extension.

### `GET /api/world/players?scope=…&sort=…` — classement des joueurs, par pages de 200
```
{ total✅, players: [{ id✅, name✅, avatarUrl—, level✅, strength✅, education✅, economySkill✅, xp✅,
                       citizenSince✅, inactiveAt✅, citizenState {name✅} }] }
```
Pas de parti ni de région actuelle. Jointure avec les membres du parti par `id` → compétences de TOUS les membres
présents dans les pages vues, sans qu'ils importent leur fiche. Valeurs de `scope` et `sort` : à relever (masquées).

### `GET /api/world/parties` — tous les partis du monde (381)
```
[{ id✅, name✅, abbr✅, avatarUrl—, createdAt✅, stateId✅, stateName✅, hqRegionName✅, leaderId✅, leaderName✅,
   memberCount✅, seatCount✅ }]
```

### `GET /api/world/countries` — pays (57)
```
[{ id✅, name✅, color✅, currencyCode✅, flagUrl—, isoCode (null), citizenCount✅, regionCount✅,
   security {id,name✅,abbr✅,flagUrl}, cooperation {id,name✅,abbr✅,flagUrl} }]   -- blocs d'alliance
```

### `GET /api/world/regions` — régions (1000)
```
[{ id✅, slug✅, name✅, resourceType✅, resourceBonusPct✅, healthIndex✅, educationIndex✅, militaryIndex✅,
   industryIndex✅, electricityIndex✅, cityScore, cityRank, stateName✅, population✅, buildings✅ }]
```
Sert à choisir où construire une usine (ressource et bonus de la région, indices).

### `GET /api/world/stats` — compteurs
`{ worldPlayers, countryPlayers, regionPlayers, countries, regions, independentRegions, parties, companies, organizations }`

### `GET /api/players/:id/companies` — TOUTES les usines d'un joueur (relevé du 4 décembre, 23 h 34)
Chargée sur la page profil (`/profile/:id`) quand on affiche ses entreprises.
```
[{ id✅, name✅, type✅, produces✅, tier✅, level✅, regionName✅ }]
```
Pas de slug de région (nom seulement), pas d'effectifs. Suffit pour la carte de production du parti.

### Profil : entreprises d'un autre joueur (aperçu)
`record.topCompanies: [≤3× { id✅, name✅, produces✅, tier✅, level✅, type✅ }]` → jusqu'à 3 usines par joueur,
visibles sur son profil sans qu'il partage sa fiche. `companyCount` donne le total.

## Non encore relevé
- Page région (`/api/regions/:slug` ?) : joueurs présents ? → conditionne l'affichage des non-membres présents.
- Marché mondial, guerres (`/api/wars/:id`, `/api/wars/:id/hits`) : formes non relevées.
Pour relever : script de reconnaissance passive v2 (écoute `fetch`/XHR, imprime les formes, masque les identifiants).
