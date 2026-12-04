// Favori « Import BRO » — à cliquer sur parlamentum.org, une fois connecté.
// Un clic suffit : il relève tranquillement la page du parti puis le profil et les usines de chaque membre
// (lecture seule, une requête GET à la fois, pause de 1,5 s, liste fermée de routes : voir src/harvest.ts),
// puis envoie le résultat au site BRO (fenêtre + postMessage, origine vérifiée).
// La session du jeu sert uniquement à ces lectures, dans cette page : elle n'est jamais gardée,
// jamais mise dans les données envoyées, jamais transmise au site. Tout passe par la liste blanche (src/parse.ts).
import { PARTI_ID } from '../src/config';
import { encodeBundle } from '../src/codec';
import { harvest, type Get, type Progress } from '../src/harvest';
import type { Bundle } from '../src/types';

declare const __SITE_URL__: string;
const SITE = new URL(__SITE_URL__);

type W = Window & { __broImport?: { show: () => void } };
const w = window as W;

if (!/parlamentum\./.test(location.hostname)) {
  alert('Import BRO : clique ce favori sur parlamentum.org, une fois connecté.');
} else if (w.__broImport) {
  w.__broImport.show();
} else {
  // En-têtes que le jeu met lui-même sur ses requêtes (s'il en met) : recopiés tels quels pour nos lectures,
  // gardés en mémoire dans cette page seulement. Jamais affichés, jamais envoyés ailleurs qu'au jeu.
  const SKIP = /^(content-type|content-length|accept|accept-language)$/i;
  let gameHeaders: Record<string, string> = {};
  const keep = (url: string, set: (into: Record<string, string>) => void) => {
    try {
      const u = new URL(url, location.origin);
      if (u.origin !== location.origin || !u.pathname.startsWith('/api/')) return;
      const h: Record<string, string> = {}; set(h);
      if (Object.keys(h).length) gameHeaders = h;
    } catch { /* ignorer */ }
  };
  const of = window.fetch;
  window.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      keep(url, (h) => new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).forEach((v, k) => { if (!SKIP.test(k)) h[k] = v; }));
    } catch { /* ignorer */ }
    return of.call(this, input, init);
  } as typeof window.fetch;
  const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.setRequestHeader;
  type X = XMLHttpRequest & { __bro?: string };
  XMLHttpRequest.prototype.open = function (this: X, m: string, url: string | URL, ...rest: unknown[]) {
    this.__bro = String(url);
    return (xo as (...a: unknown[]) => void).call(this, m, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.setRequestHeader = function (this: X, k: string, v: string) {
    if (this.__bro && !SKIP.test(k)) keep(this.__bro, (h) => { Object.assign(h, gameHeaders); h[k] = v; });
    return xs.call(this, k, v);
  };

  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  /** Lecture GET d'une route du jeu, avec la session du jeu. Si le jeu refuse et qu'on n'a pas encore vu ses en-têtes,
   *  on attend jusqu'à 8 s qu'il fasse une requête lui-même, puis on réessaie une fois. */
  const get: Get = async (path) => {
    const once = async () => {
      const r = await of.call(window, path, { method: 'GET', credentials: 'same-origin', headers: { accept: 'application/json', ...gameHeaders } });
      let body: unknown = null;
      try { body = (r.headers.get('content-type') ?? '').includes('json') ? await r.json() : null; } catch { /* ignorer */ }
      return { status: r.status, body };
    };
    let r = await once();
    if ((r.status === 401 || r.status === 403) && !Object.keys(gameHeaders).length) {
      for (let i = 0; i < 16 && !Object.keys(gameHeaders).length; i++) await sleep(500);
      if (Object.keys(gameHeaders).length) r = await once();
    }
    return r;
  };

  // ——— Panneau ———
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647';
  document.documentElement.appendChild(host);
  const root = host.attachShadow({ mode: 'open' });
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  let state: 'run' | 'done' | 'err' = 'run', line = 'Démarrage…', pct = 0, msg = '', stop = false;
  let result: Bundle | null = null;

  function paint() {
    root.innerHTML = `<style>
      .b{font:13px/1.45 system-ui,sans-serif;color:#eef1f7;background:rgba(9,15,30,.94);border:1px solid #d4a72c;border-radius:14px;padding:12px 14px;width:300px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
      h1{font-size:14px;margin:0 0 6px;color:#f2d27a} p{margin:6px 0;color:#c8cfdc} small{color:#93a0b8}
      .bar{height:6px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden;margin:8px 0} .bar i{display:block;height:100%;background:#d4a72c;width:${pct}%}
      button{font:600 13px system-ui;border-radius:9px;border:1px solid #d4a72c;background:#d4a72c;color:#141414;padding:7px 10px;cursor:pointer}
      button.s{background:none;color:#f2d27a} .r{display:flex;gap:8px;margin-top:8px} textarea{width:100%;height:60px}</style>
      <div class="b"><h1>⁂ Import BRO</h1>
      <p>${esc(line)}</p><div class="bar"><i></i></div>
      ${state === 'run' ? '<p><small>Lecture tranquille (une page toutes les 1,5 s). Tu peux continuer à jouer ; ne recharge pas cet onglet.</small></p>' : ''}
      <div class="r">${state === 'run' ? '<button class="s" id="stop">Arrêter</button>' : ''}${state === 'done' && result ? '<button id="send">Envoyer au site BRO</button>' : ''}${state !== 'run' ? '<button class="s" id="x">Fermer</button>' : ''}</div>
      <p id="m">${msg}</p></div>`;
    root.getElementById('stop')?.addEventListener('click', () => { stop = true; line = 'Arrêt…'; paint(); });
    root.getElementById('send')?.addEventListener('click', () => { if (result) send(result, true); });
    root.getElementById('x')?.addEventListener('click', () => { host.style.display = 'none'; });
  }

  // ——— Lien avec le site ———
  let win: Window | null = null, ready = false, siteAnswered = false, sitePartyId: string | null = null;
  let lastProgress: Progress | null = null, pending: Bundle | null = null;
  const post = (m: unknown) => { try { win?.postMessage(m, SITE.origin); } catch { /* fenêtre fermée */ } };
  addEventListener('message', (e: MessageEvent) => {
    if (e.origin !== SITE.origin || !win || e.source !== win) return;
    const d = e.data as { type?: string; ok?: boolean; text?: string };
    if (d?.type === 'bro:ready') { ready = true; sitePartyId = typeof (d as { partyId?: unknown }).partyId === 'string' ? (d as { partyId: string }).partyId : null; siteAnswered = true; if (lastProgress) post({ type: 'bro:progress', ...lastProgress }); if (pending) post({ type: 'bro:bundle', bundle: pending }); }
    else if (d?.type === 'bro:done') { pending = null; msg = d.ok ? '<b style="color:#5ee08a">Envoyé au site BRO.</b>' : `Refusé par le site : ${esc(String(d.text ?? ''))}`; paint(); }
  });
  // `?r=` unique : force un vrai chargement même si l'onglet « bro-site » est déjà ouvert (sinon seul le # changerait
  // et la page ne se signalerait jamais).
  const siteUrl = (hash: string) => `${SITE.origin}${SITE.pathname}?r=${Date.now()}#${hash}`;
  const openSite = () => { win = window.open(siteUrl('recevoir'), 'bro-site'); ready = false; siteAnswered = false; return win; };
  /** Secours : le code à coller à la main sur le site, page Importer. */
  /** Secours : si l'onglet du site est encore là, on lui passe les données par son adresse (il demande de valider) ;
   *  sinon, le code à coller à la main. */
  const fallback = (b: Bundle, why: string) => {
    const code = encodeBundle(b);
    let viaUrl = false;
    try { if (win && !win.closed) { win.location.href = siteUrl('import=' + encodeURIComponent(code)); viaUrl = true; } } catch { /* lien coupé */ }
    msg = viaUrl
      ? `${why} Je l’ai envoyé par l’adresse : va dans l’onglet du site BRO et clique <b>Importer</b>.<details><summary><small>Sinon, le code à coller</small></summary><textarea readonly>${code}</textarea></details>`
      : `${why} Copie ce code et colle-le sur le site, page Importer :<textarea readonly>${code}</textarea>`;
    paint();
  };

  function send(b: Bundle, fromClick: boolean) {
    if (fromClick || !win || win.closed) { if (!openSite()) { fallback(b, 'Fenêtre bloquée.'); return; } }
    pending = b;
    if (ready) post({ type: 'bro:bundle', bundle: b });
    msg = 'Envoi…'; paint();
    setTimeout(() => { if (pending === b) { pending = null; fallback(b, 'Le site n’a pas répondu.'); } }, 15000);
  }

  w.__broImport = { show: () => { host.style.display = ''; paint(); } };
  paint();
  // Le site s'ouvre tout de suite (le clic sur le favori l'autorise) et affiche l'avancement en direct.
  if (!openSite()) msg = 'Le navigateur a bloqué l’ouverture du site BRO : autorise les fenêtres pour parlamentum.org (icône dans la barre d’adresse), puis reclique le favori. Je relève quand même le parti réglé par défaut.';
  // Le parti à relever vient du site (lien collé sur sa page Importer) ; sinon celui du réglage, sinon le tien.
  (async () => {
    line = 'Ouverture du site BRO…'; paint();
    for (let i = 0; i < 24 && win && !siteAnswered; i++) await sleep(250);
    return harvest({
    get, partyId: sitePartyId ?? PARTI_ID, market: true, shouldStop: () => stop,
    onProgress: (p) => {
      lastProgress = p;
      pct = p.total ? Math.round((100 * p.done) / p.total) : 0;
      line = p.label === 'Terminé' ? 'Relevé terminé.' : p.total && p.done < p.total ? `Membre ${p.done + 1}/${p.total} : ${p.label}` : p.label;
      if (ready) post({ type: 'bro:progress', ...p });
      paint();
    },
  });
  })().then((r) => {
    result = r.bundle;
    if (r.ok) {
      state = 'done'; pct = 100;
      line = `Relevé terminé : ${r.bundle.party?.name ?? 'parti'}, ${r.bundle.profiles.length} profil(s)${r.skipped ? `, ${r.skipped} page(s) illisible(s)` : ''}.`;
      send(r.bundle, false);
    } else {
      // Arrêt ou refus : ce qui a été relevé reste envoyable s'il y a au moins la page du parti.
      state = r.bundle.party ? 'done' : 'err'; line = r.error;
      if (!r.bundle.party) result = null;
      if (ready) post({ type: 'bro:progress', done: 0, total: 0, label: r.error, error: true });
      paint();
    }
  });
}
