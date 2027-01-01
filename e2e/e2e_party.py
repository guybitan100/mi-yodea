# לוח נושאים, גלגלי הצלה, עזרה למשתתף והקראה. הרצה: python3 e2e_party.py <תיקיית הפרויקט>
import os,re,sys,json,asyncio,subprocess,tempfile
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]); PORT='3445'; B='http://localhost:'+PORT
BANK={q['text']:q for q in json.load(open(ROOT+'/bank.json',encoding='utf8'))}
# במקום קול אמיתי: רושמים מה הוקרא
VOICE='''{const S=window.__said=[];window.__stop=0;const f={speak:u=>S.push([u.text,u.lang]),cancel(){window.__stop++},getVoices:()=>window.__v||[]};Object.defineProperty(window,'speechSynthesis',{value:f,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}}'''
QUIZ={'title':'עזרות','questions':[{'type':'choice','text':f'שאלה {i}?','options':['נכונה','טעות א','טעות ב','טעות ג'],'correct':0,'seconds':30} for i in range(1,5)]}
# השאלה הפתוחה כבר נשמרה בדפדפן, ואפשר לרענן
SAVED='''()=>new Promise(ok=>{const r=indexedDB.open('mi-yodea',1);r.onsuccess=()=>{const g=r.result.transaction('kv').objectStore('kv').get('couch');g.onsuccess=()=>{r.result.close();ok(g.result?.open===3)}}})'''
async def main():
  srv=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':os.environ['PATH'],'PORT':PORT,'PRACTICE':'1','HOST_PASSWORD':'t','DATA_DIR':tempfile.mkdtemp()},stdout=subprocess.DEVNULL); errs=[]
  try:
   await asyncio.sleep(1); assert srv.poll() is None,'השרת לא עלה'
   async with P() as p:
    b=await p.chromium.launch()
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and errs.append(m.text));await x.add_init_script(VOICE);return x
    RECORDED=json.loads(re.search(r'ask: (\[.*?\]), file',open(ROOT+'/public/words.js',encoding='utf8').read()).group(1));clips=set()
    wide=lambda x:x.evaluate('document.documentElement.scrollWidth<=innerWidth')
    H=await pg(1280,720); H.on('response',lambda r:'/words/' in r.url and r.ok and clips.add(r.url.split('/',3)[3])); await H.goto(B+'/#host'); await H.fill('#pw','t'); await H.click('text=כניסה >> nth=-1'); await H.wait_for_selector('text=החידונים שלי')
    # מה שנבחר כהה עם כתב לבן
    assert await H.evaluate("()=>[...document.querySelectorAll('.setup>section :is(.chips:not(.themes),.kinds) [aria-pressed=true]')].every(e=>getComputedStyle(e).color==='rgb(255, 255, 255)')")
    # לוח נושאים: בחירה, מבנה הלוח ורמות שעולות
    await H.screenshot(path='/tmp/pt_setup.png'); await H.click('[data-do=topics]'); await H.wait_for_selector('text=כמה קשה?')
    for v in ('media','science'): await H.click(f'[data-do=cat][data-v={v}]')
    await H.click('[data-do=rows][data-v="3"]'); await H.click('[data-do=couchN][data-v="2"]'); await H.fill('#cn0','<b>סבא</b>'); await H.fill('#cn1','ילדים'); await H.check('#o-aloud')
    for v in ('math','english'): await H.click(f'[data-do=cat][data-v={v}]')
    assert await H.is_disabled('[data-do=topicsGo]')
    for v in ('math','english'): await H.click(f'[data-do=cat][data-v={v}]')
    # בלוח יש מקום לשישה נושאים. השביעי לא נכנס, ומופיעה הודעה
    extra=('science','geography','geometry')
    for v in extra: await H.click(f'[data-do=cat][data-v={v}]')
    await H.click('[data-do=cat][data-v=media]'); await H.wait_for_selector('#toast:has-text("מקום ל-6 נושאים")'); assert await H.locator('[data-do=cat][aria-pressed=true]').count()==6
    for v in extra: await H.click(f'[data-do=cat][data-v={v}]')
    await H.screenshot(path='/tmp/pt_pick.png',full_page=True); await H.set_viewport_size({'width':360,'height':640}); assert await wide(H); await H.screenshot(path='/tmp/pt_pick_s.png',full_page=True); await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=topicsGo]'); await H.wait_for_selector('.topics'); assert await H.locator('.topics .col b').all_inner_texts()==['תורה','חשבון','אנגלית']
    assert await H.locator('.topics button').all_inner_texts()==['200','400','600']*3 and 'כפול' not in await H.inner_text('.topics'); assert '<b>סבא</b>, בחרו נושא' in await H.inner_text('h1'); await H.screenshot(path='/tmp/pt_board.png')
    score=[0,0]; seen=[]; star=0
    async def cell(i,turn,wrong=0):
      nonlocal star
      await H.evaluate('__said.length=0'); await H.click(f'.topics [data-i="{i}"]'); t=(await H.inner_text('.show .ask >> nth=0')).strip(); q=BANK[t]; seen.append((i,q)); two=2 if await H.locator('.dbl').count() else 1; star+=two==2
      said=await H.evaluate('__said.map(x=>x[0])'); assert said[0]==re.sub('_{2,}',', ',t),said
      # תשובות באנגלית מרמה ד' מושמעות מהקלטה, ולכן הדפדפן מקריא רק את השאלה. כל השאר מוקרא כולו
      if t in RECORDED:
        need={'words/'+re.sub('^-|-$','',re.sub('[^a-z0-9]+','-',o.lower()))+'.mp3' for o in q['options']}
        for _ in range(60):
          if need<=clips:break
          await H.wait_for_timeout(100)
        assert len(said)==1 and need<=clips,(said,need-clips)
      else: assert sorted(said[1:])==sorted(q['options']),said
      worth=200*(i%3+1)*two; bad=[o for j,o in enumerate(q['options']) if j!=q['correct']]
      async def tap(o): await H.locator('button.tile').filter(has=H.get_by_text(o,exact=True)).first.click()
      for o in bad[:wrong]: await tap(o)
      if wrong<2: await tap(q['options'][q['correct']]); w=(turn+wrong)%2; score[w]+=worth//(2 if wrong else 1)
      await H.click('[data-do=couchNext]')
    for n in range(9): await cell(n,n%2,[0,1,2][n%3] if n<6 else 0)
    await H.wait_for_selector('.rank.teams'); got=[int(x) for x in await H.locator('.teambar b').all_inner_texts()]; assert got==score,(got,score); assert star==1,star
    assert [q['subject'] for _,q in seen]==['parasha']*3+['math']*3+['english']*3; assert [q['grade'] for _,q in seen[3:6]]==[1,4,6] or [q['grade'] for _,q in seen[3:6]]==[1,3,6],[q['grade'] for _,q in seen]
    # משחק נוסף: שאלות חדשות. רענון באמצע: ממשיכים את אותו לוח
    await H.click('[data-do=couchAgain]'); await H.click('.topics [data-i="3"]'); t=(await H.inner_text('.show .ask >> nth=0')).strip(); assert t not in [q['text'] for _,q in seen]
    await H.wait_for_function(SAVED); await H.reload(); await H.click('[data-do=setup]') if await H.query_selector('[data-do=setup]') else None
    if await H.query_selector('#pw'): await H.fill('#pw','t'); await H.click('text=כניסה >> nth=-1')
    await H.click('[data-do=couchBack]'); assert (await H.inner_text('.show .ask >> nth=0')).strip()==t
    # גם אחרי רענון "משחק נוסף" מביא שאלות חדשות
    q=BANK[t]; await H.locator('button.tile').filter(has=H.get_by_text(q['options'][q['correct']],exact=True)).first.click(); await H.click('[data-do=couchNext]'); seen=[]
    for i in (0,1,2,4,5,6,7,8): await cell(i,0)
    old=[q['text'] for _,q in seen]+[t]; await H.click('[data-do=couchAgain]'); await H.click('.topics [data-i="0"]'); u=(await H.inner_text('.show .ask >> nth=0')).strip(); assert u not in old,u
    await H.click('[data-do=couchEnd]')
    # לוח מלא בטלפון
    await H.click('[data-do=topics]')
    for v in ('media','science'): await H.click(f'[data-do=cat][data-v={v}]')
    await H.click('[data-do=rows][data-v="5"]'); await H.click('[data-do=topicsGo]'); assert await H.locator('.topics button').count()==25; await H.screenshot(path='/tmp/pt_full.png'); assert await H.evaluate("[...document.querySelectorAll('.topics button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)"),'הלוח גולש מתחת למסך'; await H.set_viewport_size({'width':360,'height':640}); assert await wide(H); await H.screenshot(path='/tmp/pt_full_s.png'); await H.set_viewport_size({'width':1280,'height':720}); await H.click('[data-do=couchEnd]')
    # חדר: גלגלי הצלה, עזרה והקראה
    await H.click('[data-do=paste]'); await H.fill('textarea',json.dumps(QUIZ,ensure_ascii=False)); await H.click('form .go'); await H.wait_for_selector('.quiz:has-text("עזרות")')
    await H.click('.quiz:has-text("עזרות") button >> nth=0'); await H.click('[data-do=where][data-v=room]'); await H.click('[data-do=mode][data-v=bluff]'); assert not await H.query_selector('#o-helps'); await H.click('[data-do=mode][data-v=classic]'); await H.check('#o-helps'); await H.uncheck('#o-approve'); await H.uncheck('#o-aloud'); await H.uncheck('#o-second')
    await H.click('[data-do=pace][data-v=calm]'); await H.click('[data-do=open]'); pin=await H.inner_text('.gate .big'); ks=[]
    # קוד החדר בשורה אחת ובתוך האזור האדום, גם כשהגופן מהרשת לא נטען
    for w,h in ((360,640),(761,600),(800,600),(1024,768),(1280,720),(1366,768),(1920,1080)):
      await H.set_viewport_size({'width':w,'height':h}); m=await H.evaluate('''()=>{const g=document.querySelector('.gate'),e=g.querySelector('.big'),r=document.createRange();r.selectNodeContents(e);const t=r.getBoundingClientRect(),b=g.getBoundingClientRect();return [new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size,g.scrollWidth<=g.clientWidth,t.left>=b.left&&t.right<=b.right]}'''); assert m==[1,True,True],('קוד החדר נשבר או גולש',w,m)
    await H.set_viewport_size({'width':1280,'height':720})
    for i in range(3):
      k=await pg(360,640); await k.goto(f'{B}/#{pin}'); await k.click(f'.pick button >> nth={i}'); await k.click('text=זה אני'); await k.wait_for_selector('text=אתם בפנים'); ks.append(k)
    A,C,D=ks; assert 'חצי-חצי וניקוד כפול' in await A.inner_text('.phone')
    await C.evaluate("window.__v=[{lang:'en-US'}]"); await C.click('[data-do=aloud]'); await C.wait_for_selector('text=אין קול עברי'); assert await C.get_attribute('[data-do=aloud]','aria-pressed')=='true'
    await H.click('.kid >> nth=1 >> [data-do=easy]'); await H.wait_for_selector('.kid [data-do=easy][aria-pressed=true]'); await H.screenshot(path='/tmp/pt_lobby.png'); assert 'עזרה' not in (await C.inner_text('.phone')).replace('גלגלי','')
    # סרגל המארח בשורה אחת ב-1280
    assert await H.evaluate("()=>{const b=[...document.querySelectorAll('.bar.host button')].map(e=>e.getBoundingClientRect()),m=b.map(r=>(r.top+r.bottom)/2);return b.length>5&&Math.max(...m)-Math.min(...m)<3}"),'סרגל המארח נשבר לשתי שורות'
    await H.click('[data-do=next]'); await A.wait_for_selector('button.tile',timeout=9000); assert await A.locator('button.tile').count()==4 and await C.locator('button.tile').count()==2 and await C.locator('.gone').count()==2 and await H.locator('.tile').count()==4
    # כפתורי השעון בגופן הרגיל ולא בגופן הכותרות
    f=await H.evaluate("()=>[...document.querySelectorAll('.time.big button')].map(e=>getComputedStyle(e).fontFamily)"); assert len(f)==2 and all(x.startswith('Rubik') for x in f),f
    said=await C.evaluate('__said.map(x=>x[0])'); assert said[-3]=='שאלה 1?' and 'נכונה' in said[-2:] and len(said)==3,said; assert await A.evaluate('__said.length')==0 and await H.evaluate('__said.filter(x=>x[0].startsWith("שאלה")).length')==0
    await C.screenshot(path='/tmp/pt_easy.png'); assert not await C.query_selector('[data-v=half]'); await A.screenshot(path='/tmp/pt_helps.png'); assert await wide(A)
    await A.click('[data-v=half]'); await A.wait_for_selector('.gone'); assert await A.locator('button.tile').count()==2 and not await A.query_selector('[data-v=half]'); await A.click('[data-v=boost]'); await A.wait_for_selector('.boosted'); await A.screenshot(path='/tmp/pt_used.png'); assert await D.locator('button.tile').count()==4
    for k in ks: await k.click('button.tile:has-text("נכונה")')
    await A.wait_for_selector('text=ניקוד כפול!',timeout=9000); await asyncio.sleep(1.2); assert [int(await k.inner_text('.score')) for k in ks]==[2000,1000,1000]
    await H.click('[data-do=next]'); await A.wait_for_selector('button.tile',timeout=9000); assert not await A.query_selector('.helps') and await D.query_selector('.helps') and await C.locator('.gone').count()==2
    await D.click('button.tile >> nth=0'); await D.wait_for_selector('[data-v=half]',state='detached'); assert await D.query_selector('[data-v=boost]')
    await H.dblclick('[data-do=end]'); await H.wait_for_selector('.podium')
    # תרגול לבד עם הקראה
    T=await pg(360,640); await T.goto(B+'/'); await T.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()"); await T.click('[data-do=drill]'); await T.wait_for_selector('.tile'); assert await T.evaluate('__said.length')==0; await T.click('[data-do=aloud]'); n=await T.evaluate('__said.length'); assert n>=3,n
    await T.screenshot(path='/tmp/pt_drill.png'); await T.click('.tile >> nth=0'); await T.click('[data-do=more]'); assert await T.evaluate('__said.length')>n; await T.click('[data-do=aloud]'); n=await T.evaluate('__said.length'); await T.click('.tile >> nth=0'); await T.click('[data-do=more]'); assert await T.evaluate('__said.length')==n
    await b.close()
  finally: srv.kill()
  print('errors',set(errs)); sys.exit(1 if errs else 0)
asyncio.run(main())
