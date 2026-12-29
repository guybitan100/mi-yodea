# גיבוי ושחזור של החידונים, באתר ובשרת ביתי, ובחירת פרשה. הרצה: python3 e2e_backup.py <תיקיית הפרויקט>
import asyncio,subprocess,sys,os,json,shutil,time,urllib.request
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);PORT=3444;U=f'http://localhost:{PORT}/';DATA='/tmp/bk_data'
IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
def q(text,**more):return dict(type='choice',text=text,options=['כן','לא'],correct=0,**more)
QUIZZES=[{'title':'ראשון','questions':[q('עם תמונה',image=IMG),q('בלי תמונה')]},{'title':'שני','questions':[dict(type='typed',text='בירת צרפת?',options=['פריז'])]},{'title':'שלישי','questions':[q('עוד אחת')]}]
def up():
  try:urllib.request.urlopen(U,timeout=1);return True
  except Exception:return False
def serve(cmd,**kw):
  assert not up(),f'פורט {PORT} תפוס'
  s=subprocess.Popen(cmd,stdout=subprocess.DEVNULL,**kw)
  for _ in range(100):
    if s.poll() is not None:break
    if up():return s
    time.sleep(.1)
  stop(s);raise RuntimeError('השרת לא עלה')
def stop(s):
  s.terminate()
  try:s.wait(5)
  except subprocess.TimeoutExpired:s.kill();s.wait()
def put(name,text):
  f='/tmp/bk_'+name
  with open(f,'w',encoding='utf8') as h:h.write(text)
  return f
