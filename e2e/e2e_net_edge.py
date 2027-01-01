# מקרי קצה במשחק בלי שרת. הרצה: python3 -u e2e/e2e_net_edge.py . [שמות תרחישים]. פורט 3335
import asyncio,subprocess,sys,os,json,time
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);ONLY=sys.argv[2:];U='http://localhost:3335/'
INIT="window.MI_BROKER='ws://localhost:3335/peerjs';window.MI_ICE={iceServers:[]}"
BIG='data:image/jpeg;base64,'+'A'*150000
def quiz(n=3,img=0):return {'title':'בדיקה','questions':[dict(type='choice',text=f'שאלה {i+1}',options=['כן','לא','אולי','ככה'],correct=0,seconds=60,**({'image':BIG} if i<img else {})) for i in range(n)]}
async def main():
  subprocess.run(['node',ROOT+'/build-demo.js','/tmp/edge.html',U],check=True)
  srv=subprocess.Popen(['node',ROOT+'/e2e/broker.js','3335','/tmp/edge.html']);await asyncio.sleep(.7);fails=[]
  try:
   async with P() as p:
    b=await p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    async def ctx():
      c=await b.new_context(viewport={'width':1000,'height':800});c.set_default_timeout(15000);await c.add_init_script(INIT);return c
    async def page(c=None):return await (c or await ctx()).new_page()
    async def host(x,q=None,approve=False,mode='classic'):
      await x.goto(U);await x.click('[data-do=setup] >> nth=0');await x.click('[data-do=paste]');await x.evaluate('t=>{document.querySelector("#js").value=t}',json.dumps(q or quiz()));await x.click('form .go');await x.wait_for_selector('text=איך משחקים?')
      await x.click(f'[data-do=mode][data-v={mode}]');await x.set_checked('#o-approve',approve);await x.click('[data-do=open]');await x.wait_for_selector('.gate .big');return await x.inner_text('.gate .big')
    async def nick(x,pin,i=0):await x.goto(U+'#'+pin);await x.click(f'.pick button >> nth={i}')
    async def join(x,pin,i=0,wait='אתם בפנים'):await nick(x,pin,i);await x.click('text=זה אני');await x.wait_for_selector('text='+wait)
    async def body(x):return ' '.join((await x.inner_text('body')).split())[:160]
    async def guide_screen(): # הסרטון נטען רק אחרי לחיצה, קפיצה לשלב, ותקלה בטעינה לא שוברת את המסך
      c=await ctx();x=await page(c);asked=[];ok=[True];wav=b'RIFF'+(36+8000*245).to_bytes(4,'little')+b'WAVEfmt '+bytes([16,0,0,0,1,0,1,0])+(8000).to_bytes(4,'little')*2+bytes([1,0,8,0])+b'data'+(8000*245).to_bytes(4,'little')+bytes([128])*(8000*245)
      async def film(r):
        asked.append(r.request.url)
        if not ok[0]:return await r.abort()
        at=int((r.request.headers.get('range') or 'bytes=0-')[6:].split('-')[0]);await r.fulfill(status=206,body=wav[at:],headers={'content-type':'audio/wav','accept-ranges':'bytes','content-range':f'bytes {at}-{len(wav)-1}/{len(wav)}'})
      await c.route('**/guide.mp4*',film);await x.goto(U)
      for w,h,n in((1000,800,'big'),(360,640,'small')):
        await x.set_viewport_size({'width':w,'height':h});await x.wait_for_timeout(200);await x.screenshot(path=f'/tmp/w_guide_home_{n}.png');assert await x.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
      await x.click('[data-do=guide]');await x.wait_for_selector('text=שלב אחרי שלב');assert await x.locator('.walk li').count()==17;await x.wait_for_timeout(300);assert not asked,asked
      for w,h,n in((1000,800,'big'),(360,640,'small')):
        await x.set_viewport_size({'width':w,'height':h});await x.screenshot(path=f'/tmp/w_guide_{n}.png',full_page=True);assert await x.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
      await x.click('.jump >> nth=7');await x.wait_for_function("document.querySelector('#reel video')?.currentTime>=130");assert asked[0]==U+'guide.mp4',asked;await x.click('.jump >> nth=0');await x.wait_for_function("(t=>t>=16&&t<29)(document.querySelector('#reel video').currentTime)");assert await x.locator('#reel video').count()==1
      await x.click('[data-do=home]');ok[0]=False;await x.click('[data-do=guide]');await x.click('.poster');await x.wait_for_selector('text=הסרטון לא נטען');await x.wait_for_selector('.poster');await x.click('.setup .go');await x.wait_for_selector('text=פתיחת משחק')
    async def reveal_big(): # בחשיפה התשובה הנכונה גדולה מהאחרות, ובטלפון תופסת שורה שלמה, גם כשהיא ארוכה
      x=await page();q=quiz(3);q['questions'][2]['options'][0]='תשובה ארוכה מאוד '*4
      await x.goto(U);await x.click('[data-do=setup] >> nth=0');await x.click('[data-do=paste]');await x.evaluate('t=>{document.querySelector("#js").value=t}',json.dumps(q));await x.click('form .go');await x.click('[data-do=where][data-v=couch]');await x.click('[data-do=open]')
      # ניחוש שגוי, כשהשאלה עוד פתוחה: התשובות לא זזות מתחת לאצבע
      await x.set_viewport_size({'width':390,'height':844});await x.click('[data-do=couchPick]:not([disabled]) >> nth=0');P="()=>[...document.querySelectorAll('.tile')].map(t=>[t.offsetLeft,t.offsetTop,t.offsetWidth,t.offsetHeight].join())";await x.wait_for_selector('.tile:has-text("לא")');await x.wait_for_timeout(600);was=await x.evaluate(P);assert len(was)==4;await x.click('.tile:has-text("לא")');await x.wait_for_timeout(600)
      assert await x.locator('.tile.dim').count()==1 and not await x.query_selector('.tile.on');now=await x.evaluate(P);assert was==now,(was,now);await x.click('.tile:has-text("אולי")');await x.wait_for_selector('.tile.on');await x.click('[data-do=couchNext]');await x.set_viewport_size({'width':1000,'height':800})
      for i in range(2):
        await x.click('[data-do=couchPick]:not([disabled]) >> nth=0');await x.click('.tile.t0 >> nth=0') if await x.query_selector('.tile.t0:has-text("כן"),.tile.t0:has-text("ארוכה")') else await x.click('.tile:has-text("כן"),.tile:has-text("ארוכה")');await x.wait_for_selector('.tile.on')
        for w,h in((390,844),(1280,720),(1920,1080)):
          await x.set_viewport_size({'width':w,'height':h});await x.wait_for_timeout(600);r=await x.evaluate("()=>{const f=e=>parseFloat(getComputedStyle(e).fontSize),on=document.querySelector('.tile.on'),d=document.querySelector('.tile.dim'),g=on.parentElement;return [f(on)/f(d),on.offsetWidth/g.offsetWidth,on.scrollWidth<=on.clientWidth&&on.scrollHeight<=on.clientHeight+1,document.documentElement.scrollWidth<=innerWidth,document.documentElement.scrollHeight-innerHeight]}")
          assert r[0]>=1.15 and r[2] and r[3] and (r[1]>.98 or w>760) and r[4]<=0,(i,w,r)
        # יותר מ-4 תשובות, כמו בממציאים תשובה: הטורים צרים, והתשובה הנכונה לא נשברת לאותיות
        many=await x.evaluate("()=>{const g=document.querySelector('.tiles'),d=g.querySelector('.dim');g.classList.add('many');for(let k=0;k<3;k++)g.append(d.cloneNode(true));const s=g.querySelector('.on span[dir]');s.textContent='הר סיני';return [s.getClientRects().length,s.offsetHeight/parseFloat(getComputedStyle(s).lineHeight),g.querySelector('.on').offsetWidth/g.offsetWidth]}");assert many[1]<1.5 and many[2]>.98,many
        await x.screenshot(path=f'/tmp/w_reveal{i}.png');await x.set_viewport_size({'width':1000,'height':800});await x.click('[data-do=couchNext]')
    async def warm_room(): # החיבור מוכן לפני הלחיצה: שירות היכרות איטי לא מעכב את פתיחת החדר
      c=await ctx();await c.add_init_script("(()=>{const W=WebSocket;window.socks=[];window.WebSocket=class extends W{constructor(u){super(u);if(u.includes('peerjs'))socks.push(this)}set onmessage(f){super.onmessage=e=>setTimeout(()=>f(e),1500)}get onmessage(){return super.onmessage}}})()")
      H=await page(c);
      async def alive(n): # מחכה למספר החיבורים הפתוחים, כדי לא להיות תלוי בעומס על המחשב
        try:await H.wait_for_function('n=>socks.filter(s=>s.readyState<2).length===n',arg=n,timeout=6000)
        except Exception:raise AssertionError(f'ציפינו ל-{n} חיבורים',await H.evaluate('socks.map(s=>s.readyState)'))
      await H.goto(U);await alive(0);await H.click('[data-do=setup] >> nth=0');await alive(0);await H.click('[data-do=paste]');await H.evaluate('t=>{document.querySelector("#js").value=t}',json.dumps(quiz()));await H.click('form .go');await H.wait_for_selector('text=איך משחקים?');await H.set_checked('#o-approve',False)
      await H.wait_for_timeout(2200);await alive(1)
      T="()=>new Promise(ok=>{const t=performance.now();let link=0;const o=new MutationObserver(()=>{link||=document.body.innerText.includes('מתחברים');if(document.querySelector('.gate .big')){o.disconnect();ok([performance.now()-t,link])}});o.observe(document.body,{childList:true,subtree:true});const b=document.querySelector('[data-do=open]');b.click();b.click()})"
      ms,link=await H.evaluate(T);assert ms<700 and not link,(ms,link);assert await H.evaluate('socks.length')==1;pin=await H.inner_text('.gate .big');k=await page();await join(k,pin);await H.wait_for_selector('.kid, .person, [data-do=kick]')
      await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?');await H.wait_for_timeout(1900);await alive(1) # משחק שני: קוד חדש
      ms2,_=await H.evaluate(T);assert ms2<700,ms2;assert await H.inner_text('.gate .big')!=pin;await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?')
      # לחיצה לפני שהחיבור מוכן, מסך אחד ויציאה: החיבור משתחרר
      await H.click('[data-do=open]');await H.wait_for_selector('text=מתחברים');await H.wait_for_selector('.gate .big');await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?');await H.wait_for_timeout(1900)
      await H.click('[data-do=where][data-v=couch]');await H.wait_for_timeout(1700);await alive(0);await H.click('[data-do=where][data-v=room]');await H.wait_for_timeout(1900);await alive(1)
      # נושא מוכן: החיבור מתחיל כבר בבחירת הנושא, ולכן לחיצה מיד אחרי "הכנת החידון" לא מחכה
      await H.click('[data-do=subject][data-v=math]');await H.wait_for_timeout(1900);await alive(1);n=await H.evaluate('socks.length');await H.click('[data-do=compose]');await H.wait_for_selector('.dock [data-do=open]')
      ms3,link=await H.evaluate(T);assert ms3<700 and not link and await H.evaluate('socks.length')==n,(ms3,link);await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?')
      # לחיצה לפני שהחיבור מוכן: הכפתור מגיב מיד, בלי לחכות למסך "מתחברים"
      await H.click('[data-do=where][data-v=couch]');await H.click('[data-do=where][data-v=room]');said=await H.evaluate("()=>{const b=document.querySelector('.dock [data-do=open]');b.click();return [b.textContent,b.getAttribute('aria-busy')]}");assert said==['פותחים חדר…','true'],said
      await H.wait_for_selector('.gate .big');await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?');await H.wait_for_timeout(1900);await alive(1)
      # החיבור נפל בזמן ההמתנה: החדר בכל זאת נפתח, עם קוד שאפשר להיכנס איתו
      await H.evaluate('socks.at(-1).close()');await H.wait_for_timeout(100);await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');k2=await page();await join(k2,await H.inner_text('.gate .big'));await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?')
      # שירות שלא עונה: מעבר בין מצבים לא משאיר חיבורים, ומי שלחץ מקבל הודעה ולא נתקע
      await H.evaluate("(()=>{const W=WebSocket;window.back=()=>{window.WebSocket=W};window.WebSocket=class{constructor(){this.readyState=0;socks.push(this)}close(){this.readyState=3;setTimeout(()=>this.onclose?.())}send(){}}})()")
      for _ in range(4):await H.click('[data-do=where][data-v=couch]');await H.click('[data-do=where][data-v=room]')
      await alive(1);await H.click('[data-do=open]');await H.wait_for_selector('text=אין חיבור לשירות ההיכרות',timeout=40000);await H.evaluate('back()');await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');await H.wait_for_selector('text=איך משחקים?')
      await H.wait_for_timeout(1900);await H.click('[data-do=home] >> nth=0');await H.wait_for_timeout(1700);await alive(0)
    async def approve_flow():
      H=await page();pin=await host(H,approve=True);k=await page();await join(k,pin,0,'מחכים לאישור');await k.reload();await k.wait_for_selector('text=מחכים לאישור')
      await H.click('[data-do=approve]');await k.wait_for_selector('text=אתם בפנים');await H.click('[data-do=kick] >> nth=0');assert await H.inner_text('#toast')=='הוסר מהחדר';await k.wait_for_selector('text=אתם כבר לא במשחק')
      await k.click('[data-do=home]');await k.fill('#pin',pin);await k.click('text=זה אני');await k.wait_for_selector('text=מחכים לאישור');await H.click('[data-do=approve]');await k.click('[data-do=leave]');await k.wait_for_selector('text=אתם כבר לא במשחק')
      await k.click('[data-do=home]');await k.fill('#pin',pin);await k.click('text=זה אני');await k.wait_for_selector('text=מחכים לאישור')
    async def kick_and_close(): # בלי אישור משתתפים, הסרה נועלת את החדר והמארח יודע על זה. לחיצה אחת על "סגירה ומחיקה" לא מוחקת
      H=await page();pin=await host(H);k=await page();await join(k,pin);await H.click('[data-do=kick] >> nth=0');assert 'החדר ננעל' in await H.inner_text('#toast');await k.wait_for_selector('text=אתם כבר לא במשחק');await H.click('[data-do=lock]')
      k=await page();await join(k,pin,1);await H.dblclick('[data-do=end]');await H.click('[data-do=close]');await H.wait_for_timeout(600);assert await H.locator('[data-do=again]').count()==1 and 'לחצו שוב' in await H.inner_text('#toast');await H.click('[data-do=close]');await H.wait_for_selector('text=איך משחקים?');assert not await H.locator('#toast.on').count();await k.wait_for_selector('text=החדר נסגר')
    async def late_joiner_bar(): # מי שמחכה לאישור באמצע שאלה מוסיף כפתור לסרגל המארח. מספר השאלה לא נמעך לעמודה של אותיות
      H=await page();pin=await host(H,approve=True);k=await page();await join(k,pin,0,'מחכים לאישור');await H.click('[data-do=approve]');await k.wait_for_selector('text=אתם בפנים');await H.click('[data-do=next]');await H.wait_for_selector('.ring');bad=[]
      async def look(name):
        for w in (900,1000,1100,1240,1280,1366,1440,1500,1920):
          await H.set_viewport_size({'width':w,'height':720});h,t=await H.evaluate("()=>{const g=document.querySelector('.bar.host .grow');return [g.offsetHeight,g.parentElement.offsetHeight]}")
          if h>62 or t>220:bad.append((name,w,h,t))
      await look('בלי ממתינים');await join(await page(),pin,1,'מחכים לאישור');await H.wait_for_selector('.bar.host [data-do=approveAll]');await look('עם ממתין');assert not bad,f'(מצב, רוחב, גובה הכיתוב, גובה הסרגל): {bad}'
    async def malicious():
      H=await page();er=[];H.on('pageerror',lambda e:er.append(str(e)));pin=await host(H);k=await page();await k.goto(U)
      r=await k.evaluate("""async pin=>{const out=[];const mk=async()=>{const l=await Net.join(pin);l.msgs=[];l.onMsg=m=>l.msgs.push(m);l.onClose=()=>{l.dead=1};return l},z=t=>new Promise(r=>setTimeout(r,t));
        const a=await mk();for(const m of [{op:'__proto__'},{op:'constructor'},[],{op:'act',action:'next',n:1},{op:'act',action:'kick',data:{id:'p1'},n:2},{op:'resume',token:{},n:3},{op:'pad',n:4},{op:'pad',key:null,n:5},{op:'join',d:5,n:6},{op:'join',d:{fruit:'x'},n:7},{op:'join',d:{fruit:1,trait:1,name:'<b>'},n:8},{op:'join',d:{fruit:2,trait:1},n:9}])a.send(m);await z(700);out.push(a.msgs.filter(m=>m.re).map(m=>[m.re,m.err||(m.token?'token':m.gone?'gone':'ok')]),!!a.dead);
        const b=await mk();b.send({op:'info',x:'y'.repeat(70000)});await z(700);out.push(!!b.dead);const c=await mk();for(let i=0;i<60;i++)c.send({op:'info',n:i+1});await z(700);out.push(!!c.dead);return out}""",pin)
      print('   ',r);assert r[1] is False and r[2] and r[3];await join(await page(),pin,5);assert not er,er
    async def remote_reuse():
      H=await page();pin=await host(H);await H.evaluate("()=>{const o=qr.svg;qr.svg=x=>{window.last=x;return o(x)}}");await H.click('[data-do=pad]');u=await H.evaluate('last');R=await page();await R.goto(u);await R.wait_for_selector('.pad');R2=await page();await R2.goto(u);await R2.wait_for_selector('text=כבר לא בתוקף');await R.reload();await R.wait_for_selector('.pad')
      await H.reload();await H.wait_for_selector('.gate .big');await asyncio.sleep(4);await join(await page(),pin);t=await body(R);assert await R.query_selector('.huge-go'),'השלט אחרי רענון המארח: '+t;await R.click('.huge-go');await H.wait_for_selector('.ring')
    async def remote_after_change(): # ביקורת: אם משהו בחדר השתנה אחרי חיבור השלט, הוא נשמר
      H=await page();pin=await host(H);await H.evaluate("()=>{const o=qr.svg;qr.svg=x=>{window.last=x;return o(x)}}");await H.click('[data-do=pad]');u=await H.evaluate('last');R=await page();await R.goto(u);await R.wait_for_selector('.pad');await join(await page(),pin);await asyncio.sleep(1);await H.reload();await H.wait_for_selector('.gate .big');await asyncio.sleep(4);assert await R.query_selector('.huge-go')
    async def stale_seat_new_qr():
      A=await page();a=await host(A);c=await ctx();k=await page(c);await join(k,a);await k.close();B=await page();d=await host(B);k=await page(c);await join(k,d,3);await k.reload();await k.wait_for_selector('text=אתם בפנים');assert '1 במשחק' in await B.inner_text('body') or await B.query_selector('text=1')
    async def same_tab_qr(): # הדפדפן ממחזר לשונית פתוחה של האתר: רק ה-hash משתנה
      H=await page();pin=await host(H);k=await page();await k.goto(U);await k.goto(U+'#'+pin);await k.wait_for_selector('text=מי אתם היום',timeout=6000)
    async def ex_host_plays(): # מי שאירח בשלוש השעות האחרונות מצטרף כשחקן ומרענן
      c=await ctx();x=await page(c);old=await host(x);await asyncio.sleep(1);await x.close();H=await page();pin=await host(H);k=await page(c);await join(k,pin);await k.reload();await asyncio.sleep(3);t=await body(k);assert 'אתם בפנים' in t,f'אחרי רענון השחקן רואה: {t} (חדר ישן {old}, חדר נוכחי {pin})'
    async def duplicate_host():
      c=await ctx();H=await page(c);pin=await host(H);k=await page();await join(k,pin,0);await asyncio.sleep(.6);D=await page(c);await D.goto(U);await asyncio.sleep(3);t=await body(D);k2=await page();await join(k2,pin,1);await asyncio.sleep(1)
      n=await H.evaluate("document.body.innerText.includes('תמר')"),await D.evaluate("document.body.innerText.includes('תמר')");await H.click('[data-do=next]');await asyncio.sleep(1);s=(await k.query_selector('.intro,.tile') is not None,await k2.query_selector('.intro,.tile') is not None)
      assert n[0] and all(s),f'הלשונית השנייה: {t} | השחקן השני נראה אצל (מקורי, כפול)={n} | קיבלו שאלה כשהמקורי לחץ התחלה (שחקן 1, שחקן 2)={s}'
    async def nick_during_host_reload():
      H=await page();pin=await host(H);k=await page();await nick(k,pin);await H.reload();await H.wait_for_selector('.gate .big');await asyncio.sleep(2)
      for _ in range(2):
        if await k.query_selector('text=אתם בפנים'):break
        await k.click('text=זה אני');await asyncio.sleep(9)
      t=await body(k);assert 'אתם בפנים' in t,f'אחרי שני ניסיונות: {t[-60:]}'
    async def big_quiz_reload():
      H=await page();await H.goto(U);await H.evaluate("q=>localStorage.setItem('mi:quizzes',JSON.stringify([{...q,id:'l1'}]))",quiz(20,20));await H.reload();await H.click('[data-do=setup] >> nth=0');await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big');await asyncio.sleep(1.5);n=await H.evaluate("(localStorage.getItem('mi:room')||'').length");await H.reload();await asyncio.sleep(3);t=await body(H);assert pin in t,f'mi:room={n} תווים, אחרי רענון: {t[:80]}'
    async def evil_host():
      H=await page();await H.goto(U);await H.evaluate("()=>{const o=Engine.Room.prototype.view;Engine.Room.prototype.view=function(r,i){const v=o.call(this,r,i);if(r==='player'&&v.me)v.me.score='<img src=x onerror=\"window.pwned=1\">';return v}}")
      await H.click('[data-do=setup] >> nth=0');await H.click('[data-do=paste]');await H.fill('#js',json.dumps(quiz()));await H.click('form .go');await H.uncheck('#o-approve');await H.click('[data-do=open]');pin=await H.inner_text('.gate .big');k=await page();await join(k,pin);await asyncio.sleep(1);assert not await k.evaluate('window.pwned'),'קוד של המארח רץ בדפדפן של השחקן'
    async def offline_close():
      H=await page();pin=await host(H);c=await ctx();k=await page(c);await join(k,pin);await k.close();await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]');t=time.time();k=await page(c);await k.goto(U);await k.wait_for_selector('text=החדר נסגר',timeout=100000);print('    שניות עד "החדר נסגר":',round(time.time()-t))
    async def ghost_link(): # הקישור נופל בזמן resume, ואז השחקן יוצא
      H=await page();await H.goto(U);await H.evaluate("()=>{const o=Net.host;window.ls=[];Net.host=(p,t,on)=>o(p,t,{...on,peer(l){on.peer(l);const h=l.onMsg;l.onMsg=m=>{if(m.op==='resume'){ls.push(l);if(ls.length===1)return l.close()}h(m)}}})}")
      await H.click('[data-do=setup] >> nth=0');await H.click('[data-do=paste]');await H.fill('#js',json.dumps(quiz()));await H.click('form .go');await H.uncheck('#o-approve');await H.click('[data-do=open]');pin=await H.inner_text('.gate .big');k=await page();await join(k,pin);k2=await page();await join(k2,pin,1);await k.reload();await k.wait_for_selector('text=אתם בפנים');await asyncio.sleep(14);n=await H.evaluate('ls.length')
      await k.click('[data-do=leave]');await k.click('[data-do=home]');await H.click('[data-do=next]');await asyncio.sleep(2);t=await body(k);assert n==2 and 'הצטרפות' in t,f'{n-1} קישורים פתוחים לאותו שחקן. אחרי יציאה למסך הבית: {t[:60]}'
    async def join_many(): # הצטרפות חייבת להצליח בכל פעם, לא רק ברוב הפעמים
      H=await page();pin=await host(H)
      for i in range(24):k=await page();await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i%8}');await k.click(f'.chips button >> nth={i//8}');await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');await k.context.close()
    async def instant_reload(): # רענון ברגע שהחדר מופיע, שוב ושוב
      for _ in range(8):
        H=await page();pin=await host(H)
        for _ in range(2):await H.reload();await H.wait_for_selector('.gate .big');assert await H.inner_text('.gate .big')==pin
        await H.context.close()
    for f in [guide_screen,reveal_big,warm_room,instant_reload,join_many,approve_flow,kick_and_close,late_joiner_bar,malicious,remote_reuse,remote_after_change,stale_seat_new_qr,same_tab_qr,ex_host_plays,duplicate_host,nick_during_host_reload,big_quiz_reload,evil_host,offline_close,ghost_link]:
      if ONLY and f.__name__ not in ONLY:continue
      try:await f();print('PASS',f.__name__,flush=True)
      except Exception as e:why=(str(e) or repr(e))[:420].replace('\n',' ');fails.append(f.__name__+': '+why);print('FAIL',f.__name__,why,flush=True)
      for c in b.contexts:await c.close()
  finally:srv.terminate()
  print('failed',fails);sys.exit(bool(fails))
asyncio.run(main())
