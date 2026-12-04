import base64, json, os, pathlib, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
CHROME = os.environ.get('CHROME') or next((c for c in ['/usr/bin/google-chrome', r'C:\Program Files\Google\Chrome\Application\chrome.exe'] if os.path.exists(c)), None)
TMP = pathlib.Path(tempfile.gettempdir())
import re
# Parti fictif : son lien est collé sur la page Importer du site, le favori doit relever celui-là.
PID = 'cpartyessai0000000000000000'
BM = (DIST / 'import-bro.js').read_text(encoding='utf-8')
GAME = 'https://www.parlamentum.org'
party = {"id":"%PID%","name":"Parti Essai","abbr":"ESS","avatarUrl":"","description":"Test","membershipMode":"OPEN","stateName":"Republik Indonesia","hqRegionName":"Bali","skipPresidential":False,"leaderId":"cplayeraaaaaaaaaaaaaaaaaaa","candidate":None,"createdAt":"2026-11-01T00:00:00Z","abbrNextChangeAt":None,"seats":1,"myRole":None,"myApplicationPending":False,
  "members":[{"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","avatarUrl":"","frameKey":None,"level":12,"role":"LEADER","joinedAt":"2026-11-02T00:00:00Z","lastSeenAt":"2026-12-04T18:00:00Z","citizen":True},
             {"id":"cplayerbbbbbbbbbbbbbbbbbbb","name":"Bravo","avatarUrl":"","frameKey":None,"level":8,"role":"MEMBER","joinedAt":"2026-11-03T00:00:00Z","lastSeenAt":"2026-11-20T18:00:00Z","citizen":False}],"applications":[]}
profile = {"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","avatarUrl":"","level":12,"isSystem":False,"about":"PRIVE","realCountryIso":"FR","strength":10,"education":20,"economySkill":35,"lastSeenAt":"2026-12-04T18:00:00Z","citizenState":{"id":"s","name":"Republik Indonesia","color":"#f00"},"region":{"id":"r","slug":"es-valencia","name":"Valencia"},"citizenRegion":{"id":"r2","slug":"id-bali","name":"Bali"},"party":{"id":"%PID%","abbr":"ESS","name":"Parti Essai","role":"LEADER"},"companyCount":1,"ministerRoles":[],"record":{"war":{"damage":"100","hits":3,"wars":1,"weapons":0},"work":{"shifts":5,"units":"50"},"employer":{"id":"e","name":"IRON MINE","produces":"IRON_RAW","ownerName":"x"}}}
me = {"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","gold":"85800","referralCode":"SECRET","energy":100}
companies = [{"id":"ccompany1xxxxxxxxxxxxxxxxx","type":"MANUFACTURING","produces":"WEAPON","tier":"T2","level":3,"wageOffer":None,"maxEmployees":6,"employments":[{},{}],"inputs":{"IRON_RAW":"120"},"region":{"slug":"id-bali","name":"Bali","resourceType":"IRON"}}]
market = [{"id":"l1","stateId":"s","ownerId":"cplayerbbbbbbbbbbbbbbbbbbb","side":"SELL","itemType":"IRON_RAW","tier":"T1","pricePerUnit":"98","quantity":"500","remaining":"400","createdAt":"x","expiredAt":None,"cancelledAt":None,"editedAt":"x","slotKey":"k","owner":{"name":"Bravo"}}]
pcompanies = [{"id":"cpc1xxxxxxxxxxxxxxxxxxxxxx","name":"Mine Bravo","type":"RAW","produces":"COAL_RAW","tier":"T1","level":2,"regionName":"Bali"}]
profileB = {"id":"cplayerbbbbbbbbbbbbbbbbbbb","name":"Bravo","level":8,"isSystem":False,"about":"PRIVE","realCountryIso":"FR","strength":11,"education":22,"economySkill":33,"region":{"slug":"id-bali","name":"Bali"},"citizenRegion":{"slug":"id-bali","name":"Bali"},"companyCount":1}
market.append({"id":"l2","ownerId":"coutsiderxxxxxxxxxxxxxxxxx","side":"SELL","itemType":"FOOD","tier":"T1","pricePerUnit":"10","quantity":"5","remaining":"5","cancelledAt":None,"owner":{"name":"HORSPARTI"}})
world = {"total":3,"players":[{"id":"cplayerbbbbbbbbbbbbbbbbbbb","name":"Bravo","avatarUrl":"","level":8,"strength":11,"education":22,"economySkill":33,"xp":4321,"citizenSince":"x","inactiveAt":None,"citizenState":{"name":"España"}},
  {"id":"coutsiderxxxxxxxxxxxxxxxxx","name":"HORSPARTI","avatarUrl":"","level":50,"strength":1,"education":1,"economySkill":1,"xp":1,"citizenSince":"x","inactiveAt":None,"citizenState":{"name":"X"}}]}
