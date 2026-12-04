// Site BRO — interface. Pages : Vue d'ensemble, Membres, Présence, Production & apports, Importer.
import { activity, companiesOf, contributions, countryOf, coverage, overview, presence, producerMap, productIcon, productLabel, skillsOf, type Activity } from './analysis';
import { decodeBundle, validateBundle } from './codec';
import { demoStore } from './demo';
import { PARTI_SUIVI, idDepuisAdresse, nomParti } from './config';
import { load, merge, onlyTrackedParty, save } from './store';
import type { Bundle, Store } from './types';

declare const __BOOKMARKLET__: string;
declare const __CONSOLE_SCRIPT__: string;

let S: Store = load();
// Parti suivi : le lien collé sur la page Importer (gardé dans ce navigateur), sinon celui de src/config.ts.
const PARTI_KEY = 'broSite.parti';
let partiAdresse = (() => { try { return localStorage.getItem(PARTI_KEY) ?? PARTI_SUIVI.adresse; } catch { return PARTI_SUIVI.adresse; } })();
const partiId = () => idDepuisAdresse(partiAdresse);
let partiMsg = '';
const now = () => Date.now();
const app = document.getElementById('app')!;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const df = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const when = (iso: string | null | undefined) => (iso && !Number.isNaN(Date.parse(iso)) ? df.format(Date.parse(iso)) : '—');
const ago = (iso: string | null) => {
  if (!iso) return '—';
  const m = Math.max(0, (now() - Date.parse(iso)) / 60000);
  return m < 60 ? `${Math.round(m)} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} j`;
};
const ACT: Record<Activity, [string, string]> = { jour: ['Actif 24 h', 'good'], semaine: ['Cette semaine', 'mid'], inactif: ['Inactif', 'bad'], inconnu: ['?', 'mut'] };
const ROLE: Record<string, string> = { LEADER: 'Chef', OFFICER: 'Officier', MEMBER: 'Membre' };
const role = (r: string) => ROLE[r] ?? r.charAt(0) + r.slice(1).toLowerCase();

