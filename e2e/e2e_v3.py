# גרסה 3: ממציאים תשובה, שאלה פתוחה, סימון על תמונה, מסך אחד ואתגר בקישור. הרצה: python3 e2e_v3.py <תיקיית הפרויקט>
import asyncio,subprocess,os,sys,json,base64,io
from playwright.async_api import async_playwright as P
from PIL import Image
ROOT=os.path.abspath(sys.argv[1]);U='http://localhost:3334/'
buf=io.BytesIO();Image.new('RGB',(600,360),(120,180,220)).save(buf,'JPEG');IMG='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()
QS=[dict(type='typed',text='מהי בירת פרו?',options=['לימה'],seconds=60),dict(type='choice',text='כמה רגליים לעכביש?',options=['8','6','10','12'],correct=0,seconds=60),dict(type='open',text='שם מצחיק לחתול',seconds=60),dict(type='pin',text='איפה המרכז?',image=IMG,correct={'x':.5,'y':.5},r=.1,ratio=.6,seconds=60)]
async def main():
  subprocess.run(['node',ROOT+'/build-demo.js','/tmp/v3.html',U],check=True)
  srv=subprocess.Popen(['node',ROOT+'/e2e/broker.js','3334','/tmp/v3.html'],stdout=subprocess.DEVNULL);await asyncio.sleep(1);errs=[]
  try:
   async with P() as p:
    b=await p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});await c.add_init_script("window.MI_BROKER='ws://localhost:3334/peerjs';window.MI_ICE={iceServers:[]};window.shared=[];navigator.share=async d=>{shared.push(d)}");x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and errs.append(m.text));return x
    async def wide(x):assert await x.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'גלישה לרוחב'
    H=await pg(1280,720);await H.goto(U);await H.click('[data-do=setup]')
    async def load(title,qs):
      await H.click('[data-do=paste]');await H.fill('#js',json.dumps({'title':title,'questions':qs}));await H.click('form .go');await H.wait_for_selector('text=איפה משחקים?')
    await load('גרסה 3',QS)
    assert await H.evaluate('(o=>o.pace==="fast"&&o.time===0)(JSON.parse(localStorage["mi:opts"]))'),'ברירת המחדל אינה על זמן'
    await H.click('[data-do=pace][data-v=calm]');await H.click('[data-do=mode][data-v=bluff]');await H.uncheck('#o-approve');assert not await H.query_selector('[data-do=teams]');await H.screenshot(path='/tmp/w_setup.png',full_page=True)
    await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big');ks=[]
    for i in range(3):
      k=await pg(360,740);await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i}');await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    await ks[1].evaluate("h=>{location.hash=h}",'j=AAAA');await ks[1].wait_for_selector('#toast:has-text("באמצע משחק")');assert await ks[1].query_selector('text=אתם בפנים')
    # שאלה 1: ממציאים
    await H.click('[data-do=next]');await ks[0].wait_for_selector('#ta',timeout=9000)
    await ks[0].fill('#ta','לימה');await ks[0].click('form .go');await ks[0].wait_for_selector('#toast:has-text("האמיתית")')
    for k,t in zip(ks,['קוסקו','בוגוטה','סנטיאגו']):await k.fill('#ta',t);await k.click('form .go');await k.wait_for_selector('.tile' if k is ks[-1] else 'text=נשמר.')
    await ks[0].wait_for_selector('.tile',timeout=9000);await asyncio.sleep(.4)
    for x in (H,*ks):assert 'המציאו:' not in await x.inner_text('#app')
    assert await ks[0].is_disabled('.tile:has-text("קוסקו")');await H.screenshot(path='/tmp/w_pick.png');await ks[0].screenshot(path='/tmp/w_kpick.png')
    await ks[0].click('.tile:has-text("לימה")');await ks[1].click('.tile:has-text("קוסקו")');await ks[2].click('.tile:has-text("קוסקו")')
    await H.wait_for_selector('.tile .n',timeout=9000);await asyncio.sleep(.9);await H.screenshot(path='/tmp/w_reveal.png');await ks[0].screenshot(path='/tmp/w_kreveal.png')
    assert '2000' in await ks[0].inner_text('.score') and 'המציאו: רימון' in await H.inner_text('#app');print('bluff ok')
    # שאלה 2: בלי המצאות, ורענון של המארח
    await H.click('[data-do=next]');await ks[0].wait_for_selector('#ta',timeout=9000);await asyncio.sleep(1);await H.reload();await H.wait_for_selector('text=כמה רגליים');await ks[0].wait_for_selector('.intro',timeout=20000);await ks[0].wait_for_selector('#ta',timeout=20000)
    await ks[0].fill('#ta','6');await ks[0].click('form .go');await ks[0].wait_for_selector('text=נשמר.');await asyncio.sleep(.8);await H.click('[data-do=next]');await ks[1].wait_for_selector('.tile',timeout=9000);assert await ks[1].locator('.tile').count()>=4
    await ks[1].click('.tile:has-text("8")');await asyncio.sleep(.8);await H.click('[data-do=next]');await H.wait_for_selector('.tile .n');print('reload in writing ok')
    # שאלה 3: פתוחה, הצבעה והסרה
    await H.click('[data-do=next]');await ks[0].wait_for_selector('#ta',timeout=9000)
    for k,t in zip(ks,['שמנת','<img src=x onerror=alert(1)>','לא יפה']):await k.fill('#ta',t);await k.click('form .go');await k.wait_for_selector('.tile' if k is ks[-1] else 'text=נשמר.')
    await H.wait_for_selector('.tile .drop',timeout=9000);await H.click('.tile:has-text("לא יפה") .drop');await asyncio.sleep(.4)
    for x in (H,*ks):assert 'לא יפה' not in await x.inner_text('#app');assert not await x.query_selector('.tile img')
    await H.screenshot(path='/tmp/w_vote.png');await ks[1].click('.tile:has-text("שמנת")');await ks[2].click('.tile:has-text("שמנת")');await ks[0].click('.tile:has-text("onerror")');await H.wait_for_selector('.tile .n',timeout=9000);await asyncio.sleep(.6);await ks[0].screenshot(path='/tmp/w_kvote.png');assert '2 קולות' in await ks[0].inner_text('#app');print('open ok')
    # שאלה 4: סימון
    await H.click('[data-do=next]');await ks[0].wait_for_selector('button.pinpic',timeout=9000);await asyncio.sleep(.5)
    box=await ks[0].locator('.pinpic img').bounding_box();assert box['width']>250;await ks[0].mouse.click(box['x']+box['width']*.52,box['y']+box['height']*.5);await ks[0].wait_for_selector('.aim');await ks[0].screenshot(path='/tmp/w_kpin.png')
    await ks[1].locator('.pinpic').click(position={'x':10,'y':10});await ks[2].focus('.pinpic');await ks[2].keyboard.press('ArrowUp');await ks[2].wait_for_selector('.aim')
    await H.wait_for_selector('.spot',timeout=9000);await asyncio.sleep(.6);await H.screenshot(path='/tmp/w_pin.png');assert await H.locator('.dot').count()==3;assert 'נכון!' in await ks[0].inner_text('#app') and 'נכון!' in await ks[2].inner_text('#app') and 'נכון!' not in await ks[1].inner_text('#app')
    for x in (H,*ks):await wide(x)
    await H.click('[data-do=next]');await H.wait_for_selector('.podium');await H.dblclick('[data-do=close]');print('pin ok')
    # מסך אחד
    SAVED='''()=>new Promise(ok=>{const r=indexedDB.open('mi-yodea',1);r.onsuccess=()=>{const g=r.result.transaction('kv').objectStore('kv').get('couch');g.onsuccess=()=>{r.result.close();ok(!!g.result?.won&&g.result.open===1)}}})''' # השמירה לדיסק אסינכרונית
    Q2=[dict(type='choice',text='שתיים ועוד שתיים?',options=['4','3','5'],correct=0,points=2),dict(type='typed',text='בירת צרפת?',options=['פריז']),QS[3],dict(type='order',text='סדרו',options=['1','2','3']),dict(type='open',text='לא נכנס')]
    await load('מסך אחד',Q2);await H.click('[data-do=where][data-v=couch]');await H.click('[data-do=couchN][data-v="3"]');await H.fill('#cn0','<b>סבא</b>');await H.screenshot(path='/tmp/w_couchset.png',full_page=True);await H.click('[data-do=open]');await H.wait_for_selector('.grid');assert await H.locator('.grid button').count()==4;await H.screenshot(path='/tmp/w_board.png')
    await H.click('.grid button >> nth=0');await H.click('.tile:has-text("3")');await H.click('.tile:has-text("4")');await H.wait_for_selector('text=התמרים קיבלו 1000');await asyncio.sleep(.4);await H.screenshot(path='/tmp/w_couchq.png');await H.click('[data-do=couchNext]')
    await H.click('.grid button >> nth=1');await H.click('[data-do=couchShow]');await H.click('[data-do=couchYes]');await H.wait_for_selector('text=התמרים קיבלו 1000');await H.wait_for_function(SAVED);await H.reload();await H.click('[data-do=setup]');await H.click('[data-do=couchBack]');await H.wait_for_selector('text=פריז');await H.click('[data-do=couchNext]')
    await H.click('.grid button >> nth=2');await H.click('[data-do=couchShow]');await H.wait_for_selector('.spot');await H.click('[data-do=couchNo]');await H.click('[data-do=couchNext]');await H.click('.grid button >> nth=3');await H.click('[data-do=couchShow]');await H.click('[data-do=couchYes]');await H.click('[data-do=couchNext]');await H.wait_for_selector('text=התמרים ניצחו!');await asyncio.sleep(.5);await H.screenshot(path='/tmp/w_couchend.png')
    await H.click('[data-do=couchAgain]')
    for _ in range(3): # סדר לא מוצג פתור
      await H.click('.grid button >> nth=3');assert (await H.locator('.tiles').inner_text()).split()!=['1','2','3'];await H.click('[data-do=couchShow]');await H.click('[data-do=couchYes]');await H.click('[data-do=couchNext]');await H.click('[data-do=couchEnd]');await H.dblclick('[data-do=couchDrop]');await H.click('[data-do=open]')
    await H.click('.grid button >> nth=0');await H.click('[data-do=couchEnd]');await H.click('[data-do=where][data-v=room]');await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איפה משחקים?');await H.reload();await H.click('[data-do=setup]');await H.wait_for_selector('[data-do=couchBack]');await H.dblclick('[data-do=couchDrop]');print('couch ok')
    # אתגר בקישור, דרך שלושה אנשים
    Q3=[dict(type='choice',text='א?',options=['כן','לא'],correct=0,explain='ככה'),dict(type='typed',text='כתבו שלום',options=['שלום']),dict(type='multi',text='זוגיים',options=['2','3','4'],correct=[0,2]),dict(type='order',text='סדרו',options=['ראשון','שני']),dict(type='number',text='כמה זה 5+5',correct=10),dict(type='poll',text='דעה',options=['x','y']),QS[3]]
    await load('אתגר',Q3);await H.click('[data-do=where][data-v=dare]');await H.click('[data-do=open]');await H.wait_for_function('shared.length===1');url=(await H.evaluate('shared[0].url'));assert '#d=' in url and len(url)<1500
    async def play(url,name,good):
      k=await pg(360,740);await k.goto(url);await k.wait_for_selector('text=קיבלתם אתגר');await k.screenshot(path=f'/tmp/w_dare{good}.png');await k.fill('#nm',name);await k.click('form .go')
      await k.click(f'.tile >> nth={0 if good else 1}');await k.wait_for_selector('[data-do=dareNext]');await asyncio.sleep(.3);await k.screenshot(path='/tmp/w_dareq.png');await k.click('[data-do=dareNext]')
      await k.fill('#ta','שלום' if good else 'ביי');await k.click('form .go');await k.click('[data-do=dareNext]')
      await k.click('.tile >> nth=0');await k.click('.tile:has-text("4")');await k.click('[data-do=sendMulti]');await k.click('[data-do=dareNext]')
      for _ in range(2):await k.click('[data-do=put] >> nth=0')
      await k.click('[data-do=dareNext]');await k.fill('#ta','10');await k.click('form .go');await k.click('[data-do=dareNext]');await k.click('.tile >> nth=0');await k.click('[data-do=dareNext]')
      await k.wait_for_selector('[data-do=dareShare]');await wide(k);await asyncio.sleep(.6);assert await k.locator('.rank .me').count()==1;await k.screenshot(path=f'/tmp/w_dareend{good}.png');await k.click('[data-do=dareShare]');await k.wait_for_function('shared.length===1');return k,await k.evaluate('shared[0]')
    k,s=await play(url,'סבתא',0);k2,s2=await play(s['url'],'נועה',1);t=await k2.inner_text('#app');assert 'סבתא' in t and 'נועה' in t and 'ניצחתם' in t,t
    assert 'מתוך 5' in s2['text'],s2;await k2.reload();await k2.wait_for_selector('text=קיבלתם אתגר')
    await k2.fill('#nm','נועה');await k2.click('form .go');await k2.wait_for_selector('.tile');await k2.evaluate("h=>{location.hash=h}",url.split('#')[1]);await k2.wait_for_selector('text=קיבלתם אתגר');assert '#d=' in k2.url
    bad=await pg(360,740);await bad.goto(U+'#d=AAAA');await bad.wait_for_selector('#toast:has-text("הקישור לאתגר")');evil=base64.urlsafe_b64encode(json.dumps({'t':'<img src=x onerror=alert(1)>','q':[dict(type='choice',text='<script>1</script>',options=['a','b'],correct=0)],'s':[{'n':'<b>','f':0,'s':1},{'n':'טוב','f':99,'s':1},{'n':'תקין','f':0,'s':1}]}).encode()).decode().rstrip('=');await bad.goto('about:blank');await bad.goto(U+'#j='+evil);await bad.wait_for_selector('text=קיבלתם אתגר');assert await bad.locator('.rank div').count()==1 and not await bad.query_selector('#app img');print('dare ok')
    # אותו דפדפן מארח וגם משחק. כל לשונית חוזרת לתפקיד שלה
    await H.click('[data-do=where][data-v=room]');await H.uncheck('#o-approve');await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big');T=await H.context.new_page();await T.set_viewport_size({'width':360,'height':740});await T.goto(U+'#'+pin);await T.click('.pick button >> nth=2');await T.click('text=זה אני');await T.wait_for_selector('text=אתם בפנים')
    await H.reload();await H.wait_for_selector('text=1 במשחק',timeout=20000);assert await H.inner_text('.gate .big')==pin;await T.reload();await T.wait_for_selector('text=אתם בפנים',timeout=20000);await H.click('[data-do=next]');await T.wait_for_selector('#ta',timeout=20000)
    await H.click('[data-do=end]');await asyncio.sleep(.4);assert not await H.query_selector('[data-do=again]');await H.click('[data-do=end]');await H.wait_for_selector('[data-do=again]');await H.dblclick('[data-do=close]');await T.close();print('one browser ok')
    # זמן לכל שאלה, עצירה, תוספת וספירה לאחורה שנגמרת לבד
    await load('שעון',[dict(type='choice',text='ש'+str(i),options=['כן','לא'],correct=0) for i in range(3)]);await H.click('[data-do=where][data-v=room]');await H.click('[data-do=mode][data-v=classic]');await H.click('[data-do=times]');await H.fill('#tset0','9');await H.click('.times [data-by="1"] >> nth=1');assert await H.input_value('#tset1')=='25';await H.fill('#tset2','99999');await H.keyboard.press('Tab');assert await H.input_value('#tset2')=='600';await H.fill('#tset2','300');await wide(H)
    await H.reload();await H.click('[data-do=setup]');await H.click('.quiz:has-text("שעון") button >> nth=0');await H.click('[data-do=times]') if not await H.query_selector('#tset0') else None;assert [await H.input_value(f'#tset{i}') for i in range(3)]==['9','25','300']
    await H.uncheck('#o-approve');await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big');T=await pg(360,740);await T.goto(U+'#'+pin);await T.click('text=זה אני');await T.wait_for_selector('text=אתם בפנים')
    await H.click('[data-do=next]');await H.wait_for_selector('.ring',timeout=9000);await asyncio.sleep(1.2);await H.click('[data-do=pause]');await T.wait_for_selector('text=המארח עצר את השעון');a=await H.inner_text('.ring b');assert a==await T.inner_text('[data-secs]') and int(a) in (7,8,9),a
    await asyncio.sleep(2.5);assert await H.inner_text('.ring b')==a;await T.click('.tile >> nth=0');await T.wait_for_selector('#toast:has-text("השעון עצור")');await H.screenshot(path='/tmp/w_held.png');await H.click('[data-do=plus]');await asyncio.sleep(.5);assert await H.evaluate('document.activeElement===document.body');assert int(await H.inner_text('.ring b'))==int(a)+10
    await H.click('[data-do=pause]');await H.wait_for_function("document.body.classList.contains('lasts')",timeout=30000);await H.wait_for_function("document.querySelector('.ring b')?.textContent==='2'");await H.screenshot(path='/tmp/w_last.png');await T.screenshot(path='/tmp/w_klast.png');await H.wait_for_selector('.tile .n',timeout=9000);assert not await H.evaluate("document.body.classList.contains('lasts')")
    await H.click('[data-do=next]');await H.click('[data-do=next]') if await H.query_selector('.board') else None;await H.wait_for_selector('.ring',timeout=9000);assert int(await H.inner_text('.ring b')) in (24,25);await asyncio.sleep(.8);await H.click('[data-do=next]');await H.click('[data-do=next]');await H.wait_for_selector('.ring',timeout=9000);assert (await H.inner_text('.ring b')) in ('5:00','4:59');await wide(H);await wide(T)
    await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await T.close()
    # מסך אחד על זמן: כשנגמר הזמן התור עובר
    await H.click('.quiz:has-text("שעון") button >> nth=0');await H.fill('#tset0','5');await H.click('[data-do=where][data-v=couch]');await H.click('[data-do=couchN][data-v="2"]');await H.click('[data-do=open]');await H.click('.grid button >> nth=0');await H.wait_for_selector('.ring');await H.wait_for_selector('text=על חצי ניקוד',timeout=9000);await H.click('[data-do=pause]');a=await H.inner_text('.ring b');await asyncio.sleep(1.5);assert a==await H.inner_text('.ring b');await H.click('[data-do=couchMore]');await H.click('[data-do=pause]');await H.click('.tile:has-text("כן")');await H.wait_for_selector('text=קיבלו 500');await H.click('[data-do=couchEnd]');await H.dblclick('[data-do=couchDrop]')
    # אתגר על זמן: שאלה שלא נענתה נסגרת לבד
    await H.click('[data-do=where][data-v=dare]');await H.evaluate('shared.length=0');await H.click('[data-do=open]');await H.wait_for_function('shared.length===1');T=await pg(360,740);await T.goto(await H.evaluate('shared[0].url'));await T.wait_for_selector('text=על זמן');await T.fill('#nm','שמואל');await T.click('form .go');await T.wait_for_selector('.clock');await T.wait_for_selector('[data-do=dareNext]',timeout=9000);await T.close();print('timer ok')
    # עורך: שאלה פתוחה וסימון
    await H.click('[data-do=create]');await H.click('[data-do=kind][data-v=pin]');await H.fill('#qt','עורך');await H.fill('#tx0','איפה?');await H.click('[data-do=save]');await H.wait_for_selector('#toast:has-text("תמונה")')
    await H.set_input_files('[data-img]',files=[{'name':'a.jpg','mimeType':'image/jpeg','buffer':buf.getvalue()}]);await H.wait_for_selector('button.pinpic');await H.click('[data-do=save]');await H.wait_for_selector('#toast:has-text("סמנו")')
    await H.locator('.pinpic').click(position={'x':60,'y':60});await H.wait_for_selector('.spot');await H.screenshot(path='/tmp/w_edit.png');await H.click('[data-do=add]');await H.select_option('#ty1','open');await H.fill('#tx1','שם לכלב?');assert not await H.is_visible('.canvas .tiles');await H.click('[data-do=save]');await H.wait_for_selector('text=החידון נשמר');print('editor ok')
    # מול המחשב
    await H.click('[data-do=where][data-v=room]');await H.click('[data-do=mode][data-v=bluff]');await H.click('.quiz:has-text("גרסה 3") button >> nth=0');await H.click('[data-do=bots]');await H.wait_for_selector('text=3 במשחק',timeout=9000);await H.click('[data-do=approveAll]') if await H.query_selector('[data-do=approveAll]') else None;await H.click('[data-do=next]');await H.wait_for_selector('.tile .n',timeout=40000);print('bots ok');print('errors',set(errs))
  finally:srv.terminate()
asyncio.run(main())
