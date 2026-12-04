import json, os, pathlib, tempfile
from playwright.sync_api import sync_playwright
DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
CHROME = os.environ.get('CHROME') or next((c for c in ['/usr/bin/google-chrome', r'C:\Program Files\Google\Chrome\Application\chrome.exe'] if os.path.exists(c)), None)
TMP = pathlib.Path(tempfile.gettempdir())
import re
# Le favori ne garde que le parti suivi (src/config.ts) : le faux parti prend son identifiant (le reste est fictif).
PID = (re.search(r"adresse: '[^']*?(c[a-z0-9]{20,32})'", (DIST.parent/'src'/'config.ts').read_text(encoding='utf-8')) or [None, 'cpartytest00000000000000000'])[1]
BM = (DIST / 'import-bro.js').read_text()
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
# Le favori n'est cliqué qu'après la page du parti ? Non : ordre quelconque, le classement est filtré au moment de copier.
GAME_HTML = "<html><body><h1>Faux jeu</h1><script>window.go=async()=>{for(const p of %s){await fetch(p+(p.includes('world')?'?scope=world&sort=xp':''),{headers:{authorization:'Bearer FAKE'}});}}</script></body></html>" % json.dumps(list(API))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(viewport={'width':1300,'height':900}, permissions=['clipboard-read','clipboard-write'])
    def route(r):
        path = r.request.url.replace(GAME,'').split('?')[0]
        if path in API: return r.fulfill(status=200, content_type='application/json', body=json.dumps(API[path]))
        return r.fulfill(status=200, content_type='text/html', body=GAME_HTML)
    ctx.route(GAME + '/**', route)
    g = ctx.new_page(); g.goto(GAME + '/dashboard')
    g.evaluate(BM)                       # clic sur le favori
    g.evaluate('go()'); g.wait_for_timeout(500)
    g.screenshot(path=str(TMP/'bro-bm.png'), clip={'x':0,'y':560,'width':400,'height':340})
    g.locator('div >> nth=0').first  # noop
    g.evaluate("document.querySelector('div').shadowRoot.getElementById('c').click()"); g.wait_for_timeout(300)
    code = g.evaluate('navigator.clipboard.readText()')
    assert code.startswith('BRO1:'), code[:40]
    import base64
    raw = base64.b64decode(code[5:]).decode()
    for bad in ['PRIVE','"FR"','SECRET','85800','Bearer','FAKE','HORSPARTI']: assert bad not in raw, bad
    assert 'Mine Bravo' in raw and '4321' in raw
    s = ctx.new_page(); s.goto((DIST/'index.html').as_uri() + '#/importer')
    s.fill('#code', code); s.click('[data-act=import]'); s.wait_for_timeout(200)
    msg = s.inner_text('.msg'); print('IMPORT:', msg)
    s.goto((DIST/'index.html').as_uri() + '#/membres'); s.wait_for_timeout(200)
    txt = s.inner_text('main'); assert 'Alpha' in txt and 'Bravo' in txt and 'Valencia' in txt and '4' in txt
    assert '33' in txt, 'compétence Éco de Bravo venue du classement'
    s.goto((DIST/'index.html').as_uri() + '#/production'); s.wait_for_timeout(200)
    t = s.inner_text('main'); print('ÉCHANGE:', 'Bravo produit' in t); assert 'Bravo produit' in t and 'Charbon' in t
    s.goto((DIST/'index.html').as_uri() + '#importer'); s.wait_for_timeout(200)
    t = s.inner_text('main'); print('COUVERTURE:', 'Profils connus : 1/2' in t); assert 'Profils connus : 1/2' in t
    # démo + captures
    s.goto((DIST/'index.html').as_uri() + '#/importer'); s.on('dialog', lambda d: d.accept())
    s.click('[data-act=demo]'); s.wait_for_timeout(200)
    for name, h in [('overview',''),('membres','membres'),('presence','presence'),('production','production'),('importer','importer')]:
        s.goto((DIST/'index.html').as_uri() + '#/' + h); s.wait_for_timeout(200)
        s.screenshot(path=str(TMP/f'bro-{name}.png'), full_page=True)
    errs=[]
    b.close()
print('E2E OK')