# הבדיקה הזאת לא פותחת חדרים, ולכן החיבור המוקדם לשירות ההיכרות לא יוצא לרשת
QUIET="window.WebSocket=class{readyState=0;close(){this.readyState=3}send(){}}"
async def main():
  errs=[]
  async with P() as p:
    b=await p.chromium.launch()
    async def page(w=1280,h=720):
      c=await b.new_context(viewport={'width':w,'height':h},accept_downloads=True);await c.add_init_script(QUIET);x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and errs.append(m.text));return x
    async def toast(H,text):
      await H.wait_for_selector(f'#toast.on:has-text("{text}")',timeout=15000);t=await H.inner_text('#toast');await H.evaluate("document.getElementById('toast').textContent=''");return t
    async def titles(H):return [t.split('\n')[0].strip() for t in await H.locator('.quiz>button:first-child>span').all_inner_texts()]
    async def paste(H,quiz):
      await H.click('[data-do=paste]');await H.fill('#js',json.dumps(quiz));await H.click('form .go');await H.wait_for_selector(f'.quiz:has-text("{quiz["title"]}")')
    async def download(H):
      async with H.expect_download() as d:await H.click('[data-do=backup]')
      d=await d.value;name=d.suggested_filename;assert name.startswith('Quizzo - גיבוי ') and name.endswith('.json') and len(name.split()[-1])==15,name
      f='/tmp/bk_backup.json';await d.save_as(f)
      with open(f,encoding='utf8') as h:j=json.load(h)
      assert j['app']=='mi-yodea' and j['v']==1;return f,j
    async def load(H,f,expect):
      async with H.expect_file_chooser() as c:await H.click('[data-do=restore]')
      await (await c.value).set_files(f);return await toast(H,expect)
    async def shots(H,name):
      for w,h in ((390,844),(1280,800)):
        await H.set_viewport_size({'width':w,'height':h});await asyncio.sleep(.4)
        assert await H.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'גלישה לרוחב'
        for s in ('[data-do=backup]','[data-do=restore]','[data-do=paste]','.near'):
          for e in await H.locator(s).all():assert await e.evaluate('e=>e.scrollWidth<=e.clientWidth+1 || !e.clientWidth'),'טקסט חתוך '+s
        await H.screenshot(path=f'/tmp/bk_{name}{w}.png',full_page=True)
    async def parasha(H,name):
      await H.click('[data-do=subject][data-v=parasha]');await H.wait_for_selector('#tp')
      names=await H.locator('#tp option').all_inner_texts();assert len(names)>50 and names[1:4]==['בראשית','נח','לך לך'] and names[-1]=='וזאת הברכה',names
      assert not await H.query_selector('.near');await H.select_option('#tp','לך לך');await H.wait_for_selector('.near')
      await H.click('[data-do=grade][data-i="6"]');assert await H.input_value('#tp')=='לך לך';await H.click('[data-do=grade][data-i="1"]')
      found=await H.locator('.qrow').count();assert found>1,found
      await shots(H,name)
      await H.click('[data-do=compose]');await H.wait_for_selector('.quiz:has-text("פרשת לך לך")')
      small=await H.inner_text('.quiz:has-text("פרשת לך לך") small');assert small!='שאלה אחת',small

    # ---------- באתר: הכול בדפדפן ----------
    subprocess.run(['node',ROOT+'/build-demo.js','/tmp/bk_site.html',U],check=True)
    srv=serve(['node',ROOT+'/e2e/broker.js',str(PORT),'/tmp/bk_site.html'])
    try:
      H=await page();await H.goto(U);await H.click('[data-do=setup]')
      assert await H.query_selector('[data-do=restore]') and not await H.query_selector('[data-do=backup]'),'בלי חידונים אין כפתור גיבוי'
      for quiz in QUIZZES:await paste(H,quiz)
      order=await titles(H);assert order==['שלישי','שני','ראשון'],order
      await shots(H,'setup')
      f,j=await download(H);assert [x['title'] for x in j['quizzes']]==order and j['quizzes'][2]['questions'][0]['image']==IMG and all('id' not in x for x in j['quizzes'])
      await H.evaluate('localStorage.clear()');await H.reload();await H.click('[data-do=setup]');assert await titles(H)==[]
      t=await load(H,f,'שוחזרו');assert 'שוחזרו: 3.' in t and 'קיימים): 0.' in t and 'לא תקינים: 0' in t,t
      assert await titles(H)==order
      saved=await H.evaluate('JSON.parse(localStorage["mi:quizzes"])');assert len({x['id'] for x in saved})==3 and saved[2]['questions'][0]['image']==IMG
      t=await load(H,f,'שוחזרו');assert 'שוחזרו: 0.' in t and 'קיימים): 3.' in t,t;assert await titles(H)==order
      print('site backup and restore ok')
      before=await H.evaluate('localStorage["mi:quizzes"]')
      for name,text in (('corrupt.json','{"app":"mi-yodea","v":1,"quizzes":['),('other.json','{"title":"x","questions":[]}'),('null.json','null'),('v2.json',json.dumps({'app':'mi-yodea','v':2,'quizzes':[]}))):
        await load(H,put(name,text),'זה לא קובץ גיבוי תקין');assert await H.evaluate('localStorage["mi:quizzes"]')==before,name
      await load(H,put('big.json',' '*(200*1024*1024+1)),'200MB');assert await H.evaluate('localStorage["mi:quizzes"]')==before
      mixed={'app':'mi-yodea','v':1,'quizzes':[{'title':'שבור','questions':[]},None,{'title':'חדש','questions':[q('חדשה')]},QUIZZES[1],{'title':'תמונה רעה','questions':[q('x',image='https://x.com/a.png')]}]}
      t=await load(H,put('mixed.json',json.dumps(mixed)),'שוחזרו');assert 'שוחזרו: 1.' in t and 'קיימים): 1.' in t and 'לא תקינים: 3' in t,t;assert await titles(H)==['חדש']+order
      print('bad files ok')
      # אין מקום בדפדפן באמצע: מה שנכנס נשאר, וההודעה אומרת כמה
      await H.evaluate("""()=>{const set=Storage.prototype.setItem,max=JSON.parse(localStorage['mi:quizzes']).length+2;Storage.prototype.setItem=function(k,v){if(k==='mi:quizzes'&&JSON.parse(v).length>max)throw new DOMException('full','QuotaExceededError');return set.call(this,k,v)}}""")
      t=await load(H,put('quota.json',json.dumps({'app':'mi-yodea','v':1,'quizzes':[{'title':f'מכסה {i}','questions':[q('א')]} for i in range(5)]})),'נעצר');assert 'שוחזרו: 2.' in t and 'אין מקום' in t,t
      now=await titles(H);stored=await H.evaluate('JSON.parse(localStorage["mi:quizzes"]).map(x=>x.title)');assert now==stored and len(now)==6,(now,stored)
      print('quota ok')
      # גבול 300 החידונים גם באתר
      await H.reload();await H.click('[data-do=setup]')
      many={'app':'mi-yodea','v':1,'quizzes':[{'title':f'רב {i}','questions':[q('א')]} for i in range(300)]}
      t=await load(H,put('many.json',json.dumps(many)),'שוחזרו');assert 'שוחזרו: 294.' in t and '300' in t and '6 לא שוחזרו' in t,t
      assert await H.evaluate('(l=>l.length===300&&new Set(l.map(x=>x.id)).size===300&&l[0].title==="רב 0")(JSON.parse(localStorage["mi:quizzes"]))')
      await H.evaluate('s=>localStorage["mi:quizzes"]=s',before)
      print('site limit ok')
      await H.reload();await H.click('[data-do=setup]');await parasha(H,'site_parasha');print('site parasha ok')
      # תרגול לבד באתר עם אותה פרשה
      await H.click('[data-do=home]');await H.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await H.wait_for_selector('.near');assert await H.input_value('#tp')=='לך לך'
      await H.click('[data-do=drill]');await H.wait_for_selector('.tile');assert int((await H.inner_text('header.top')).split('נשארו')[1].split()[0])>1
      # תרגול לבד באתר עם סדרה אחת
      media={q['text']:q['topic'] for q in json.load(open(ROOT+'/bank.json',encoding='utf8')) if q['subject']=='media'}
      await H.reload();await H.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await H.click('[data-do=subj][data-v=media]');await H.click('[data-do=subj][data-v=parasha]');await H.select_option('#sh','סולטיז');await H.click('[data-do=drill]')
      for _ in range(3):
        await H.wait_for_selector('.tile');t=(await H.inner_text('.ask')).strip();assert media.get(t)=='סולטיז',t;await H.click('.tile >> nth=0');await H.click('[data-do=more]')
      print('site show ok')
      # סדרה שמורה שאינה מוכרת מתאפסת
      await H.evaluate('localStorage["mi:pick"]=JSON.stringify({grade:1,subjects:["media"],topic:"",show:"אין כזאת",count:10,style:"choice"})');await H.reload();await H.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await H.wait_for_selector('#sh');assert await H.input_value('#sh')==''
      # פרשה שמורה שאין לה שאלות במאגר מתאפסת, ולא מסננת בשקט
      await H.evaluate('localStorage["mi:pick"]=JSON.stringify({grade:1,subjects:["parasha"],topic:"אין כזאת",count:10,style:"choice"})');await H.reload();await H.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await H.wait_for_selector('#tp')
      assert await H.input_value('#tp')=='' and not await H.query_selector('.near');assert await H.evaluate('JSON.parse(localStorage["mi:pick"]).topic')=='';await H.click('[data-do=drill]');await H.wait_for_selector('.tile')
      print('unknown topic ok')
      # שתי לשוניות: B נטענה לפני ש-A שמרה. אירוע storage חסום ב-B, כדי לבדוק את הקריאה מחדש עצמה
      async def tabs(block):
        c=await b.new_context(viewport={'width':1280,'height':720},accept_downloads=True);await c.add_init_script(QUIET);A,B=await c.new_page(),await c.new_page()
        if block:await B.add_init_script("addEventListener('storage',e=>e.stopImmediatePropagation(),true)")
        for x in (A,B):x.on('pageerror',lambda e:errs.append(str(e)));await x.goto(U);await x.click('[data-do=setup]')
        return A,B
      stored='JSON.parse(localStorage["mi:quizzes"]||"[]").map(x=>x.title).sort()'
      A,B=await tabs(True);await A.evaluate('localStorage.clear()')
      await paste(A,{'title':'לפני שחזור','questions':[q('מ-A')]});await load(B,f,'שוחזרו');assert await B.evaluate(stored)==sorted(order+['לפני שחזור']),'שחזור בלשונית ישנה'
      await paste(A,{'title':'של A','questions':[q('מ-A')]});bf,bj=await download(B);assert 'של A' in [x['title'] for x in bj['quizzes']],'גיבוי מלשונית ישנה'
      await paste(A,{'title':'עוד של A','questions':[q('מ-A')]});await paste(B,{'title':'של B','questions':[q('מ-B')]})
      assert await B.evaluate(stored)==sorted(order+['לפני שחזור','של A','עוד של A','של B']),'שמירה בלשונית ישנה'
      await paste(A,{'title':'אחרון של A','questions':[q('מ-A')]});await B.dblclick('.quiz:has-text("של B") [data-do=drop]');await B.wait_for_selector('#toast:has-text("נמחק")');assert 'אחרון של A' in await B.evaluate(stored),'מחיקה בלשונית ישנה'
      # בלי חסימה: הרשימה מתעדכנת מעצמה, והבחירה נשארת על אותו חידון
      A,B=await tabs(False);await paste(A,QUIZZES[1]);await paste(A,QUIZZES[2]);await B.click('.quiz:has-text("שני") [data-do=choose]');await paste(A,{'title':'חדש מ-A','questions':[q('א')]})
      await B.wait_for_selector('.quiz:has-text("חדש מ-A")');assert 'שני' in await B.inner_text('.quiz.on') and 'שני' in await B.inner_text('.dock')
      print('two tabs ok')
      # HTML בכותרת, בשאלה ובתשובה מוצג כטקסט ולא רץ
      x=await page();await x.goto(U);await x.evaluate('localStorage.clear()');await x.reload();await x.click('[data-do=setup]')
      T,Qt,O='<img src=x onerror="window.p=1">','<script>window.p=2</script>','<svg onload=window.p=3>'
      await load(x,put('html.json',json.dumps({'app':'mi-yodea','v':1,'quizzes':[{'title':T,'questions':[dict(type='choice',text=Qt,options=[O,'b'],correct=0)]}]})),'שוחזרו')
      assert (await titles(x))==[T];await x.click('[data-do=edit]');assert await x.locator('textarea').first.input_value()==Qt
      assert await x.evaluate('o=>[...document.querySelectorAll("#app input")].some(e=>e.value===o)',O)
      await x.click('[data-do=cancel]');await x.click('[data-do=where][data-v=couch]');await x.click('[data-do=open]');await x.click('.grid button');await x.wait_for_selector('.tile')
      text=await x.inner_text('#app');assert T in text and Qt in text and O in text,text
      await asyncio.sleep(.3);assert await x.evaluate('window.p===undefined&&!document.querySelector("#app img[src=x],#app script,#app svg[onload]")')
      print('html as text ok')
      app=await page(390,844);await app.add_init_script('window.APP=true');await app.goto(U);await app.click('[data-do=setup]');await paste(app,QUIZZES[1])
      assert await app.query_selector('[data-do=restore]') and not await app.query_selector('[data-do=backup]'),'באפליקציה אין כפתור גיבוי'
      print('app ok')
    finally:stop(srv)

    # ---------- שרת ביתי ----------
    shutil.rmtree(DATA,ignore_errors=True)
    def server():return serve(['node',ROOT+'/server.js'],env={**os.environ,'PRACTICE':'1','PORT':str(PORT),'HOST_PASSWORD':'bk','DATA_DIR':DATA,'ANTHROPIC_API_KEY':''})
    async def login(H):
      await H.goto(U+'#host');await H.reload();await H.fill('#pw','bk');await H.click('form .go');await H.wait_for_selector('[data-do=restore]')
    srv=server()
    try:
      H=await page();await login(H)
      for quiz in QUIZZES:await paste(H,quiz)
      order=await titles(H);f,j=await download(H);assert [x['title'] for x in j['quizzes']]==order and j['quizzes'][2]['questions'][0]['image']==IMG
      stop(srv);shutil.rmtree(DATA);srv=server();H=await page();await login(H);assert await titles(H)==[]
      await paste(H,{'title':'קיים','questions':[q('א')]})
      async def slow(r):await asyncio.sleep(1);await r.continue_()
      await H.route('**/api/quizzes',slow);await H.set_input_files('[data-restore]',f);await asyncio.sleep(.8)
      for s in ('edit','drop','backup','restore','open'):
        await H.evaluate("document.getElementById('toast').textContent=''");await H.click(f'[data-do={s}] >> nth=0');await toast(H,'חכו שהשחזור יסתיים')
      await toast(H,'שוחזרו: 3.');await H.unroute('**/api/quizzes');await H.dblclick('.quiz:has-text("קיים") [data-do=drop]');await H.wait_for_selector('#toast:has-text("נמחק")')
      print('blocked while restoring ok')
      # 401 באמצע שחזור מנקה את הסיסמה
      stop(srv);shutil.rmtree(DATA);srv=server();H=await page();await login(H)
      await H.route('**/api/quizzes',lambda r:r.fulfill(status=401,content_type='application/json',body='{"error":"סיסמת המארח שגויה"}'))
      t=await load(H,f,'נעצר');assert 'שוחזרו: 0.' in t,t;await H.click('[data-do=home]');await H.click('[data-do=setup]');await H.wait_for_selector('#pw')
      await H.unroute('**/api/quizzes');errs[:]=[x for x in errs if '401' not in x]
      stop(srv);shutil.rmtree(DATA);srv=server();H=await page();await login(H)
      t=await load(H,f,'שוחזרו');assert 'שוחזרו: 3.' in t,t;assert await titles(H)==order
      t=await load(H,f,'שוחזרו');assert 'שוחזרו: 0.' in t and 'קיימים): 3.' in t,t
      with open(DATA+'/quizzes.json',encoding='utf8') as h:stored=json.load(h)
      assert [x['title'] for x in stored]==order and stored[2]['questions'][0]['image']==IMG
      await load(H,put('corrupt.json','{{{'),'זה לא קובץ גיבוי תקין');assert await titles(H)==order
      print('server backup and restore ok')
      await parasha(H,'server_parasha');print('server parasha ok')
      await H.click('[data-do=home]');await H.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await H.wait_for_selector('.near');await H.click('[data-do=drill]');await H.wait_for_selector('.tile');assert int((await H.inner_text('header.top')).split('נשארו')[1].split()[0])>1
      # גבול 300 החידונים בשרת
      stop(srv);put('data/quizzes.json',json.dumps([{'id':str(i),'title':f'ישן {i}','questions':[q('א')]} for i in range(299)]));srv=server();H=await page();await login(H)
      errs.append('LIMIT');t=await load(H,f,'נעצר');
      late=errs[errs.index('LIMIT')+1:];del errs[errs.index('LIMIT'):];errs+=[x for x in late if '400' not in x] # השרת דוחה את החידון ה-301 בשגיאה 400
      assert 'שוחזרו: 1.' in t and '300' in t,t;assert await H.locator('.quiz').count()==300
      print('server limit ok')
    finally:stop(srv)
    await b.close()
  os.path.exists('/tmp/bk_big.json') and os.remove('/tmp/bk_big.json')
  print('errors',set(errs))
  if errs:sys.exit(1)
asyncio.run(main())