party = json.loads(json.dumps(party).replace('%PID%', PID)); profile = json.loads(json.dumps(profile).replace('%PID%', PID))
A, B = 'cplayeraaaaaaaaaaaaaaaaaaa', 'cplayerbbbbbbbbbbbbbbbbbbb'
API = {'/api/me': me, '/api/parties/' + PID: party, f'/api/players/{A}/profile': profile, f'/api/players/{B}/profile': profileB,
       f'/api/players/{A}/companies': companies, f'/api/players/{B}/companies': pcompanies, '/api/market': market}
TOKEN = 'Bearer FAKE-SESSION-TOKEN'
# Faux jeu : refuse toute lecture sans son en-tête de session (comme le vrai : 401), et interroge l'API toutes les secondes.
GAME_HTML = "<html><body><h1>Faux jeu</h1><script>setInterval(()=>fetch('/api/me',{headers:{authorization:%s}}),1000)</script></body></html>" % json.dumps(TOKEN)
SITE = 'http://localhost:8765'  # adresse figée dans le favori par un build local (scripts/build.mjs)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '-d', str(DIST)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BAD = ['PRIVE','"FR"','SECRET','85800','FAKE','HORSPARTI']
seen = []
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(viewport={'width':1300,'height':900})
    def route(r):
        path = r.request.url.replace(GAME,'').split('?')[0]
        if path.startswith('/api/'):
            seen.append((r.request.method, path))
            if r.request.headers.get('authorization') != TOKEN: return r.fulfill(status=401, content_type='application/json', body='{"error":"BAD_CREDENTIALS"}')
            if path in API: return r.fulfill(status=200, content_type='application/json', body=json.dumps(API[path]))
            return r.fulfill(status=404, content_type='application/json', body='{}')
        return r.fulfill(status=200, content_type='text/html', body=GAME_HTML)
    ctx.route(GAME + '/**', route)

    # 0) Une seule fois : coller le lien du parti sur le site.
    s0 = ctx.new_page(); s0.goto(SITE + '/#importer'); s0.wait_for_timeout(200)
    s0.fill('#parti', 'https://parlamentum.org/parties/nimporte'); s0.click('[data-act=parti]'); s0.wait_for_timeout(100)
    assert 'pas un lien' in s0.inner_text('main'), 'lien invalide refusé'
    s0.fill('#parti', 'https://parlamentum.org/parties/' + PID); s0.click('[data-act=parti]'); s0.wait_for_timeout(100)
    assert 'Enregistré' in s0.inner_text('main'); s0.close()

    # 1) Un clic sur le favori : le site s'ouvre, le relevé tourne en arrière-plan, le site reçoit tout.
    g = ctx.new_page(); g.goto(GAME + '/dashboard'); g.wait_for_timeout(300)
    with ctx.expect_page() as pop:
        g.evaluate(BM)
    s = pop.value; s.wait_for_load_state()
    s.wait_for_timeout(2500); prog = ' || '.join(s.eval_on_selector_all('.banner', 'els => els.map(e => e.innerText)'))
    print('SITE PENDANT:', prog[:200]); assert 'Relevé en cours' in prog, prog
    s.wait_for_function("(localStorage.getItem('broSite.v1')||'').includes('Mine Bravo')", timeout=40000)
    g.wait_for_timeout(500)
    msg = g.evaluate("document.querySelector('div').shadowRoot.getElementById('m').textContent")
    print('FAVORI:', msg); assert 'Envoyé' in msg, msg
    g.screenshot(path=str(TMP/'bro-bm.png'), clip={'x':0,'y':600,'width':360,'height':300})
    raw = s.evaluate("localStorage.getItem('broSite.v1')") or ''
    for bad in BAD: assert bad not in raw, bad
    mine = [x for x in seen if x[1] != '/api/me']
    assert ('GET', '/api/parties/' + PID) in seen, 'le parti relevé est celui collé sur le site'
    assert all(m == 'GET' for m, _ in seen), 'lecture seule'
    print('REQUÊTES DU RELEVÉ:', len(mine))
    s.goto(SITE + '/#membres'); s.wait_for_timeout(300)
    txt = s.inner_text('main'); assert 'Alpha' in txt and 'Bravo' in txt and 'Valencia' in txt and 'Bali' in txt
    s.goto(SITE + '/#production'); s.wait_for_timeout(300)
    t = s.inner_text('main'); print('ÉCHANGE:', 'Bravo produit' in t); assert 'Charbon' in t and 'Armes' in t or 'Charbon' in t
    s.goto(SITE + '/#importer'); s.wait_for_timeout(300)
    t = s.inner_text('main'); print('COUVERTURE:', 'Profils connus : 2/2' in t); assert 'Profils connus : 2/2' in t

    # 1 bis) Onglet du site déjà ouvert : un 2e clic doit recharger la page (sinon elle ne répond pas).
    g.evaluate(BM)  # panneau déjà là : ré-affiche seulement
    g.close(); g = ctx.new_page(); g.goto(GAME + '/dashboard'); g.wait_for_timeout(300)
    s.evaluate("localStorage.removeItem('broSite.v1')")
    g.evaluate(BM)
    g.wait_for_function("/Envoyé/.test(document.querySelector('div').shadowRoot.getElementById('m').textContent)", timeout=40000)
    print('2E CLIC, ONGLET RÉUTILISÉ: OK')

    # 1 ter) Lien entre onglets coupé (le site ne répond jamais) : envoi par l'adresse, le site demande de valider.
    #        Sans réponse du site, le favori relève le parti réglé par défaut : le faux jeu le sert aussi.
    API['/api/parties/' + __import__('re').search(r"parties/(c[a-z0-9]+)", (DIST.parent/'src'/'config.ts').read_text(encoding='utf-8')).group(1)] = party
    g3 = ctx.new_page(); g3.goto(GAME + '/dashboard'); g3.wait_for_timeout(300)
    g3.evaluate("""(() => { const o = window.open; window.open = (u, n) => { const w = o.call(window, u, 'autre'); return new Proxy(w, {
        get: (t, k) => { const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; }, set: (t, k, v) => { t[k] = v; return true; } }); }; })()""")
    with ctx.expect_page() as pop3:
        g3.evaluate(BM)
    s3 = pop3.value
    g3.wait_for_function("/adresse/.test(document.querySelector('div').shadowRoot.getElementById('m').textContent)", timeout=60000)
    s3.wait_for_selector('[data-act=viaurl]', timeout=10000)
    assert 'import=' not in s3.url, 'les données ne restent pas dans l’adresse'
    s3.click('[data-act=viaurl]'); s3.wait_for_timeout(300)
    print('PAR L’ADRESSE:', s3.inner_text('.msg')[:120]); assert 'Reçu du jeu' in s3.inner_text('.msg')

    # 2) Secours : fenêtre bloquée → message clair ; le favori relève le parti du joueur (ici, pas de parti réglé
    #    dans ce faux jeu) puis affiche un code à coller.
    g2 = ctx.new_page(); g2.goto(GAME + '/dashboard'); g2.wait_for_timeout(300)
    g2.evaluate('window.open = () => null'); g2.evaluate(BM); g2.wait_for_timeout(300)
    assert 'bloqué' in g2.evaluate("document.querySelector('div').shadowRoot.getElementById('m').textContent")
    # le parti réglé par défaut (src/config.ts) n'existe pas dans le faux jeu : on le sert pour ce test
    API['/api/parties/' + __import__('re').search(r"parties/(c[a-z0-9]+)", (DIST.parent/'src'/'config.ts').read_text(encoding='utf-8')).group(1)] = party
    g2.close(); g2 = ctx.new_page(); g2.goto(GAME + '/dashboard'); g2.wait_for_timeout(300)
    g2.evaluate('window.open = () => null'); g2.evaluate(BM)
    g2.wait_for_function("!!document.querySelector('div').shadowRoot.querySelector('textarea') || /illisible|Aucun/.test(document.querySelector('div').shadowRoot.textContent)", timeout=40000)
    g2.evaluate("document.querySelector('div').shadowRoot.getElementById('send') && document.querySelector('div').shadowRoot.getElementById('send').click()"); g2.wait_for_timeout(300)
    g2.wait_for_function("!!document.querySelector('div').shadowRoot.querySelector('textarea')", timeout=10000)
    code = g2.evaluate("document.querySelector('div').shadowRoot.querySelector('textarea').value")
    assert code.startswith('BRO1:'), code[:40]
    dec = base64.b64decode(code[5:]).decode()
    for bad in BAD: assert bad not in dec, bad
    s2 = ctx.new_page(); s2.goto(SITE + '/#importer'); s2.evaluate("localStorage.clear()"); s2.reload(); s2.wait_for_timeout(300)
    s2.fill('#code', code); s2.click('[data-act=import]'); s2.wait_for_timeout(300)
    print('SECOURS:', s2.inner_text('.msg')); assert 'Parti Essai' in s2.inner_text('.msg')

    # démo + captures
    s2.click('[data-act=demo]'); s2.wait_for_timeout(200)
    for name, h in [('overview',''),('membres','membres'),('presence','presence'),('production','production'),('importer','importer')]:
        s2.goto(SITE + '/#' + h); s2.wait_for_timeout(200)
        s2.screenshot(path=str(TMP/f'bro-{name}.png'), full_page=True)
    b.close()
finally:
    srv.terminate()
print('E2E OK')
