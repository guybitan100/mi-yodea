# חשבון מנהל: חידונים במסד הנתונים ולא בדפדפן, מכשיר שני, ניתוקים ומחיקה. ובנוסף פתיחת השאלה. הרצה: python3 e2e_cloud.py <תיקיית הפרויקט>
import asyncio,subprocess,sys,os,json,urllib.request
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);PORT=3446;U=f'http://localhost:{PORT}/'
def quiz(t,n=2):return {'title':t,'questions':[dict(type='choice',text=f'{t} שאלה {i+1}?',options=['כן','לא','אולי','ככה'],correct=0,seconds=30) for i in range(n)]}
def ctl(**d):return json.load(urllib.request.urlopen(urllib.request.Request(U+'test',json.dumps(d).encode(),{'content-type':'application/json'})))
async def main():
  env={**os.environ,'MI_CLOUD':json.dumps({'url':U[:-1],'key':'sb_publishable_test'})}
  subprocess.run(['node',ROOT+'/build-demo.js','/tmp/cl.html','https://www.quizzo.co.il/'],check=True,env=env) # כתובת המשחק נשארת קבועה גם כשהבדיקה נטענת מ-localhost
  for bad in ({'url':U[:-1],'key':'sb_secret_test'},{'url':'https://x.co/a','key':'sb_publishable_x'}):assert subprocess.run(['node',ROOT+'/build-demo.js','/tmp/cl_bad.html',U],env={**os.environ,'MI_CLOUD':json.dumps(bad)},capture_output=True).returncode!=0
  srv=subprocess.Popen(['node',ROOT+'/e2e/cloud.js',str(PORT),'/tmp/cl.html']);await asyncio.sleep(.7)
  try:
   async with P() as p:
    b=await p.chromium.launch();errs=[]
    async def pg(w=1280,h=720):
      c=await b.new_context(viewport={'width':w,'height':h});await c.add_init_script("window.WebSocket=class{readyState=0;close(){this.readyState=3}send(){}}");x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));return x
    toast=lambda x,t:x.wait_for_selector(f'#toast.on:has-text("{t}")',timeout=9000)
    async def titles(x):return [t.split('\n')[0].strip() for t in await x.locator('.quiz>button:first-child>span').all_inner_texts()]
    async def paste(x,q):await x.click('[data-do=paste]');await x.fill('#js',json.dumps(q));await x.click('form .go');await x.wait_for_selector(f'.quiz:has-text("{q["title"]}")')
    async def sign(x,mail,pw,new=False):
      await x.click('[data-do=account]')
      if new:await x.click('[data-do=joining]')
      await x.fill('#em',mail);await x.fill('#ps',pw);await x.click('form .go')
    local=lambda x:x.evaluate('JSON.parse(localStorage["mi:quizzes"]||"[]").length')
    A=await pg();await A.goto(U);await A.click('[data-do=setup]');await A.wait_for_selector('text=רק בדפדפן הזה');await paste(A,quiz('ישן א'));await paste(A,quiz('ישן ב'));assert await local(A)==2;await A.screenshot(path='/tmp/cl_out.png')
    # פתיחת חשבון: מה שהיה בדפדפן עובר, באותו סדר
    await sign(A,'a@test.co','secret-123',True);await toast(A,'2 חידונים עברו');assert await titles(A)==['ישן ב','ישן א'];assert await local(A)==0;assert [r['title'] for r in ctl()['rows']]==['ישן א','ישן ב']
    await A.evaluate('()=>{navigator.share=async d=>{window.shared=d.url}}');await A.click('[data-do=where][data-v=dare]');await A.click('[data-do=open]');await A.wait_for_function('window.shared');assert (await A.evaluate('shared')).startswith('https://www.quizzo.co.il/#'),'הקישור אינו מפנה לכתובת המשחק';await A.click('[data-do=where][data-v=room]')
    await paste(A,quiz('בענן'));assert await local(A)==0;assert 'secret-123' not in await A.evaluate('JSON.stringify(localStorage)');await A.screenshot(path='/tmp/cl_in.png');print('moved')
    # מכשיר שני. כפתור הפרטיות גדול מספיק לאצבע, ומסך הכניסה קורא למארחים בשם שבמסך הבית
    B=await pg(390,844);await B.goto(U);r=await B.locator('.foot [data-do=privacy]').bounding_box();assert r['height']>=44 and r['width']>=44,r;await B.click('[data-do=setup]');await B.click('[data-do=account]');t=await B.inner_text('form[data-form=account]');assert 'החשבון למארחים בלבד' in t and 'מנהלים' not in t,t;await B.click('[data-do=setup]');await sign(B,'a@test.co','wrong-pass');await toast(B,'לא נכונים');await B.screenshot(path='/tmp/cl_form.png');await B.fill('#ps','secret-123');await B.click('form .go');await B.wait_for_selector('.quiz:has-text("בענן")');assert await titles(B)==['בענן','ישן ב','ישן א'];assert await B.evaluate('document.documentElement.scrollWidth')<=390;await B.screenshot(path='/tmp/cl_phone.png')
    await B.click('.quiz:has-text("בענן") [data-do=edit]');await B.fill('#qt','נערך בטלפון');await B.click('[data-do=save]');await toast(B,'נשמר בחשבון')
    await A.click('[data-do=home]');await A.click('[data-do=setup]');await A.wait_for_selector('.quiz:has-text("נערך בטלפון")');assert len(await titles(A))==3;print('two devices')
    # חשבון אחר לא רואה כלום
    C=await pg();await C.goto(U);await C.click('[data-do=setup]');await sign(C,'c@test.co','other-1234',True);await toast(C,'נכנסתם');await C.wait_for_selector('text=כאן יופיעו');assert await titles(C)==[]
    # רענון, והתחברות שפגה מתחדשת לבד
    ctl(expire=True);await A.reload();await A.click('[data-do=setup]');await A.wait_for_selector('.quiz:has-text("נערך בטלפון")')
    # מאגר השאלות מגיע מהמסד. מה שלא תקין לא נכנס. כשהמסד לא זמין יש את העותק שבדף
    bank=lambda x:x.inner_text('details:has-text("השאלות בבחירה הזאת") summary')
    await A.click('[data-do=subject][data-v=math]');await A.click('[data-do=grade][data-i="1"]');await A.wait_for_selector('summary:has-text("(2)")');await A.click('details:has-text("השאלות בבחירה הזאת") summary');await A.wait_for_selector('.qrow:has-text("שאלה מהמסד 1")');assert 'פגומה' not in await A.inner_text('body')
    await A.click('[data-do=grade][data-i="2"]');assert await A.locator('.qrow:has-text("איזה מספר שונה לפי זוגיות?")').count()==1
    # גם כשבמסד נשארה שאלה ישנה בנושא, האתר מציג רק את השאלות החזותיות העדכניות.
    await A.click('[data-do=setup]');await A.click('[data-do=subject][data-v=odd]')
    for grade in range(1,7):
      await A.click(f'[data-do=grade][data-i="{grade}"]')
      assert await A.locator('.qrow').count()==105 and '10 שאלות' in await A.inner_text('[data-do=compose]')
      assert 'איזה מספר שונה לפי זוגיות?' not in await A.inner_text('body')
    # נושאים חדשים שעוד לא יובאו למסד מגיעים מהאתר
    for sub in('geography','geometry'):
      await A.click('[data-do=setup]');await A.click(f'[data-do=subject][data-v={sub}]');await A.click('[data-do=grade][data-i="1"]');assert await A.locator('.qrow').count()==16,sub
    # כשהשאלות החדשות כבר במסד, הוא הקובע: שאלה שהוסתרה בו לא מופיעה באתר
    ctl(odd=True);O=await pg();await O.goto(U);await O.click('[data-do=setup]');await O.click('[data-do=subject][data-v=odd]');await O.click('[data-do=grade][data-i="1"]');await O.wait_for_function("document.querySelectorAll('.qrow').length===104")
    for g in('2','6'):await O.click(f'[data-do=grade][data-i="{g}"]');assert await O.locator('.qrow').count()==105,g # רמות שעוד לא במסד מגיעות מהאתר
    await O.click('[data-do=setup]');await O.click('[data-do=subject][data-v=math]');await O.click('[data-do=grade][data-i="2"]');assert await O.locator('.qrow:has-text("לפי זוגיות")').count()==1
    await O.click('[data-do=setup]');await O.click('[data-do=subject][data-v=media]');await O.select_option('#sh','בני מצווה');await O.wait_for_function("document.querySelectorAll('.qrow').length===100")
    ctl(odd=False);await O.close();print('odd and new media from database')
    # תקלה בשירות: הודעה וניסיון נוסף, ולא רשימה ריקה שנראית כאילו הכול נמחק
    ctl(down=True);await A.reload();await A.click('[data-do=setup]');await A.wait_for_selector('.acct:has-text("לא זמין")');await A.click('[data-do=subject][data-v=math]');await A.click('[data-do=grade][data-i="1"]');assert '(30)' in await bank(A),await bank(A);await A.click('[data-do=setup]');assert not await A.query_selector('text=כאן יופיעו');ctl(down=False);await A.click('[data-do=reload]');await A.wait_for_selector('.quiz:has-text("ישן א")');print('outage')
    # התחברות שבוטלה באמצע עריכה: אחרי כניסה חוזרים לאותו חידון
    await A.click('.quiz:has-text("ישן א") [data-do=edit]');await A.fill('#qt','לא הלך לאיבוד');ctl(kill=True);await A.click('[data-do=save]');await A.wait_for_selector('#em');await A.fill('#em','a@test.co');await A.fill('#ps','secret-123');await A.click('form .go');await A.wait_for_selector('#qt');assert await A.input_value('#qt')=='לא הלך לאיבוד';await A.click('[data-do=save]');await toast(A,'נשמר בחשבון');assert 'ישן א' not in await titles(A) and len(await titles(A))==3;print('expired while editing')
    # מחיקה, יציאה, ומחיקת חשבון
    n=len(ctl()['rows']);await A.dblclick('.quiz:has-text("ישן ב") [data-do=drop]');await toast(A,'נמחק');assert len(ctl()['rows'])==n-1
    await A.click('[data-do=account]');await A.screenshot(path='/tmp/cl_me.png');await A.click('[data-do=signOut]');await A.wait_for_selector('text=רק בדפדפן הזה');assert await titles(A)==[]
    await sign(A,'a@test.co','secret-123');await A.wait_for_selector('.quiz:has-text("נערך בטלפון")');await A.click('[data-do=account]');await A.dblclick('[data-do=deleteMe]');await toast(A,'החשבון נמחק');d=ctl();assert d['users']==['c@test.co'] and d['rows']==[];print('deleted')
    # התחברות שבוטלה מבחוץ: מחיקה לא מעמידה פנים שהצליחה, וכלום לא נשאר בדפדפן לחשבון הבא
    E=await pg();await E.goto(U);await E.click('[data-do=setup]');await sign(E,'e@test.co','secret-123',True);await toast(E,'נכנסתם')
    for t in ('פרטי 1','פרטי 2','פרטי 3'):await paste(E,quiz(t))
    ctl(kill=True);await E.dblclick('.quiz:has-text("פרטי 1") [data-do=drop]');await toast(E,'להיכנס שוב');await E.wait_for_selector('#em');assert await local(E)==0;await E.click('[data-do=setup]');await E.wait_for_selector('text=רק בדפדפן הזה');assert await titles(E)==[]
    await sign(E,'f@test.co','secret-123',True);await toast(E,'נכנסתם לחשבון');assert await titles(E)==[];d=ctl()['rows'];assert sorted(r['title'] for r in d)==['פרטי 1','פרטי 2','פרטי 3'] and len({r['owner'] for r in d})==1;print('revoked')
    # החלפת חשבון בלשונית אחרת בזמן עריכה: החידון לא עובר לחשבון החדש
    await E.click('[data-do=account]');await E.click('[data-do=signOut]');await sign(E,'e@test.co','secret-123');await E.wait_for_selector('.quiz:has-text("פרטי 2")');await E.click('.quiz:has-text("פרטי 2") [data-do=edit]');await E.fill('#qt','סוד של e')
    T=await E.context.new_page();await T.goto(U);await T.click('[data-do=setup]');await T.wait_for_selector('.quiz:has-text("פרטי 3")');await T.click('[data-do=account]');await T.click('[data-do=signOut]');await T.wait_for_selector('text=רק בדפדפן הזה');assert await E.input_value('#qt')=='סוד של e'
    await sign(T,'f@test.co','secret-123');await toast(T,'נכנסתם');await toast(E,'החשבון הוחלף');assert await titles(E)==[] and not await E.query_selector('[data-do=resume]') and not await T.query_selector('[data-do=resume]');d=ctl()['rows'];assert len(d)==3 and len({r['owner'] for r in d})==1,d;await T.close();print('switched')
    # העברה חלקית: אחד שלא נכנס לא עוצר את האחרים, והמסך אומר שהוא עדיין בדפדפן
    G=await pg();await G.goto(U);await G.click('[data-do=setup]')
    for t in ('קטן 1','ענק','קטן 2'):await paste(G,quiz(t))
    ctl(refuse='ענק');await sign(G,'g@test.co','secret-123',True);await toast(G,'החשבון מלא');assert await titles(G)==['קטן 2','קטן 1'] and await local(G)==1;await G.reload();await G.click('[data-do=setup]');await G.wait_for_selector('text=חידון אחד נמצא עדיין רק בדפדפן');ctl(refuse='');await G.click('[data-do=moveIn]');await toast(G,'חידון אחד עבר');assert len(await titles(G))==3 and await local(G)==0;print('partial move')
    # יציאה בלשונית אחרת כשהשמירה או השחזור עוד בדרך: כלום לא נכתב לדפדפן ולא לחשבון אחר
    async def leave(x,mail=None):
      T=await x.context.new_page();await T.goto(U);await T.click('[data-do=setup]');await T.click('[data-do=account]');await T.click('[data-do=signOut]');await T.wait_for_selector('text=רק בדפדפן הזה')
      if mail:await sign(T,mail,'secret-123',True);await toast(T,'נכנסתם')
      await T.close()
    ctl(slow=2500);await G.click('[data-do=paste]');await G.fill('#js',json.dumps(quiz('באמצע שמירה')));await G.click('form .go');await asyncio.sleep(.3);await leave(G);await toast(G,'השתנה');assert await local(G)==0;await G.goto(U);await G.click('[data-do=setup]');await G.wait_for_selector('text=רק בדפדפן הזה');assert await titles(G)==[]
    ctl(slow=0);await sign(G,'g@test.co','secret-123');await G.wait_for_selector('.quiz:has-text("ענק")')
    with open('/tmp/cl_restore.json','w',encoding='utf8') as h:h.write(json.dumps({'app':'mi-yodea','v':1,'quizzes':[quiz(f'שחזור {i}') for i in range(4)]}))
    ctl(slow=1500);await G.set_input_files('[data-restore]','/tmp/cl_restore.json');await asyncio.sleep(1);await leave(G,'h@test.co');await asyncio.sleep(3);ctl(slow=0);d=ctl()['rows'];own=[r['owner'] for r in d if r['title']=='ענק'];assert {r['owner'] for r in d if r['title'].startswith('שחזור')}<=set(own),d;assert await local(G)==0;print('left in the middle')
    # פתיחת שאלה: השאלה לבד, ואז התשובות באותו מסך. השאלה לא זזה ולא נבנית מחדש
    for D,w in ((A,1280),(B,390)):
      if w==390:await D.reload();await D.click('[data-do=setup]');await D.wait_for_selector('text=רק בדפדפן הזה')
      await D.wait_for_selector('.quizzes');await paste(D,quiz('פתיחה'));await D.uncheck('#o-approve');await D.click('[data-do=bots]');await D.wait_for_selector('.bar.host')
      await D.evaluate('''()=>{window.seen=[];const f=()=>{const a=document.querySelector('.show.asking .ask');if(a)seen.push({n:document.querySelectorAll('.show .tile').length,bar:!!document.querySelector('.intro'),y:Math.round(a.getBoundingClientRect().top),same:(window.first??=a)===a,t:performance.now()});requestAnimationFrame(f)};f()}''')
      await D.wait_for_selector('[data-do=next]:not([disabled])');await D.click('[data-do=next]');await D.wait_for_selector('.intro');await asyncio.sleep(.9);assert not await D.query_selector('.show .tile');await D.screenshot(path=f'/tmp/cl_intro{w}.png');await D.wait_for_selector('.show .tile');await asyncio.sleep(.6);await D.screenshot(path=f'/tmp/cl_tiles{w}.png')
      s=await D.evaluate('seen');alone=[x for x in s if not x['n']];both=[x for x in s if x['n']];assert both and all(x['bar'] for x in alone) and not any(x['bar'] for x in both);assert all(x['same'] for x in s),('השאלה נבנתה מחדש',w,[(i,x) for i,x in enumerate(s) if not x['same']][:2],s[0],len(s))
      still=[x['y'] for x in s if x['t']>s[0]['t']+600];assert max(still)-min(still)<=1,('השאלה זזה',min(still),max(still));gap=both[0]['t']-alone[0]['t'];assert 1500<gap<3500,gap
      await D.dblclick('[data-do=end]');await D.dblclick('[data-do=close]') if await D.query_selector('[data-do=close]') else None
    print('errors',set(errs));assert not errs
    await b.close()
  finally:srv.terminate()
asyncio.run(main())
