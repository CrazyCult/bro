import base64, json, os, pathlib, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
CHROME = os.environ.get('CHROME') or next((c for c in ['/usr/bin/google-chrome', r'C:\Program Files\Google\Chrome\Application\chrome.exe'] if os.path.exists(c)), None)
TMP = pathlib.Path(tempfile.gettempdir())
import re
# Le favori ne garde que le parti suivi (src/config.ts) : le faux parti prend son identifiant (le reste est fictif).
PID = (re.search(r"adresse: '[^']*?(c[a-z0-9]{20,32})'", (DIST.parent/'src'/'config.ts').read_text(encoding='utf-8')) or [None, 'cpartytest00000000000000000'])[1]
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
world = {"total":3,"players":[{"id":"cplayerbbbbbbbbbbbbbbbbbbb","name":"Bravo","avatarUrl":"","level":8,"strength":11,"education":22,"economySkill":33,"xp":4321,"citizenSince":"x","inactiveAt":None,"citizenState":{"name":"España"}},
  {"id":"coutsiderxxxxxxxxxxxxxxxxx","name":"HORSPARTI","avatarUrl":"","level":50,"strength":1,"education":1,"economySkill":1,"xp":1,"citizenSince":"x","inactiveAt":None,"citizenState":{"name":"X"}}]}
party = json.loads(json.dumps(party).replace('%PID%', PID)); profile = json.loads(json.dumps(profile).replace('%PID%', PID))
API = {'/api/players/cplayerbbbbbbbbbbbbbbbbbbb/companies': pcompanies, '/api/world/players': world, '/api/parties/' + PID: party, '/api/players/cplayeraaaaaaaaaaaaaaaaaaa/profile': profile, '/api/me': me, '/api/companies': companies, '/api/market': market}
# Ordre quelconque : le classement est filtré aux membres du parti au moment de l'envoi.
GAME_HTML = "<html><body><h1>Faux jeu</h1><script>window.go=async()=>{for(const p of %s){await fetch(p+(p.includes('world')?'?scope=world&sort=xp':''),{headers:{authorization:'Bearer FAKE'}});}}</script></body></html>" % json.dumps(list(API))
# Le site est servi en local sur 8765 : c'est l'adresse figée dans le favori par un build local (scripts/build.mjs).
SITE = 'http://localhost:8765'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '-d', str(DIST)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
BAD = ['PRIVE','"FR"','SECRET','85800','Bearer','FAKE','HORSPARTI']
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(viewport={'width':1300,'height':900})
    def route(r):
        path = r.request.url.replace(GAME,'').split('?')[0]
        if path in API: return r.fulfill(status=200, content_type='application/json', body=json.dumps(API[path]))
        return r.fulfill(status=200, content_type='text/html', body=GAME_HTML)
    ctx.route(GAME + '/**', route)

    # 1) Envoi direct : favori → « Envoyer au site BRO » → le site s'ouvre et reçoit.
    g = ctx.new_page(); g.goto(GAME + '/dashboard')
    g.evaluate(BM); g.evaluate('go()'); g.wait_for_timeout(500)
    g.screenshot(path=str(TMP/'bro-bm.png'), clip={'x':0,'y':500,'width':400,'height':400})
    with ctx.expect_page() as pop:
        g.evaluate("document.querySelector('div').shadowRoot.getElementById('c').click()")
    s = pop.value; s.wait_for_load_state(); g.wait_for_timeout(1500)
    msg = g.evaluate("document.querySelector('div').shadowRoot.getElementById('m').textContent")
    print('FAVORI:', msg); assert 'Envoyé' in msg, msg
    raw = s.evaluate("localStorage.getItem('broSite.v1')") or ''
    for bad in BAD: assert bad not in raw, bad
    assert 'Mine Bravo' in raw and '4321' in raw, 'usines et classement reçus'
    print('SITE:', s.inner_text('.banner') if s.query_selector('.banner') else '')
    s.goto(SITE + '/#membres'); s.wait_for_timeout(300)
    txt = s.inner_text('main'); assert 'Alpha' in txt and 'Bravo' in txt and 'Valencia' in txt
    assert '33' in txt, 'compétence Éco de Bravo venue du classement'
    s.goto(SITE + '/#production'); s.wait_for_timeout(300)
    t = s.inner_text('main'); print('ÉCHANGE:', 'Bravo produit' in t); assert 'Bravo produit' in t and 'Charbon' in t
    s.goto(SITE + '/#importer'); s.wait_for_timeout(300)
    t = s.inner_text('main'); print('COUVERTURE:', 'Profils connus : 1/2' in t); assert 'Profils connus : 1/2' in t

    # 2) Secours : fenêtre bloquée → le favori affiche un code à coller.
    g2 = ctx.new_page(); g2.goto(GAME + '/dashboard')
    g2.evaluate('window.open = () => null'); g2.evaluate(BM); g2.evaluate('go()'); g2.wait_for_timeout(500)
    g2.evaluate("document.querySelector('div').shadowRoot.getElementById('c').click()"); g2.wait_for_timeout(200)
    code = g2.evaluate("document.querySelector('div').shadowRoot.querySelector('textarea').value")
    assert code.startswith('BRO1:'), code[:40]
    dec = base64.b64decode(code[5:]).decode()
    for bad in BAD: assert bad not in dec, bad
    s.evaluate("localStorage.clear()"); s.goto(SITE + '/#importer'); s.reload(); s.wait_for_timeout(300)
    s.fill('#code', code); s.click('[data-act=import]'); s.wait_for_timeout(300)
    print('SECOURS:', s.inner_text('.msg')); assert 'Parti Essai' in s.inner_text('.msg')

    # démo + captures (onglet neuf : la fenêtre ouverte par le favori reste en arrière-plan)
    s = ctx.new_page(); s.goto(SITE + '/#importer'); s.wait_for_timeout(200)
    s.click('[data-act=demo]'); s.wait_for_timeout(200)
    for name, h in [('overview',''),('membres','membres'),('presence','presence'),('production','production'),('importer','importer')]:
        s.goto(SITE + '/#' + h); s.wait_for_timeout(200)
        s.screenshot(path=str(TMP/f'bro-{name}.png'), full_page=True)
    b.close()
finally:
    srv.terminate()
print('E2E OK')
