import json, pathlib
from playwright.sync_api import sync_playwright
DIST = pathlib.Path('/home/claude/bro-site/dist')
BM = (DIST / 'import-bro.js').read_text()
GAME = 'https://www.parlamentum.org'
party = {"id":"cpartytest00000000000000000","name":"Parti Essai","abbr":"ESS","avatarUrl":"","description":"Test","membershipMode":"OPEN","stateName":"Republik Indonesia","hqRegionName":"Bali","skipPresidential":False,"leaderId":"cplayeraaaaaaaaaaaaaaaaaaa","candidate":None,"createdAt":"2026-11-01T00:00:00Z","abbrNextChangeAt":None,"seats":1,"myRole":None,"myApplicationPending":False,
  "members":[{"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","avatarUrl":"","frameKey":None,"level":12,"role":"LEADER","joinedAt":"2026-11-02T00:00:00Z","lastSeenAt":"2026-12-04T18:00:00Z","citizen":True},
             {"id":"cplayerbbbbbbbbbbbbbbbbbbb","name":"Bravo","avatarUrl":"","frameKey":None,"level":8,"role":"MEMBER","joinedAt":"2026-11-03T00:00:00Z","lastSeenAt":"2026-11-20T18:00:00Z","citizen":False}],"applications":[]}
profile = {"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","avatarUrl":"","level":12,"isSystem":False,"about":"PRIVE","realCountryIso":"FR","strength":10,"education":20,"economySkill":35,"lastSeenAt":"2026-12-04T18:00:00Z","citizenState":{"id":"s","name":"Republik Indonesia","color":"#f00"},"region":{"id":"r","slug":"es-valencia","name":"Valencia"},"citizenRegion":{"id":"r2","slug":"id-bali","name":"Bali"},"party":{"id":"cpartytest00000000000000000","abbr":"ESS","name":"Parti Essai","role":"LEADER"},"companyCount":1,"ministerRoles":[],"record":{"war":{"damage":"100","hits":3,"wars":1,"weapons":0},"work":{"shifts":5,"units":"50"},"employer":{"id":"e","name":"IRON MINE","produces":"IRON_RAW","ownerName":"x"}}}
me = {"id":"cplayeraaaaaaaaaaaaaaaaaaa","name":"Alpha","gold":"85800","referralCode":"SECRET","energy":100}
companies = [{"id":"ccompany1xxxxxxxxxxxxxxxxx","type":"MANUFACTURING","produces":"WEAPON","tier":"T2","level":3,"wageOffer":None,"maxEmployees":6,"employments":[{},{}],"inputs":{"IRON_RAW":"120"},"region":{"slug":"id-bali","name":"Bali","resourceType":"IRON"}}]
market = [{"id":"l1","stateId":"s","ownerId":"cplayerbbbbbbbbbbbbbbbbbbb","side":"SELL","itemType":"IRON_RAW","tier":"T1","pricePerUnit":"98","quantity":"500","remaining":"400","createdAt":"x","expiredAt":None,"cancelledAt":None,"editedAt":"x","slotKey":"k","owner":{"name":"Bravo"}}]
API = {'/api/parties/cpartytest00000000000000000': party, '/api/players/cplayeraaaaaaaaaaaaaaaaaaa/profile': profile, '/api/me': me, '/api/companies': companies, '/api/market': market}
GAME_HTML = "<html><body><h1>Faux jeu</h1><script>window.go=async()=>{for(const p of %s){await fetch(p,{headers:{authorization:'Bearer FAKE'}});}}</script></body></html>" % json.dumps(list(API))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = b.new_context(viewport={'width':1300,'height':900}, permissions=['clipboard-read','clipboard-write'])
    def route(r):
        path = r.request.url.replace(GAME,'').split('?')[0]
        if path in API: return r.fulfill(status=200, content_type='application/json', body=json.dumps(API[path]))
        return r.fulfill(status=200, content_type='text/html', body=GAME_HTML)
    ctx.route(GAME + '/**', route)
    g = ctx.new_page(); g.goto(GAME + '/dashboard')
    g.evaluate(BM)                       # clic sur le favori
    g.evaluate('go()'); g.wait_for_timeout(500)
    g.screenshot(path='/tmp/bro-bm.png', clip={'x':0,'y':560,'width':400,'height':340})
    g.locator('div >> nth=0').first  # noop
    g.evaluate("document.querySelector('div').shadowRoot.getElementById('c').click()"); g.wait_for_timeout(300)
    code = g.evaluate('navigator.clipboard.readText()')
    assert code.startswith('BRO1:'), code[:40]
    import base64
    raw = base64.b64decode(code[5:]).decode()
    for bad in ['PRIVE','"FR"','SECRET','85800','Bearer','FAKE']: assert bad not in raw, bad
    s = ctx.new_page(); s.goto((DIST/'index.html').as_uri() + '#/importer')
    s.fill('#code', code); s.click('[data-act=import]'); s.wait_for_timeout(200)
    msg = s.inner_text('.msg'); print('IMPORT:', msg)
    s.goto((DIST/'index.html').as_uri() + '#/membres'); s.wait_for_timeout(200)
    txt = s.inner_text('main'); assert 'Alpha' in txt and 'Bravo' in txt and 'Valencia' in txt
    s.goto((DIST/'index.html').as_uri() + '#/production'); s.wait_for_timeout(200)
    t = s.inner_text('main'); print('ÉCHANGE:', 'Bravo produit' in t); assert 'Bravo produit' in t
    # démo + captures
    s.goto((DIST/'index.html').as_uri() + '#/importer'); s.on('dialog', lambda d: d.accept())
    s.click('[data-act=demo]'); s.wait_for_timeout(200)
    for name, h in [('overview',''),('membres','membres'),('presence','presence'),('production','production'),('importer','importer')]:
        s.goto((DIST/'index.html').as_uri() + '#/' + h); s.wait_for_timeout(200)
        s.screenshot(path=f'/tmp/bro-{name}.png', full_page=True)
    errs=[]
    b.close()
print('E2E OK')
