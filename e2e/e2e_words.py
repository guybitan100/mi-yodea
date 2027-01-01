"""קריינות לתשובות באנגלית: במסך הגדול לבד ולפי הסדר, בטלפון בלחיצה, ובמסך אחד. הרצה: python3 e2e_words.py <תיקיית הפרויקט>"""
import asyncio,json,os,shutil,subprocess,sys,tempfile,time,urllib.request
from playwright.async_api import async_playwright as P
ROOT=sys.argv[1];PORT='3493';B='http://localhost:'+PORT
SPY="""(()=>{window.heard=[];const f=window.fetch,names=new WeakMap();window.fetch=async(u,...a)=>{const r=await f(u,...a),m=/words\\/(.+)\\.mp3/.exec(String(u));if(m){const g=r.arrayBuffer.bind(r);r.arrayBuffer=async()=>{const b=await g();names.set(b,m[1]);return b}}return r};
const C=window.AudioContext,d=C.prototype.decodeAudioData;C.prototype.decodeAudioData=async function(b){const n=names.get(b),x=await d.call(this,b);x._n=n;return x};const s=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(this.buffer&&this.buffer._n)window.heard.push([this.buffer._n,document.querySelector('.tile.heard')?.innerText.trim()||'']);return s.apply(this,a)};
window.said=[];const k=window.speechSynthesis;if(k)k.speak=u=>{window.said.push(u.text);setTimeout(()=>u.onend&&u.onend(),50)}})()"""
Q=json.load(open(ROOT+'/bank.json',encoding='utf8'));pick=lambda t:next(q for q in Q if q['text']==t)
E1=pick('מה צורת העבר של go?');E2=pick('מה ההפך של buy?');H1=pick('מה פירוש always?');LOW=next(q for q in Q if q['subject']=='english' and q['grade']<4 and all(o.isascii() for o in q['options']))
strip=lambda q:{k:q[k] for k in('type','text','options','correct','seconds','explain')}
async def main():
  srv=subprocess.Popen(['node','server.js'],cwd=ROOT,env={**os.environ,'PORT':PORT,'HOST_PASSWORD':'t','DATA_DIR':'/tmp/words-data-'+str(os.getpid())},stdout=subprocess.DEVNULL);errs=[]
  for _ in range(50):
    try:urllib.request.urlopen(B+'/healthz');break
    except Exception:time.sleep(.2)
  try:
   async with P() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));await x.add_init_script(SPY);return x
    api=lambda path,d:json.load(urllib.request.urlopen(urllib.request.Request(B+'/api/'+path,json.dumps(d).encode(),{'content-type':'application/json'})))
    api('quizzes',{'password':'t','op':'save','quiz':{'title':'אנגלית','questions':[strip(E1),strip(H1),strip(LOW),strip(E2)]}})
    H=await pg(1280,720);await H.goto(B+'/#host');await H.fill('#pw','t');await H.click('text=כניסה >> nth=-1');await H.wait_for_selector('text=החידונים שלי');await H.uncheck('#o-approve');await H.click('[data-do=open]');pin=(await H.inner_text('.gate .big')).strip()
    K=await pg(390,780);await K.goto(B+'/#'+pin);await K.click('.pick button >> nth=2');await K.click('text=זה אני');await K.wait_for_selector('text=אתם בפנים')
    f=lambda q:[[__import__('re').sub(r'^-|-$','',__import__('re').sub(r'[^a-z0-9]+','-',o.lower())),o] for o in q['options']]
    # המסך הגדול מקריא לבד את ארבע התשובות לפי הסדר, ומסמן כל אחת. הטלפון שותק עד שלוחצים
    await H.click('[data-do=next]');await H.wait_for_function('()=>heard.length===4',timeout=20000);assert await H.evaluate('()=>heard')==f(E1),await H.evaluate('()=>heard');await H.wait_for_selector('.tile.heard',state='detached')
    assert await K.evaluate('()=>heard.length')==0;await K.screenshot(path='/tmp/w_words_phone.png');await K.click('[data-do=hear]');await K.wait_for_function('()=>heard.length===4',timeout=15000);assert await K.evaluate('()=>heard')==f(E1)
    assert await K.evaluate('()=>document.documentElement.scrollWidth<=innerWidth')
    # חשיפת התשובה באמצע ההשמעה עוצרת אותה
    await H.evaluate('()=>{heard=[]}');await H.click('[data-do=hear]');await H.wait_for_selector('.tile.heard');await H.screenshot(path='/tmp/w_words_host.png');await K.click('.tile >> nth=0');await H.wait_for_selector('.n');n=await H.evaluate('()=>heard.length');await H.wait_for_timeout(2500);assert await H.evaluate('()=>heard.length')==n<4,n
    # תשובות בעברית, ושאלה מרמה נמוכה: בלי כפתור ובלי השמעה
    for _ in range(2):
      await H.evaluate('()=>{heard=[]}');await H.click('[data-do=next]');await H.wait_for_selector('.tile:not(.on):not(.dim) >> nth=3',timeout=20000);await K.wait_for_selector('.tile >> nth=3');await H.wait_for_timeout(900);assert not await H.evaluate('()=>heard.length') and not await H.locator('[data-do=hear]').count() and not await K.locator('[data-do=hear]').count();await K.click('.tile >> nth=0');await H.wait_for_selector('.n')
    # צליל כבוי: לא מקריאים לבד, והכפתור עדיין עובד. קובץ שלא נטען מוקרא בקול של הדפדפן
    await H.click('[data-do=sound]');await H.route('**/words/sell.mp3',lambda r:r.abort());await H.evaluate('()=>{heard=[];said=[]}');await H.click('[data-do=next]');await H.wait_for_selector('[data-do=hear]',timeout=20000);await H.wait_for_timeout(1200);assert await H.evaluate('()=>heard.length')==0
    await H.click('[data-do=hear]');await H.wait_for_function("()=>said.includes('sell')",timeout=15000);assert [x[0] for x in await H.evaluate('()=>heard')]==['pay','find','bring'],await H.evaluate('()=>heard')
    # מסך אחד, בלי טלפונים
    C=await pg(1280,720);await C.goto(B+'/#host');await C.fill('#pw','t');await C.click('text=כניסה >> nth=-1');await C.click('[data-do=where][data-v=couch]');await C.click('[data-do=open]');await C.click('[data-do=couchPick] >> nth=0');await C.wait_for_function('()=>heard.length===4',timeout=20000);assert sorted(x[0] for x in await C.evaluate('()=>heard'))==sorted(x[0] for x in f(E1)) and all(a==b.lower() for a,b in await C.evaluate('()=>heard')),await C.evaluate('()=>heard')
    # שתי הקבוצות טעו והתשובה נחשפה: ההשמעה נעצרת
    await C.click('.tile:has-text("went")');await C.click('[data-do=couchNext]');couch=lambda x:x.evaluate("()=>heard.length")
    await C.evaluate('()=>{heard=[]}');await C.click('[data-do=couchPick]:not([disabled]):has-text("4")');await C.wait_for_selector('.tile.heard',timeout=20000)
    for o in('pay','find'):await C.click(f'.tile:has-text("{o}")')
    await C.wait_for_selector('[data-do=couchNext]');n=await couch(C);await C.wait_for_timeout(2500);assert await couch(C)==n<4,n
    async def one(w,script=None,aloud=False,sound=True):
      x=await pg(1280,720)
      if script:await x.add_init_script(script)
      await x.goto(B+'/#host');await x.fill('#pw','t');await x.click('text=כניסה >> nth=-1');await x.click('[data-do=where][data-v=couch]');await x.evaluate("([a,s])=>{const o=JSON.parse(localStorage.getItem('mi:opts')||'{}');o.aloud=a;localStorage.setItem('mi:opts',JSON.stringify(o));localStorage.setItem('mi:sound',JSON.stringify(s))}",[aloud,sound]);await x.reload()
      if await x.locator('#pw').count():await x.fill('#pw','t');await x.click('text=כניסה >> nth=-1')
      await x.click('[data-do=open]');await x.click('[data-do=couchPick] >> nth=0');return x
    # דפדפן בלי AudioContext: הקול של הדפדפן מקריא את התשובות, בלי שגיאה
    X=await one(0,'window.AudioContext=undefined');await X.wait_for_function('()=>said.length===4',timeout=20000);assert sorted(await X.evaluate('()=>said'))==sorted(E1['options']),await X.evaluate('()=>said')
    # וגם בחדר עם טלפונים, שבו ההשמעה מתחילה לפני שהתשובות מצוירות
    R=await pg(1280,720);await R.add_init_script('window.AudioContext=undefined');await R.goto(B+'/#host');await R.fill('#pw','t');await R.click('text=כניסה >> nth=-1');await R.click('[data-do=where][data-v=room]');await R.uncheck('#o-approve');await R.click('[data-do=open]');pin=(await R.inner_text('.gate .big')).strip()
    K=await pg(390,780);await K.goto(B+'/#'+pin);await K.click('.pick button >> nth=3');await K.click('text=זה אני');await K.wait_for_selector('text=אתם בפנים');await R.click('[data-do=next]');await R.wait_for_function('()=>said.length===4',timeout=20000);assert await R.evaluate('()=>said')==E1['options'],await R.evaluate('()=>said')
    # הקראה פועלת והצליל כבוי: השאלה בקול הדפדפן, והתשובות מההקלטה, פעם אחת
    X=await one(0,aloud=True,sound=False);await X.wait_for_function('()=>heard.length===4',timeout=20000);await X.wait_for_timeout(900);assert await X.evaluate('()=>said')==[E1['text']] and await couch(X)==4,await X.evaluate('()=>said')
    # סימון התשובה נשאר כשהמסך מצויר מחדש, ועצירת השעון עוצרת גם את ההשמעה
    await X.evaluate('()=>{heard=[]}');await X.click('[data-do=hear]');await X.wait_for_selector('.tile.heard');assert await X.evaluate("()=>{document.querySelector('[data-do=sound]').click();return document.querySelectorAll('.tile.heard').length}")==1
    await X.click('text=עצירת השעון');n=await couch(X);await X.wait_for_timeout(2000);assert await couch(X)==n<4,n
    # האתר: ניסיון מול המחשב. כאן מסך אחד מחליף את שני המסכים, ולכן משמיעים לבד בכל צד שמוצג, פעם אחת לכל שאלה
    site=tempfile.mkdtemp();subprocess.run(['node',ROOT+'/build-demo.js',site+'/index.html','https://example.com/'],check=True,cwd=ROOT);shutil.copytree(ROOT+'/public/words',site+'/words')
    web=subprocess.Popen([sys.executable,'-m','http.server','3494','--bind','127.0.0.1','-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
      await asyncio.sleep(1);D=await pg(390,780);await D.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort());await D.goto('http://127.0.0.1:3494/')
      await D.evaluate("qs=>localStorage.setItem('mi:quizzes',JSON.stringify([{id:'w',title:'אנגלית',questions:qs}]))",[strip(E1),strip(H1),strip(E2)]);await D.reload()
      await D.click('[data-do=setup]');await D.click('[data-do=bots]');await D.click('[data-do=side][data-v=player]');await D.click('.pick button >> nth=2');await D.click('text=זה אני');await D.click('[data-do=side][data-v=host]');await D.wait_for_function("()=>document.querySelectorAll('.kid').length>=7");await D.click('[data-do=next]');assert not await D.locator('[data-do=approveAll]').count()
      await D.wait_for_function('()=>heard.length===4',timeout=20000);assert await D.evaluate('()=>heard')==f(E1),await D.evaluate('()=>heard')
      await D.click('[data-do=side][data-v=player]');await D.wait_for_selector('[data-do=hear]');await D.wait_for_timeout(1500);assert await D.evaluate('()=>heard.length')==4
      await D.click('[data-do=hear]');await D.wait_for_function('()=>heard.length===8',timeout=15000);await D.screenshot(path='/tmp/w_words_bots.png')
      # בלי להצטרף בטלפון: הכפתור נפתח כשכל ששת שחקני המחשב הגיעו, וכולם משחקים
      await D.reload();await D.click('[data-do=setup]');await D.click('[data-do=bots]');assert await D.locator('[data-do=next]').first.is_disabled();await D.wait_for_selector('[data-do=next]:not([disabled])');await D.click('[data-do=next]');await D.wait_for_selector('text=מתוך 6 ענו',timeout=20000)
    finally:web.kill()
    assert not errs,errs;print('words ok')
  finally:srv.kill()
asyncio.run(main())
