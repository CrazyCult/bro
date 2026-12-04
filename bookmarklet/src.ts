// Favori « Import BRO » — à cliquer sur parlamentum.org.
// N'envoie AUCUNE requête au jeu : il écoute les réponses que le jeu charge pendant que tu navigues.
// Ne lit jamais le jeton ni les cookies. Filtre tout par liste blanche AVANT de produire le code.
// Rien ne part tant que tu n'as pas cliqué « Envoyer au site BRO » (envoi au seul site BRO, origine vérifiée).
import { PARTI_ID, nomParti } from '../src/config';
import { encodeBundle } from '../src/codec';
import { parseCompanies, parseListings, parseParty, parsePlayerCompanies, parseProfile, parseWorldPlayers } from '../src/parse';
import type { Bundle, Company, Listing, Party, Profile, PubCompany, WorldPlayer } from '../src/types';

declare const __SITE_URL__: string;
const SITE = new URL(__SITE_URL__);

type W = Window & { __broImport?: { show: () => void } };
const w = window as W;

if (!/parlamentum\./.test(location.hostname)) {
  alert('Import BRO : clique ce favori sur parlamentum.org.');
} else if (w.__broImport) {
  w.__broImport.show();
} else {
  const cap: { party: Party | null; profiles: Map<string, Profile>; listings: Listing[] | null; companies: Company[] | null; me: { id: string; name: string } | null;
    playerCompanies: Map<string, PubCompany[]>; world: Map<string, WorldPlayer> } =
    { party: null, profiles: new Map(), listings: null, companies: null, me: null, playerCompanies: new Map(), world: new Map() };
  // Classement mondial et usines des joueurs : on ne garde que les membres du parti capté (périmètre, voir SPEC §3 bis).
  const isMember = (id: string) => !!cap.party?.members.some((m) => m.id === id);

  const take = (path: string, j: unknown) => {
    if (/^\/api\/parties\/[^/]+$/.test(path)) { const p = parseParty(j); if (p && (!PARTI_ID || p.id === PARTI_ID)) cap.party = p; }
    else if (/^\/api\/players\/[^/]+\/profile$/.test(path)) { const p = parseProfile(j); if (p) cap.profiles.set(p.id, p); }
    else if (/^\/api\/players\/[^/]+\/companies$/.test(path)) cap.playerCompanies.set(path.split('/')[3]!, parsePlayerCompanies(j));
    else if (path === '/api/world/players') for (const p of parseWorldPlayers(j)) cap.world.set(p.id, p);
    else if (path === '/api/market') cap.listings = parseListings(j);
    else if (path === '/api/companies') cap.companies = parseCompanies(j);
    else if (path === '/api/me') {
      const m = j as { id?: unknown; name?: unknown };
      if (typeof m?.id === 'string' && typeof m?.name === 'string') cap.me = { id: m.id, name: m.name }; // uniquement id et nom
    }
    paint();
  };
  const note = (method: string, url: string, get: () => unknown) => {
    try {
      const u = new URL(url, location.origin);
      if (method.toUpperCase() !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/api/')) return;
      if (!/^\/api\/(parties\/[^/]+|players\/[^/]+\/(profile|companies)|world\/players|market|companies|me)$/.test(u.pathname)) return;
      Promise.resolve(get()).then((j) => take(u.pathname, j)).catch(() => {});
    } catch { /* ignorer */ }
  };
  const of = window.fetch;
  window.fetch = async function (input: RequestInfo | URL, init?: RequestInit) {
    const res = await of.call(this, input, init);
    try {
      const method = String(init?.method ?? (input instanceof Request ? input.method : 'GET'));
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if ((res.headers.get('content-type') ?? '').includes('json')) note(method, url, () => res.clone().json());
    } catch { /* ignorer */ }
    return res;
  };
  const xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, m: string, url: string | URL, ...rest: unknown[]) {
    this.addEventListener('load', () => {
      try {
        if ((this.getResponseHeader('content-type') ?? '').includes('json'))
          note(m, String(url), () => (this.responseType === 'json' ? this.response : JSON.parse(this.responseText)));
      } catch { /* ignorer */ }
    });
    return (xo as (...a: unknown[]) => void).call(this, m, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });
  const ok = (b: boolean) => (b ? '<b style="color:#5ee08a">✔</b>' : '<span style="color:#93a0b8">—</span>');

  function bundle(): Bundle {
    return {
      v: 1, at: new Date().toISOString(), by: cap.me, party: cap.party,
      profiles: [...cap.profiles.values()], listings: cap.listings ?? [],
      companies: cap.companies?.length ? { ownerId: cap.me?.id ?? null, list: cap.companies } : null,
      playerCompanies: [...cap.playerCompanies].filter(([id]) => !cap.party || isMember(id)).map(([playerId, list]) => ({ playerId, list })),
      stats: [...cap.world.values()].filter((p) => isMember(p.id)),
    };
  }
  let msg = '<small>N’envoie que des champs sur liste blanche : ni jeton, ni argent, ni pays réel.</small>';
  function paint() {
    root.innerHTML = `<style>
      .b{font:13px/1.45 system-ui,sans-serif;color:#eef1f7;background:rgba(9,15,30,.94);border:1px solid #d4a72c;border-radius:14px;padding:12px 14px;width:300px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
      h1{font-size:14px;margin:0 0 6px;color:#f2d27a} p{margin:6px 0;color:#c8cfdc} li{list-style:none;margin:2px 0} ul{padding:0;margin:6px 0}
      button{font:600 13px system-ui;border-radius:9px;border:1px solid #d4a72c;background:#d4a72c;color:#141414;padding:7px 10px;cursor:pointer}
      button.s{background:none;color:#f2d27a} .r{display:flex;gap:8px;margin-top:8px} small{color:#93a0b8} textarea{width:100%;height:60px}</style>
      <div class="b"><h1>⁂ Import BRO</h1>
      <p>Navigue dans le jeu avec ses menus, <b>sans recharger</b> : ouvre la page ${PARTI_ID ? 'de ' + esc(nomParti(cap.party?.name)) : 'du parti'}, puis le profil de chaque membre (et ses entreprises), le classement Stats, le marché.</p>
      <ul><li>${ok(!!cap.party)} Parti${cap.party ? ` : ${esc(cap.party.name)} (${cap.party.members.length} membres)` : ''}</li>
      <li>${ok(cap.profiles.size > 0)} Profils : ${cap.profiles.size}</li>
      <li>${ok(cap.playerCompanies.size > 0)} Usines de joueurs : ${cap.playerCompanies.size} <small>(page profil → entreprises)</small></li>
      <li>${ok(worldKept() > 0)} Classement : ${cap.party ? `${worldKept()} membre(s) du parti` : cap.world.size ? 'ouvre d’abord la page du parti' : '—'}</li>
      <li>${ok(!!cap.companies)} Mes entreprises${cap.companies ? ` : ${cap.companies.length}` : ''}</li>
      <li>${ok(!!cap.listings)} Marché${cap.listings ? ` : ${cap.listings.length} offres` : ''}</li>
      <li>${ok(!!cap.me)} Moi${cap.me ? ` : ${esc(cap.me.name)}` : ' (s’affiche en changeant de page)'}</li></ul>
      <div class="r"><button id="c">Envoyer au site BRO</button><button class="s" id="x">Fermer</button></div>
      <p id="m">${msg}</p></div>`;
    root.getElementById('c')!.onclick = send;
    root.getElementById('x')!.onclick = () => { host.style.display = 'none'; };
  }
  const say = (m: string) => { msg = m; paint(); };
  /** Secours : le code à coller à la main sur le site, page Importer. */
  const fallback = (why: string) => say(`${why} Copie ce code et colle-le sur le site, page Importer :<textarea readonly>${encodeBundle(bundle())}</textarea>`);
  /** Envoi direct : ouvre le site, attend qu'il soit prêt, lui passe les données ; origine et fenêtre vérifiées. */
  function send() {
    const b = bundle();
    if (!b.party && !b.profiles.length && !b.listings.length && !b.companies && !b.playerCompanies?.length && !b.stats?.length) { say('Rien à envoyer : ouvre d’abord des pages du jeu.'); return; }
    const win = window.open(SITE.href.replace(/#.*$/, '') + '#recevoir', 'bro-site');
    if (!win) { fallback('Fenêtre bloquée.'); return; }
    let done = false;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== SITE.origin || e.source !== win) return;
      const d = e.data as { type?: string; ok?: boolean; text?: string };
      if (d?.type === 'bro:ready') win.postMessage({ type: 'bro:bundle', bundle: b }, SITE.origin);
      else if (d?.type === 'bro:done') { done = true; removeEventListener('message', onMsg); say(d.ok ? '<b style="color:#5ee08a">Envoyé.</b> Le site BRO est ouvert dans l’autre onglet.' : `Refusé : ${esc(String(d.text ?? ''))}`); }
    };
    addEventListener('message', onMsg);
    say('Envoi…');
    setTimeout(() => { if (!done) { removeEventListener('message', onMsg); fallback('Le site n’a pas répondu.'); } }, 15000);
  }
  const worldKept = () => [...cap.world.keys()].filter(isMember).length;
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  w.__broImport = { show: () => { host.style.display = ''; paint(); } };
  paint();
}