const PAGES = [['', 'Vue d’ensemble'], ['membres', 'Membres'], ['presence', 'Présence'], ['production', 'Production & apports'], ['importer', 'Importer']] as const;
type Page = (typeof PAGES)[number][0];
const page = (): Page => { const h = location.hash.replace(/^#\/?/, '').replace(/^recevoir$/, '') as Page; return PAGES.some(([p]) => p === h) ? h : ''; };

let memberQuery = '', memberSort: { k: string; dir: 1 | -1 } = { k: 'lastSeen', dir: -1 }, memberAct: Activity | 'tous' = 'tous';
let importMsg = '', pendingOwner: Bundle | null = null, resetArmed = false;

function render() {
  const p = page();
  const party = S.party;
  app.innerHTML = `
  <header><div class="brand"><span class="mark">⁂</span><div><b>BRO</b><small>Bretagne Réunie et Ouverte</small></div></div>
    <nav>${PAGES.map(([id, l]) => `<a href="#${id}" class="${p === id ? 'on' : ''}">${l}</a>`).join('')}</nav></header>
  ${PARTI_SUIVI.test && !S.demo ? `<div class="banner">Site en test sur un vrai parti${S.party ? ` : <b>${esc(S.party.name)}</b>` : ''}, en attendant que BRO existe dans le jeu.</div>` : ''}
  ${importMsg && p !== 'importer' ? `<div class="banner">${importMsg}</div>` : ''}
  ${S.demo ? '<div class="banner">Données de <b>démonstration fictives</b>. Va dans <a href="#importer">Importer</a> pour charger ton vrai parti.</div>' : ''}
  <main>${!party && p !== 'importer' ? empty() : p === '' ? viewOverview() : p === 'membres' ? viewMembers() : p === 'presence' ? viewPresence() : p === 'production' ? viewProduction() : viewImport()}</main>
  <footer>Prototype · données du jeu importées par les membres, filtrées par liste blanche · rien n'est lu automatiquement dans le jeu.</footer>`;
  bind();
}

const empty = () => `<section class="card hero"><h1>Aucun parti chargé</h1><p>${partiId() ? 'Clique le favori « Import BRO » sur parlamentum.org pour relever le parti' : 'Colle le lien du parti sur la page Importer, puis clique le favori sur parlamentum.org'}, ou essaie le site avec des données fictives.</p>
  <div class="row"><a class="btn" href="#importer">Importer</a><button class="btn ghost" data-act="demo">Charger la démo</button></div></section>`;

function viewOverview(): string {
  const party = S.party!, o = overview(S, now());
  const leader = party.members.find((m) => m.id === party.leaderId);
  const c = contributions(S);
  const kpi = (k: string, v: string, s = '') => `<div class="kpi"><span>${k}</span><b>${v}</b><small>${s}</small></div>`;
  return `<section class="card hero"><h1>${esc(party.name)} <span class="abbr">${esc(party.abbr)}</span></h1>
    <p>${esc(party.description)}</p>
    <p class="meta">${esc(party.stateName ?? '')}${party.hqRegionName ? ` · siège : ${esc(party.hqRegionName)}` : ''}${leader ? ` · chef : <b>${esc(leader.name)}</b>` : ''} · ${party.seats} siège(s)</p></section>
  <section class="kpis">
    ${kpi('Membres', String(o.members), `niveau moyen ${nf.format(o.avgLevel)}`)}
    ${kpi('Actifs 24 h', String(o.activeDay), `${o.activeWeek} cette semaine`)}
    ${kpi('Inactifs', String(o.inactive), 'plus de 7 jours')}
    ${kpi('Citoyens', String(o.citizens), `${o.foreigners} étranger(s)`)}
    ${kpi('Profils connus', `${o.profiles}/${o.members}`, `${o.shared} fiche(s) partagée(s)`)}
    ${kpi('Entreprises', String(o.companies), `${o.producers} produit(s) couverts`)}
  </section>
  <section class="grid2">
    <div class="card"><h2>À faire pour le parti</h2>${c.gaps.length ? `<ul class="list">${c.gaps.slice(0, 4).map((g) => `<li>${productIcon(g.input)} <b>${productLabel(g.input)}</b> manque : personne ne le produit, alors que ${esc(g.neededBy.join(', '))} en a besoin.</li>`).join('')}</ul>` : '<p class="muted">Aucun trou détecté dans la chaîne connue.</p>'}
      ${c.trades.length ? `<p>${c.trades.length} échange(s) possible(s) entre membres. <a href="#production">Voir</a></p>` : ''}
      ${o.profiles < o.members ? `<p class="muted">${o.members - o.profiles} profil(s) de membre manquent : plus il y en a, plus l'analyse est juste. <a href="#importer">Lesquels</a></p>` : ''}</div>
    <div class="card"><h2>Rôles</h2><ul class="list">${o.roles.map(([r, n]) => `<li>${esc(role(r))} <b>${n}</b></li>`).join('')}</ul>
      ${S.listings ? `<p class="muted">Marché importé le ${when(S.listings.at)}.</p>` : ''}</div>
  </section>`;
}

function viewMembers(): string {
  const q = memberQuery.trim().toLowerCase();
  type Row = { id: string; name: string; role: string; level: number; act: Activity; lastSeen: number; citizen: boolean; region: string; eco: number; str: number; edu: number; xp: number; fromRank: boolean; gameInactive: boolean; companies: number; coSrc: string | null; shared: boolean; products: string };
  const prod = producerMap(S);
  const byMember = new Map<string, Set<string>>();
  for (const [k, l] of prod) for (const p of l) (byMember.get(p.memberId) ?? byMember.set(p.memberId, new Set()).get(p.memberId)!).add(k);
  let rows: Row[] = S.party!.members.map((m) => {
    const p = S.profiles[m.id], k = skillsOf(S, m.id), co = companiesOf(S, m.id);
    return {
      id: m.id, name: m.name, role: m.role, level: m.level, act: activity(m.lastSeenAt, now()), lastSeen: m.lastSeenAt ? Date.parse(m.lastSeenAt) : 0, citizen: m.citizen,
      region: p?.region?.name ?? '', eco: k?.economy ?? -1, str: k?.strength ?? -1, edu: k?.education ?? -1, xp: k?.xp ?? -1,
      fromRank: k?.source === 'classement', gameInactive: !!S.stats[m.id]?.inactiveAt,
      companies: co.count ?? -1, coSrc: co.source, shared: !!S.shared[m.id],
      products: [...(byMember.get(m.id) ?? [])].map((k) => `<span title="${productLabel(k)}">${productIcon(k)}</span>`).join(' '),
    };
  });
  if (q) rows = rows.filter((r) => `${r.name} ${r.region} ${role(r.role)}`.toLowerCase().includes(q));
  if (memberAct !== 'tous') rows = rows.filter((r) => r.act === memberAct);
  const k = memberSort.k as keyof Row;
  rows.sort((a, b) => ((a[k] ?? "") > (b[k] ?? "") ? 1 : (a[k] ?? "") < (b[k] ?? "") ? -1 : 0) * memberSort.dir);
  const th = (key: string, l: string) => `<th data-sort="${key}" class="${memberSort.k === key ? 'sorted' : ''}">${l}${memberSort.k === key ? (memberSort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const val = (n: number) => (n < 0 ? '<span class="muted">—</span>' : String(n));
  return `<section class="card"><div class="row between"><h2>Membres (${rows.length})</h2>
    <div class="row"><input id="mq" placeholder="Nom, région, rôle…" value="${esc(memberQuery)}">
    <select id="ma">${(['tous', 'jour', 'semaine', 'inactif'] as const).map((a) => `<option value="${a}" ${memberAct === a ? 'selected' : ''}>${a === 'tous' ? 'Toute activité' : ACT[a][0]}</option>`).join('')}</select></div></div>
    <div class="scroll"><table><thead><tr>${th('name', 'Membre')}${th('role', 'Rôle')}${th('level', 'Niv.')}${th('lastSeen', 'Vu il y a')}${th('region', 'Région actuelle')}${th('eco', 'Éco')}${th('str', 'Force')}${th('edu', 'Édu')}${th('xp', 'XP')}${th('companies', 'Usines')}<th>Produit</th>${th('shared', 'Fiche')}</tr></thead>
    <tbody>${rows.map((r) => `<tr><td><b>${esc(r.name)}</b>${r.citizen ? '' : ' <span class="tag">étranger</span>'}${r.gameInactive ? ' <span class="tag warn">inactif (jeu)</span>' : ''}</td><td>${esc(role(r.role))}</td><td>${r.level}</td>
      <td><span class="dot ${ACT[r.act][1]}"></span>${r.lastSeen ? ago(new Date(r.lastSeen).toISOString()) : '—'}</td><td>${esc(r.region) || '<span class="muted">—</span>'}</td>
      <td${r.fromRank ? ' class="rank" title="D’après le classement Stats"' : ''}>${val(r.eco)}</td><td${r.fromRank ? ' class="rank"' : ''}>${val(r.str)}</td><td${r.fromRank ? ' class="rank"' : ''}>${val(r.edu)}</td><td>${r.xp < 0 ? '<span class="muted">—</span>' : nf.format(r.xp)}</td>
      <td>${val(r.companies)}${r.coSrc === 'aperçu' && r.companies > 0 ? ' <small class="muted" title="Seules les 3 plus grosses sont visibles sur le profil">aperçu</small>' : ''}</td><td>${r.products || '<span class="muted">—</span>'}</td><td>${r.shared ? '✔' : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted">« — » : pas encore connu. Région, compétences et usines viennent du profil de chaque membre ; compétences en <span class="rank">italique</span> : d’après le classement Stats ; usines « aperçu » : seules les 3 plus grosses (ouvrir ses entreprises sur son profil pour toutes les voir).</p></section>`;
}

function viewPresence(): string {
  const groups = presence(S);
  const known = groups.reduce((a, g) => a + g.rows.length, 0), total = S.party!.members.length;
  const st = { 'chez lui': ['chez lui', 'good'], visite: ['en visite', 'mid'], 'étranger': ['à l’étranger', 'bad'] } as const;
  return `<section class="card"><h2>Où sont les membres</h2>
    <p class="muted">${known} membre(s) sur ${total} localisés, d'après leur profil importé. « En visite » : hors de sa région de citoyenneté ; « à l’étranger » : hors de son pays.</p>
    <div class="regions">${groups.map((g) => {
      const n = (s: keyof typeof st) => g.rows.filter((r) => r.status === s).length;
      return `<div class="region"><h3>${esc(g.region)} <span class="muted">${esc((countryOf(g.slug) ?? '').toUpperCase())}</span><b>${g.rows.length}</b></h3>
        <p class="mini">${n('chez lui')} chez eux · ${n('visite')} en visite · ${n('étranger')} de l’étranger</p>
        <ul>${g.rows.map((r) => `<li><span class="dot ${st[r.status][1]}"></span>${esc(r.member.name)} <small>${st[r.status][0]}${r.status !== 'chez lui' && r.profile.citizenRegion ? ` · vient de ${esc(r.profile.citizenRegion.name)}` : ''}</small></li>`).join('')}</ul></div>`;
    }).join('') || '<p class="muted">Aucun profil importé pour l’instant.</p>'}</div>
    <p class="muted">Les joueurs non membres présents dans une région ne sont pas encore affichés : il faut d’abord voir ce que la page région du jeu contient.</p></section>`;
}

function viewProduction(): string {
  const prod = [...producerMap(S).entries()].sort((a, b) => b[1].length - a[1].length);
  const c = contributions(S);
  return `<section class="card"><h2>Ce que le parti produit</h2>
    <p class="muted">« usine » : vue dans une fiche partagée ou sur la page entreprises du joueur (sûr). « profil » : aperçu des 3 plus grosses usines (sûr, mais incomplet). « marché » : le membre vend ce produit (indice).</p>
    <div class="prods">${prod.map(([k, l]) => `<div class="prod"><h3>${productIcon(k)} ${productLabel(k)} <b>${l.length}</b></h3><ul>${l.map((p) => `<li>${esc(p.name)} <span class="tag ${p.source === 'marché' ? '' : 'sure'}">${p.source}</span> <small>${esc(p.tier)} · ${esc(p.detail)}</small></li>`).join('')}</ul></div>`).join('') || '<p class="muted">Rien de connu : importe des fiches ou le marché.</p>'}</div></section>
  <section class="grid2">
    <div class="card"><h2>Trous dans la chaîne</h2>${c.gaps.length ? `<ul class="list">${c.gaps.map((g) => `<li>${productIcon(g.input)} <b>${productLabel(g.input)}</b> : nécessaire pour ${esc(g.neededBy.join(', '))}, personne ne le produit.</li>`).join('')}</ul>` : '<p class="muted">Aucun.</p>'}
      ${c.candidates.length ? `<h3>Qui pourrait s’en charger</h3><p class="muted">Membres sans production connue, les meilleurs en Économie d’abord.</p><ul class="list">${c.candidates.map((x) => `<li><b>${esc(x.member.name)}</b> · Éco ${x.economy}${x.profile?.region ? ` · ${esc(x.profile.region.name)}` : ''}${x.suggestion ? ` → <span class="tag">${productIcon(x.suggestion)} ${productLabel(x.suggestion)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div>
    <div class="card"><h2>Échanges entre membres</h2>${c.trades.length ? `<ul class="list">${c.trades.slice(0, 30).map((t) => `<li><b>${esc(t.seller.name)}</b> produit ${productIcon(t.input)} ${productLabel(t.input)}, dont <b>${esc(t.buyer.name)}</b> a besoin pour ${productIcon(t.product)} ${productLabel(t.product)}.</li>`).join('')}</ul>` : '<p class="muted">Aucun échange repéré pour l’instant.</p>'}</div>
  </section>`;
}

/** « la page du parti X » (lien vers le jeu) ; sans nom réel connu (démo, rien importé) : « la page du parti ». */
const partyLink = () => {
  const nom = S.demo ? null : S.party?.name ?? (PARTI_SUIVI.nom || null);
  const lien = (t: string) => (partiId() ? `<a href="${esc(partiAdresse)}" target="_blank" rel="noopener noreferrer">${t}</a>` : t);
  return nom ? `la page du parti ${lien(`<b>${esc(nom)}</b>`)}` : `la ${lien('page du parti')}`;
};

function viewImport(): string {
  const owners = S.party?.members ?? [];
  return `${viaUrlCard()}<section class="card"><h2>Parti à suivre</h2>
    <p class="muted">Colle le lien de la page du parti dans le jeu (une seule fois). Le favori relèvera ce parti-là.</p>
    <div class="row"><input id="parti" class="wide" placeholder="https://parlamentum.org/parties/…" value="${esc(partiAdresse)}"><button class="btn" data-act="parti">Enregistrer</button></div>
    ${partiMsg ? `<p class="msg">${partiMsg}</p>` : ''}</section>
  <section class="card"><h2>Importer depuis le jeu</h2>
    <ol class="steps"><li><b>Installe le favori</b> : glisse ce bouton dans ta barre de favoris → <a class="btn bm" href="${esc(__BOOKMARKLET__)}" title="Glisse-moi dans tes favoris">⁂ Import BRO</a> <span id="bmhint" class="muted" hidden>Ne clique pas ici : glisse-le dans ta barre de favoris, puis clique-le sur parlamentum.org.</span></li>
      <li>Sur <b>parlamentum.org</b>, connecté, clique le favori. C’est tout : il lit tranquillement ${partyLink()} puis le profil et les usines de chaque membre (une page toutes les 1,5 s, environ 1 min 30 pour 30 membres), et ce site s’ouvre pour tout recevoir. Tu peux continuer à jouer pendant ce temps.</li></ol>
    <details><summary>Le favori ne marche pas ? Version console</summary><p class="muted">F12 → Console, colle ce texte, Entrée, puis suis les mêmes étapes.</p><textarea readonly class="code">${esc(__CONSOLE_SCRIPT__)}</textarea></details>
    <p class="muted">En secours, si l’envoi direct échoue (fenêtre bloquée…), le favori affiche un code à coller ici :</p><textarea id="code" placeholder="BRO1:…"></textarea>
    <div class="row"><button class="btn" data-act="import">Importer</button>${importMsg ? `<span class="msg">${importMsg}</span>` : ''}</div>
    ${pendingOwner ? `<div class="ask"><p>Ces entreprises sont arrivées sans propriétaire. À qui sont-elles ?</p><select id="owner">${owners.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select> <button class="btn" data-act="owner">Valider</button></div>` : ''}
    <p class="muted">Lecture seule : le favori ne fait aucune action dans le jeu. Il ne garde que des champs sur liste blanche (ni jeton de connexion, ni argent, ni pays réel) et seulement les membres du parti.</p></section>
  ${coverageCard()}
  <section class="card"><h2>Données</h2><div class="row"><button class="btn ghost" data-act="demo">Charger la démo</button><button class="btn ghost" data-act="reset">${resetArmed ? 'Confirmer : tout effacer' : 'Tout effacer'}</button></div>
    <p class="muted">Prototype : les données restent dans ce navigateur. À la mise en ligne, elles seront partagées entre les membres connectés avec Discord.</p></section>`;
}

function coverageCard(): string {
  if (!S.party) return '';
  const c = coverage(S);
  return `<section class="card"><h2>Profils connus : ${c.known}/${c.total}</h2>
    <p class="muted">${c.withCompanies} membre(s) avec toutes leurs usines connues. Pour compléter, reclique le favori sur parlamentum.org.</p>
    ${c.missing.length ? `<p>${c.missing.map((m) => `<span class="tag">${esc(m.name)}</span>`).join(' ')}</p>` : '<p class="okm">✔ Tous les profils sont importés.</p>'}</section>`;
}

function bind() {
  app.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act!)));
  const mq = app.querySelector<HTMLInputElement>('#mq');
  if (mq) mq.oninput = () => { memberQuery = mq.value; render(); const n = app.querySelector<HTMLInputElement>('#mq')!; n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  const ma = app.querySelector<HTMLSelectElement>('#ma');
  if (ma) ma.onchange = () => { memberAct = ma.value as Activity | 'tous'; render(); };
  app.querySelectorAll<HTMLElement>('[data-sort]').forEach((th) => (th.onclick = () => {
    const k = th.dataset.sort!; memberSort = memberSort.k === k ? { k, dir: (memberSort.dir * -1) as 1 | -1 } : { k, dir: k === 'name' || k === 'region' ? 1 : -1 }; render();
  }));
  app.querySelector<HTMLAnchorElement>('.bm')?.addEventListener('click', (e) => { e.preventDefault(); const h = app.querySelector<HTMLElement>('#bmhint'); if (h) h.hidden = false; });
}

/** Fusionne un envoi déjà validé (code collé ou envoi direct). Renvoie le motif du refus, ou null. */
function applyBundle(b: Bundle, prefix: string): string | null {
  const ecarte = onlyTrackedParty(b, partiId(), nomParti(S.party?.name));
  if (ecarte && !b.profiles.length && !b.listings.length && !b.companies && !b.playerCompanies?.length && !b.stats?.length) {
    importMsg = `<span class="err">${esc(ecarte)}</span>`; return ecarte;
  }
  const rep = merge(S, b); save(S);
  pendingOwner = rep.needsOwner ? b : null;
  importMsg = `<span class="okm">✔ ${esc(prefix + ([ecarte, ...rep.lines].filter(Boolean).join(' ') || 'rien de nouveau.'))}</span>`;
  return null;
}

function act(a: string) {
  if (a === 'viaurl' && viaUrl) { applyBundle(viaUrl, 'Reçu du jeu : '); viaUrl = null; render(); return; }
  if (a === 'viaurl-no') { viaUrl = null; render(); return; }
  if (a === 'parti') {
    const v = app.querySelector<HTMLInputElement>('#parti')!.value.trim(), id = idDepuisAdresse(v);
    if (!id || !/^https:\/\/(www\.)?parlamentum\.org\//.test(v)) { partiMsg = '<span class="err">Ce n’est pas un lien de parti du jeu (https://parlamentum.org/parties/…).</span>'; render(); return; }
    const change = id !== partiId();
    partiAdresse = v; try { localStorage.setItem(PARTI_KEY, v); } catch { /* ignorer */ }
    // Nouveau parti : on efface les données de l'ancien (sinon ses membres resteraient mélangés).
    if (change && S.party && S.party.id !== id) { try { localStorage.removeItem('broSite.v1'); } catch { /* ignorer */ } S = load(); importMsg = ''; }
    partiMsg = `<span class="okm">✔ Enregistré.${change ? ' Clique maintenant le favori sur parlamentum.org.' : ''}</span>`;
    render(); return;
  }
  if (a === 'demo') { S = demoStore(now()); save(S); resetArmed = false; if (location.hash) location.hash = ''; render(); }
  else if (a === 'reset') {
    if (!resetArmed) { resetArmed = true; render(); return; }
    try { localStorage.removeItem('broSite.v1'); } catch { /* ignorer */ }
    S = load(); importMsg = ''; resetArmed = false; render();
  }
  else if (a === 'import') {
    const r = decodeBundle(app.querySelector<HTMLTextAreaElement>('#code')!.value);
    if (!r.ok) { importMsg = `<span class="err">${esc(r.error)}</span>`; render(); return; }
    applyBundle(r.bundle, '');
    render();
  } else if (a === 'owner' && pendingOwner) {
    const id = app.querySelector<HTMLSelectElement>('#owner')!.value;
    const rep = merge(S, pendingOwner, id); save(S); pendingOwner = null;
    importMsg = `<span class="okm">✔ ${esc(rep.lines.join(' '))}</span>`; render();
  }
}

// Réception directe depuis le favori : fenêtre ouverte par parlamentum.org, origine et source vérifiées.
const GAME_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*parlamentum\.org$/;
if (location.hash === '#recevoir' && !window.opener) {
  importMsg = '<span class="msg">⏳ En attente du jeu… Si rien n’arrive, le favori enverra les données par l’adresse de cet onglet.</span>';
}
if (location.hash === '#recevoir' && window.opener) {
  const opener = window.opener as Window;
  addEventListener('message', (e: MessageEvent) => {
    if (!GAME_ORIGIN.test(e.origin) || e.source !== opener) return;
    const d = e.data as { type?: string; bundle?: unknown; done?: unknown; total?: unknown; label?: unknown; error?: unknown };
    if (d?.type === 'bro:progress') {
      // Avancement du relevé (aucune donnée du jeu, juste un compteur et un nom déjà visible dans la page du parti).
      const done = Number(d.done) || 0, total = Number(d.total) || 0, label = String(d.label ?? '').slice(0, 120);
      importMsg = d.error ? `<span class="err">${esc(label)}</span>`
        : total && done < total ? `<span class="msg">⏳ Relevé en cours dans le jeu : ${done + 1}/${total} membres — ${esc(label)}</span>`
        : `<span class="msg">⏳ ${esc(label === 'Terminé' ? 'Relevé terminé, réception…' : label)}</span>`;
      render(); return;
    }
    if (d?.type !== 'bro:bundle') return;
    const r = validateBundle(d.bundle);
    const refus = r.ok ? applyBundle(r.bundle, 'Reçu du jeu : ') : r.error;
    if (!r.ok) importMsg = `<span class="err">${esc(r.error)}</span>`;
    const ok = !refus;
    opener.postMessage({ type: 'bro:done', ok, text: refus ?? '' }, e.origin);
    if (location.hash === (pendingOwner || !ok ? '#importer' : '')) render();
    else location.hash = pendingOwner || !ok ? '#importer' : '';
  });
  // Signale que la page écoute, avec le parti à relever (un identifiant public, pas de donnée privée) ; au jeu seulement.
  // Signal « prêt » + identifiant du parti à relever (identifiant public du jeu, rien de privé), quelle que soit l'adresse du jeu.
  opener.postMessage({ type: 'bro:ready', partyId: partiId() }, '*');
}

// Secours par l'adresse : #import=BRO1:… (le favori n'a pas pu parler à cet onglet). Rien n'est importé sans clic.
let viaUrl: Bundle | null = null;
if (location.hash.startsWith('#import=')) {
  let code = '';
  try { code = decodeURIComponent(location.hash.slice('#import='.length)); } catch { /* adresse abîmée */ }
  const r = decodeBundle(code);
  history.replaceState(null, '', location.pathname + '#importer'); // l'adresse ne garde pas les données
  if (r.ok) viaUrl = r.bundle; else importMsg = `<span class="err">${esc(r.error)}</span>`;
}
const viaUrlCard = () => !viaUrl ? '' : `<section class="card ask"><h2>Données reçues du jeu</h2>
  <p>${viaUrl.party ? `Parti <b>${esc(viaUrl.party.name)}</b> (${viaUrl.party.members.length} membres), ` : ''}${viaUrl.profiles.length} profil(s), usines de ${viaUrl.playerCompanies?.length ?? 0} joueur(s).</p>
  <div class="row"><button class="btn" data-act="viaurl">Importer</button><button class="btn ghost" data-act="viaurl-no">Ignorer</button></div></section>`;

addEventListener('hashchange', render);
render();
