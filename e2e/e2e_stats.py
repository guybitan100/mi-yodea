# מדידה אנונימית: מה נשלח ומה לא, יציאה מהמדידה, ודשבורד שנפתח רק למנהל-על. הרצה: python3 e2e_stats.py <תיקיית הפרויקט>. פורטים 3447 ו-3448
import asyncio,subprocess,sys,os,json,re,urllib.request
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);PORT=3447;U=f'http://localhost:{PORT}/'
QUIZ={'title':'סוד משפחתי','questions':[dict(type='choice',text=f'שאלה סודית {i+1}?',options=['תשובה כמוסה','לא','אולי','ככה'],correct=0,seconds=30) for i in range(2)]}
def seen(**d):return json.load(urllib.request.urlopen(urllib.request.Request(U+'seen',json.dumps(d).encode(),{'content-type':'application/json'})))
async def main():
  env={**os.environ,'MI_CLOUD':json.dumps({'url':U[:-1],'key':'sb_publishable_test','admin':'admin@example.com'})}
  subprocess.run(['node',ROOT+'/build-demo.js','/tmp/st.html',U],check=True,env=env);subprocess.run(['node',ROOT+'/cloud/build-admin.js','/tmp/st_admin.html'],check=True,env=env)
  srv=[subprocess.Popen(['node',ROOT+'/e2e/cloud.js',str(PORT),'/tmp/st.html','/tmp/st_admin.html']),subprocess.Popen(['node',ROOT+'/e2e/broker.js','3448','/tmp/st.html'])];await asyncio.sleep(.8);errs=[]
  try:
   async with P() as p:
    b=await p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    async def pg(w=1280,h=720,track=True,more='',**k):
      c=await b.new_context(viewport={'width':w,'height':h},**k);c.set_default_timeout(15000);await c.add_init_script("window.MI_BROKER='ws://localhost:3448/peerjs';window.MI_ICE={iceServers:[]};"+('window.MI_TRACK=1;' if track else '')+more);x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));return x
    # דפדפן אוטומטי, ומי שביקש לא להיות במעקב, לא נשלחים
    for x in (await pg(track=False),await pg(more="Object.defineProperty(navigator,'globalPrivacyControl',{value:true});")):await x.goto(U);await x.click('[data-do=setup]');await x.wait_for_timeout(2500);await x.close()
    assert seen()==[];print('opt out ok')
    H=await pg();await H.goto(U);assert 'Guy Bitan. All rights reserved.' in await H.inner_text('.foot');await H.click('[data-do=setup]');await H.click('[data-do=paste]');await H.fill('#js',json.dumps(QUIZ));await H.click('form .go');await H.wait_for_selector('text=מי משחק?');await H.click('[data-do=who][data-v=tweens]');await H.uncheck('#o-approve');await H.click('[data-do=open]');pin=await H.inner_text('.gate .big')
    ks=[]
    for i in range(2):k=await pg(390,780,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1');await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i}');await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    await H.click('[data-do=next]')
    for r in range(2):
      for i,k in enumerate(ks):await k.click('.tile:not([disabled]):has-text("כמוסה")' if i==0 or r==0 else '.tile:not([disabled]):has-text("אולי")')
      await H.wait_for_selector('.n');await H.click('[data-do=next]')
    for _ in range(4): # סיבוב שני, אם יש
      if await H.query_selector('.podium'):break
      await H.wait_for_timeout(700)
      if await H.query_selector('[data-do=end]'):await H.dblclick('[data-do=end]')
    await H.wait_for_selector('.podium');await H.wait_for_timeout(2500);all_=seen();host=[x for x in all_ if x.get('game')];ids={x['id'] for x in all_};assert len(ids)==3,ids;g=host[-1]['game']
    assert {k:g[k] for k in('place','mode','subject','who','questions','players','done')}=={'place':'room','mode':'classic','subject':'own','who':'tweens','questions':2,'players':2,'done':True},g;assert g['pct']==75,g;assert len({x['game']['id'] for x in host})==1
    last={x['id']:x for x in all_};hv=last[host[-1]['id']];assert hv['role']=='host' and hv['room']>=0 and {'home','setup','quiz','open','play','done'}<=set(hv['steps']) and hv['last']=='host-ended',hv
    pl=[x for x in last.values() if x['role']=='player'];assert len(pl)==2 and all(x['device']=='phone' and x['os']=='ios' and x['browser']=='safari' and x['source']=='qr' and x['join']>0 for x in pl),pl
    # שום דבר אישי: לא השאלות, לא הקוד, לא הכינויים, ולא מזהה שנשאר בדפדפן
    raw=json.dumps(all_,ensure_ascii=False);assert pin not in raw and not re.search('[א-ת]',raw),raw[:600];assert set().union(*all_)<={'id','secs','role','steps','fail','source','gap','load','room','join','error','os','browser','device','lang','last','game','signed'},set().union(*all_);assert not any(x['signed'] for x in all_)
    keep=await H.evaluate('JSON.stringify(localStorage)');assert host[-1]['id'] not in keep;print('sent ok',len(all_))
    # ביקור חוזר, ויציאה מהמדידה
    n=len(seen());R=await H.context.new_page();await R.goto(U);await R.wait_for_timeout(2500);new=[x for x in seen()[n:] if x['id'] not in ids];assert new and 0<=new[0]['gap']<=5,new
    await R.click('[data-do=privacy]');await R.wait_for_selector('text=מה לא נשמר');await R.screenshot(path='/tmp/st_privacy.png',full_page=True);await R.click('[data-do=count]');await R.wait_for_selector('text=לחצו כדי לחזור');await R.wait_for_timeout(1800);n=len(seen());await R.click('[data-do=home]');await R.click('[data-do=setup]');await R.wait_for_timeout(2200);assert not [x for x in seen()[n:] if x['id'] not in ids]
    # מסך אחד: יציאה באמצע וחזרה הן אותו משחק, ו"עוד פעם" הוא משחק חדש
    C=await pg();await C.goto(U);n=len(seen());await C.click('[data-do=setup]');await C.click('[data-do=paste]');await C.fill('#js',json.dumps(QUIZ));await C.click('form .go');await C.click('[data-do=where][data-v=couch]');await C.click('[data-do=open]')
    async def turn():await C.click('[data-do=couchPick]:not([disabled]) >> nth=0');await C.click('.tile:has-text("כמוסה")');await C.click('[data-do=couchNext]')
    await turn();await C.dblclick('[data-do=couchEnd]');await C.wait_for_timeout(600);await C.click('[data-do=couchBack]');await turn();await C.wait_for_timeout(900);await C.click('[data-do=couchAgain]');await C.wait_for_timeout(1200)
    got={};[got.__setitem__(x['game']['id'],x['game']) for x in seen()[n:] if x.get('game')];got=list(got.values());assert len(got)==2 and got[0].get('done') and got[0]['played']==2 and got[0]['place']=='couch' and not got[1].get('done'),got;print('couch ok')
    s=await pg(360,700);await s.goto(U);await s.wait_for_timeout(400);await s.screenshot(path='/tmp/st_home.png');assert await s.evaluate('document.documentElement.scrollWidth')<=360
    # הדשבורד: בלי כניסה, חשבון רגיל, ומנהל-על
    A=await pg(390,844);await A.goto(U+'admin.html');await A.wait_for_selector('text=רק לחשבון של מנהל-העל');assert await A.locator('form input').count()==1 and await A.locator('#ps').count()==1 and await A.locator('#em').count()==0
    W=await pg();await W.goto(U);await W.click('[data-do=setup]');await W.click('[data-do=account]');await W.click('[data-do=joining]');await W.fill('#em','admin@example.com');await W.fill('#ps','secret-123');await W.click('form .go');await W.wait_for_selector('#toast.on')
    B=await pg();await B.goto(U);await B.click('[data-do=setup]');await B.click('[data-do=account]');await B.click('[data-do=joining]');await B.fill('#em','friend@example.com');await B.fill('#ps','secret-123');await B.click('form .go');await B.wait_for_selector('#toast.on')
    await A.fill('#ps','wrong');await A.click('.in button');await A.wait_for_selector('text=לא נכונים');await A.fill('#ps','secret-123');await A.click('.in button');await A.wait_for_selector('text=החשבון הזה לא מנהל-על');assert not await A.query_selector('.kpi')
    admin_visit=await W.evaluate("JSON.parse(sessionStorage.getItem('mi:visit')).id")
    assert any(x['id']==admin_visit and x['signed'] for x in seen())
    seen(admin='admin@example.com');await W.reload();await W.wait_for_timeout(2000)
    assert not any(x['id']==admin_visit for x in seen()),'ביקור המנהל נשאר במדידה'
    await A.reload();await A.wait_for_selector('.kpi');assert 'עכשיו באתר: 3' in await A.inner_text('body');assert not await A.query_selector('.bar img') and '<img' in await A.inner_text('body')
    await A.click('[data-tab=accounts]');await A.wait_for_selector('text=friend@example.com');assert 'admin@example.com' not in await A.inner_text('main');assert 'חשבונות עם אימייל: 1' in await A.inner_text('main')
    for width,height in ((320,568),(390,844),(768,1024),(1024,768),(1440,900)):
      await A.set_viewport_size({'width':width,'height':height})
      for t in('crowd','games','perf','over','accounts'):
        await A.click(f'[data-tab={t}]')
        if t=='accounts':await A.wait_for_selector('.account-row')
        assert await A.evaluate('document.documentElement.scrollWidth')<=width,(width,t)
        assert await A.locator('button,select').evaluate_all('xs=>xs.every(x=>{let r=x.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1})'),(width,t,'controls')
        tx=await A.inner_text('main');assert 'undefined' not in tx and 'NaN' not in tx,(t,tx[:300])
      if width in (320,768):await A.screenshot(path=f'/tmp/st_admin_{width}.png')
    await A.set_viewport_size({'width':390,'height':844});await A.click('[data-tab=over]')
    for d in(1,7,90,365):await A.click(f'[data-days="{d}"]');await A.wait_for_selector('.plot')
    await A.select_option('[data-f=device]','phone');await A.wait_for_selector('.plot');assert 'רק טלפון' in await A.inner_text('.say + p') and 'היו' in await A.inner_text('.say')
    await A.click('[data-do=clear]');assert await A.input_value('[data-f=device]')=='' and not await A.query_selector('[data-do=clear]')
    # מקלדת: החיצים עוברים בין הנקודות בגרף. רענון שומר את הטבלה הפתוחה ואת המקום
    await A.focus('.plot');await A.keyboard.press('ArrowLeft');one=await A.inner_text('.plot + .sr');await A.keyboard.press('ArrowLeft');assert one and one!=await A.inner_text('.plot + .sr')
    await A.click('[data-sum=line]');await A.click('[data-do=load]');await A.wait_for_timeout(600);assert await A.evaluate("document.querySelector('details').open&&document.activeElement.dataset.do==='load'");await A.click('[data-sum=line]')
    calls=0
    async def refreshed(r):
      nonlocal calls
      calls+=1;x=await r.fetch();body=await x.json();body['cur']['visits']=1000+calls;body['at']=f'2027-01-01T14:00:{calls:02d}Z'
      await asyncio.sleep(.3);await r.fulfill(status=200,content_type='application/json',body=json.dumps(body))
    await A.route('**/rpc/stats',refreshed)
    await A.click('[data-do=load]');await A.wait_for_selector('[data-do=load][aria-busy=true]');assert 'מרעננים נתונים' in await A.inner_text('.now')
    await A.click('[data-do=load]');await A.wait_for_function("document.querySelector('.now [role=status]')?.textContent.includes(':02') && !document.querySelector('[data-do=load]')?.hasAttribute('aria-busy')")
    assert calls==2 and '1,002' in await A.inner_text('.kpi'),('refresh did not fetch twice or update the result',calls)
    await A.unroute('**/rpc/stats',refreshed)
    await A.click('[data-line=games]');await A.hover('.plot');assert await A.evaluate('+document.querySelector(".tip").style.opacity')==1
    async with A.expect_download() as d:await A.click('[data-do=csv]')
    assert 'מבקרים' in open(await (await d.value).path(),encoding='utf-8-sig').read();await A.screenshot(path='/tmp/st_admin.png',full_page=True);
    # יציאה בזמן שהנתונים בדרך: התשובה שמגיעה אחריה לא מוצגת
    async def late(r):x=await r.fetch();assert x.status==200;await asyncio.sleep(1);await r.fulfill(response=x)
    await A.route('**/rpc/stats',late);await A.click('[data-do=load]');await A.click('[data-do=out]');await A.wait_for_selector('#ps');await A.wait_for_timeout(1600);assert not await A.query_selector('.kpi');assert await A.locator('#em').count()==0;print('admin ok')
    # הבדיקה שרצה מול האתר החי, כאן מול המסד המדומה: עוברת למנהל-על, נכשלת בכל מצב אחר, והסיסמה לא מודפסת
    async def live(pw,url=U):
      q=await asyncio.create_subprocess_exec(sys.executable,ROOT+'/e2e/live_admin.py',url,env={**os.environ,'ADMIN_PASSWORD':pw},stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.STDOUT);out=(await asyncio.wait_for(q.communicate(),90))[0].decode();assert not pw or pw not in out,'הסיסמה הודפסה';assert '@' not in out and 'Traceback' not in out,out;return q.returncode,out
    c,o=await live('secret-123');assert c==0 and 'עבר' in o,o
    for pw,why in (('','חסר ADMIN_PASSWORD'),('wrong-pass-77','הסיסמה נדחתה')):c,o=await live(pw);assert c==1 and why in o,(c,o)
    seen(admin='nobody@example.com');c,o=await live('secret-123');assert c==1 and 'לא רשום כמנהל-על' in o,(c,o);print('live admin ok')
    print('errors',set(errs));assert not errs;await b.close()
  finally:
    for s in srv:s.terminate()
asyncio.run(main())
