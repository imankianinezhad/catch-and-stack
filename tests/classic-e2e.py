import sys,json
from playwright.sync_api import sync_playwright as P
U='http://127.0.0.1:8123/classic-edition/index.html'
EXE=None
name,w,h,touch=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]=='1'
fails=[]
def ok(c,m): print(('ok   ' if c else 'FAIL ')+name+': '+m); c or fails.append(m)
DROP="(t)=>{const s=CS.debug.sim,f=s.add(t,s.topX);f.y=s.topY-f.h/2-1;s.spawnT=9;CS.debug.tick(1/60)}"
with P() as p:
  b=p.chromium.launch(executable_path='/opt/pw-browsers/chromium_headless_shell');c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,device_scale_factor=2 if touch else 1);g=c.new_page()
  er=[];g.on('pageerror',lambda x:er.append(str(x)));g.on('requestfailed',lambda r:er.append('req '+r.url) if '127.0.0.1' in r.url else None)
  g.goto(U,wait_until='domcontentloaded');g.wait_for_selector('#profile:not([hidden])',timeout=15000)
  shot=lambda n:g.screenshot(path=f'/tmp/w/shot-{name}-{n}.png')
  ok(g.evaluate('!CS.audio.context'),'no audio before a tap');shot('profile')
  ok(g.locator('#avatars button').count()==8,'8 avatars')
  g.fill('#nick','Mina');g.click('[data-av=fox]');g.click('#btnSaveProfile');g.wait_for_timeout(300);shot('menu')
  ok(g.evaluate('CS.audio.context.state')=='running','audio runs after a tap')
  ok(g.inner_text('#menuName')=='Mina','nickname on menu')
  ok(g.input_value('#difficulty')=='50' and g.inner_text('#levelNames .on')=='Cute','slider starts in the middle')
  r=g.locator('#difficulty').bounding_box();g.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);g.mouse.down();g.mouse.move(r['x']+r['width']-2,r['y']+r['height']/2,steps=6);g.mouse.up()
  ok(g.input_value('#difficulty')=='100' and g.inner_text('#levelNames .on')=='Mature','dragging right reaches Mature');g.wait_for_timeout(300);shot('hard')
  g.click('#levels button:nth-child(1)');ok(g.input_value('#difficulty')=='0' and g.inner_text('#levelNames .on')=='Immature','tapping the egg picks Immature')
  g.click('#btnPlay');ok(g.is_visible('#help'),'first play shows how to play');shot('help');g.click('#btnHelpOk');g.wait_for_timeout(500)
  ok(g.evaluate('CS.debug.mode')=='play','game starts')
  ok(g.evaluate('CS.debug.sim.difficulty')==0 and g.inner_text('#windText')=='No wind','game uses the slider, starts calm')
  for pw,d,t in [(1,1,'Low wind'),(2,-1,'High wind')]:
    g.evaluate('([p,d])=>CS.debug.sim.wind.set(p,d)',[pw,d]);g.wait_for_timeout(120);ok(g.inner_text('#windText')==t and g.evaluate("document.querySelector('#wind').classList.contains('left')")==(d<0),t+' shown with its direction')
  g.evaluate('CS.debug.sim.wind.set(0)')
  x0=g.evaluate('CS.debug.sim.hero.x')
  if touch:
    s=c.new_cdp_session(g);T=lambda t,x:s.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x,'y':h*.7}]})
    T('touchStart',w/2);[T('touchMove',w/2+i*8) for i in range(1,9)];T('touchEnd',0);g.wait_for_timeout(400);x1=g.evaluate('CS.debug.sim.hero.x');ok(x1>x0+40,'touch drag moves right')
  g.keyboard.down('ArrowLeft');g.wait_for_timeout(300);g.keyboard.up('ArrowLeft');g.wait_for_timeout(150);x2=g.evaluate('CS.debug.sim.hero.x');ok(x2<g.evaluate('CS.debug.sim.W'),'left key');
  g.keyboard.down('d');g.wait_for_timeout(500);g.keyboard.up('d');ok(g.evaluate('CS.debug.sim.hero.x')>x2+20,'D key moves right')
  g.evaluate("CS.debug.sim.falling=[];CS.debug.sim.type||0")
  if not g.evaluate("CS.debug.sim.type"): g.evaluate(DROP,'plate')
  ty=g.evaluate("CS.debug.sim.type");g.evaluate("([d,t])=>{const f=eval(d);for(let i=0;i<7;i++)f(t)}",[DROP,ty]);g.wait_for_timeout(700);shot('play')
  g.evaluate("CS.debug.sim.falling=[]");g.evaluate(DROP,'glue');g.evaluate(DROP,'slow');g.wait_for_timeout(700);ok(g.is_visible('#chipGlue') and g.is_visible('#chipSlow') and int(g.inner_text('#chipSlow b')) in (29,30),'both timers show');g.evaluate("CS.debug.sim.add('glue',90).y=330;CS.debug.sim.add('slow',300).y=300");g.wait_for_timeout(60);shot('helpers')
  g.evaluate("CS.debug.sim.falling=[];CS.debug.sim.helpers.glue=CS.debug.sim.helpers.slow=.05");g.wait_for_timeout(300);ok(not g.is_visible('#chipGlue') and not g.is_visible('#chipSlow'),'timers disappear at zero')
  ok(g.inner_text('#hudScore')=='0','no points before completion')
  g.click('#btnPause');t0=g.evaluate('CS.debug.sim.t');g.wait_for_timeout(300);ok(g.evaluate('CS.debug.sim.t')==t0 and g.is_visible('#pause'),'pause stops the game');shot('pause')
  g.click('#pause [data-open=sound]');shot('sound');g.click('label.sw:has(#musicOn)');ok(g.evaluate('!CS.audio.settings.musicOn&&CS.audio.settings.sfxOn'),'music off, effects still on')
  g.fill('#volSfx','40');g.click('#sound [data-back]');g.click('#btnResume')
  g.evaluate("([d,t])=>{const f=eval(d);while(CS.debug.sim.stack.length<CS.debug.sim.needed-2)f(t)}",[DROP,ty]);g.wait_for_timeout(200);shot('tall')
  g.evaluate("CS.debug.sim.falling=[];CS.debug.sim.spawnT=9;CS.debug.sim.wind.set(0);CS.debug.sim.p=CS.levelAt(50);(f=>{f.pivot=1;f.dir=1;f.half=30;f.rock=.13;f.rockV=.1})(CS.debug.sim.phys)");g.wait_for_timeout(350);shot('wobble');ok(g.evaluate("CS.audio.played.includes('wobble')"),'wobble warning')
  g.evaluate("CS.debug.sim.phys.reset()");g.evaluate("([d,t])=>{const f=eval(d);while(CS.debug.sim.state==='play')f(t)}",[DROP,ty]);g.wait_for_timeout(1900);shot('complete')
  ok(g.is_visible('#success'),'success card');sc=g.evaluate('CS.debug.sim.score');ok(sc>0,'score after pack')
  g.wait_for_timeout(2300);ok(g.evaluate("CS.debug.sim.state==='play'&&!CS.debug.sim.stack.length"),'new pack after celebration');ok(g.inner_text('#hudScore')==f'{sc:,}','HUD score')
  for i in range(3):
    g.evaluate("([d,i])=>{const s=CS.debug.sim;s.falling=[];const f=eval(d);if(!s.type)f('cup');const t=s.type;f(t);f(t);f(t);f(t==='glass'?'spoon':'glass')}",[DROP,i]);g.wait_for_timeout(450)
    if i==0: shot('fail')
    ok(g.evaluate('CS.debug.sim.lives')==2-i and g.locator('#hearts img[src*=empty]').count()==i+1,f'lives {2-i}');g.wait_for_timeout(1500)
  g.wait_for_timeout(300);ok(g.is_visible('#over'),'game over screen');shot('over')
  ok(g.inner_text('#overScore')==f'{sc:,}','final score');ok(g.inner_text('#newBest')=='New best on Immature!','new best names the level');ok([x.strip() for x in g.locator('#overScores strong').all_inner_texts()]==[f'{sc:,}','–','–'],'score list: only the played level has a score')
  g.click('#btnMenu');g.reload();g.wait_for_selector('#menu:not([hidden])')
  s=g.evaluate('CS.debug.save');ok(s['nick']=='Mina' and s['avatar']=='fox' and s['best']==sc and s['packs']==1 and s['games']==1 and s['total']==sc and s['difficulty']==0,'profile kept after reload')
  ok(g.evaluate('!CS.audio.settings.musicOn&&CS.audio.settings.sfx===.4'),'sound settings kept')
  g.evaluate("localStorage.setItem('catch_stack_classic_stats',JSON.stringify(Object.assign(JSON.parse(localStorage.catch_stack_classic_stats),{levelBest:[1200,845,310],best:1200})))");g.reload();g.wait_for_selector('#menu:not([hidden])')
  g.click('#menu [data-open=stats]');ok(g.locator('#levelScores strong').all_inner_texts()==['1,200','845','310'],'My stats lists a score for each level');g.click('#stats [data-back]')
  for o in ['stats','themes']: g.click(f'#menu [data-open={o}]');shot(o);g.click(f'#{o} [data-back]')
  over=g.evaluate("[...document.querySelectorAll('#menu *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.left<-1)}).length");ok(over==0,'menu fits width')
  g.click('#btnPlay');fps=g.evaluate("new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>1500?r(n/1.5):requestAnimationFrame(f)};f()})");print(name,'fps',round(fps))
  ok(not er,'no errors '+str(er[:3]))
print(name,'FAILED '+str(fails) if fails else 'ALL PASSED')
