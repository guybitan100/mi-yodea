# משחק מלא: מארח ושלושה טלפונים, רענון, סיבוב שני וסיום. הרצה: python3 e2e_game.py <תיקיית הפרויקט> <demo.html>
import os,sys;ROOT=os.path.abspath(sys.argv[1]);DEMO='file://'+os.path.abspath(sys.argv[2])
import asyncio,subprocess,re,sys
from playwright.async_api import async_playwright as P
async def main():
  srv=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':__import__('os').environ['PATH'],'PORT':'3111','HOST_PASSWORD':'t','DATA_DIR':'/tmp/e2e-data'},stdout=subprocess.DEVNULL)
  await asyncio.sleep(1); B='http://localhost:3111'
  try:
   async with P() as p:
    b=await p.chromium.launch(); errs=[]
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and errs.append(m.text));return x
    H=await pg(1280,720); await H.goto(B+'/#host'); await H.fill('#pw','t'); await H.click('text=כניסה >> nth=-1'); await H.wait_for_selector('text=החידונים שלי'); await H.click('[data-do=paste]'); await H.fill('#js',open(ROOT+'/test/fixtures/quiz.json').read()); await H.click('form .go'); await H.wait_for_selector('text=איך משחקים?'); await H.screenshot(path='/tmp/s1.png',full_page=True)
    await H.click('text=פתיחת חדר'); await H.wait_for_selector('.gate .big'); pin=await H.inner_text('.gate .big')
    ks=[]
    for i in range(3):
      k=await pg(390,780); await k.goto(f'{B}/#{pin}'); await k.wait_for_selector('.pick'); 
      if i==0: await k.screenshot(path='/tmp/p1.png')
      await k.click(f'.pick button >> nth={i}'); await k.click('text=זה אני'); await k.wait_for_selector('text=מחכים לאישור'); ks.append(k)
    await asyncio.sleep(.3); await H.click('.kid.wait button >> nth=0'); await asyncio.sleep(.4); await H.screenshot(path='/tmp/s2.png')
    await H.click('text=לאשר את כולם'); await asyncio.sleep(.3); await H.click('text=מתחילים')
    seen=set()
    for r in range(16):
      await H.wait_for_selector('text=סגירת השאלה',timeout=9000); q=await H.inner_text('.ask >> nth=0'); order=await H.query_selector('.slots')
      for i,k in enumerate(ks):
        if order:
          for _ in range(4): await k.click('.slots button[data-do=put] >> nth=0')
        else:
          await k.wait_for_selector('.tile',timeout=4000); n=await k.locator('.tile').count(); await k.click(f'.tile >> nth={(i*1+r)%n}')
          if r==0 and i==0: await k.click('.tile >> nth=2')
      await asyncio.sleep(.5)
      if r in(0,2,4): await H.screenshot(path=f'/tmp/h{r}.png'); await ks[0].screenshot(path=f'/tmp/k{r}.png')
      await H.wait_for_selector('.bar .go:text-is("הבא")',timeout=9000); await asyncio.sleep(.5)
      if r==0: await ks[1].reload(); await asyncio.sleep(2); print('RELOAD',errs, await ks[1].evaluate("location.href+'|'+localStorage.getItem('mi:seat')+'|'+document.getElementById('app').innerText.slice(0,200)")); await H.screenshot(path='/tmp/h0r.png'); await ks[0].screenshot(path='/tmp/k0r.png')
      await H.click('.bar .go'); await asyncio.sleep(.5)
      if await H.query_selector('text=לסיבוב השני'): await H.screenshot(path='/tmp/h2nd.png'); await H.click('.bar .go')
      if await H.query_selector('.podium'): break
    await asyncio.sleep(.6); await H.click('summary'); await H.screenshot(path='/tmp/hend.png',full_page=True); await ks[0].screenshot(path='/tmp/kend.png'); print('rounds',r+1)
    await H.dblclick('text=סגירה ומחיקה'); await ks[0].wait_for_selector('text=החדר נסגר')
    D=await pg(390,780); await D.add_init_script("localStorage.setItem('mi:look','{\"f\":3,\"c\":0,\"a\":0}')"); await D.goto(DEMO); await asyncio.sleep(.5); await D.screenshot(path='/tmp/d1.png'); await D.click('text=פתיחת משחק'); await D.click('[data-do=subject][data-v=math]'); await D.click('[data-do=compose]'); await D.click('text=פתיחת חדר'); await asyncio.sleep(2.5); await D.screenshot(path='/tmp/d2.png',full_page=True)
    await D.click('text=הטלפון שלי'); await D.click('text=זה אני'); await D.click('text=המארח ממשיך'); await D.wait_for_selector('.tile'); await D.click('.tile >> nth=2'); await D.wait_for_selector('.mid h1',timeout=15000); await D.screenshot(path='/tmp/d3.png')
    await D.click('text=מסך המארח'); await asyncio.sleep(.5); await D.screenshot(path='/tmp/d4.png'); print('overflow',await D.evaluate('document.documentElement.scrollWidth'))
    print('errors',set(errs))
  finally: srv.terminate()
asyncio.run(main())
async def ed():
  async with P() as p:
    b=await p.chromium.launch(); x=await b.new_page(viewport={'width':360,'height':740}); errs=[]; x.on('pageerror',lambda e:errs.append(str(e)))
    await x.goto(DEMO); await x.click('text=בניית חידון משלכם'); await x.click('[data-do=kind][data-v=choice]'); await x.fill('#qt','ניסיון <b>'); await x.click('text=שמירה >> nth=0'); await asyncio.sleep(.2); print('toast:',await x.inner_text('#toast'))
    await x.fill('#tx0','כמה זה 2+2?'); await x.fill('#op0-0','3'); await x.fill('#op0-1','4'); await x.click('#c0-1'); await x.select_option('#ty0','tf'); await x.select_option('#ty0','choice'); print('kept',await x.input_value('#op0-1'),await x.is_checked('#c0-1')); await x.screenshot(path='/tmp/e1.png',full_page=True)
    await x.click('text=שמירה >> nth=0'); await x.wait_for_selector('text=ניסיון <b>'); await x.click('text=פתיחת חדר'); await x.click('text=הטלפון שלי'); await x.screenshot(path='/tmp/e2.png'); await x.click('text=זה אני'); await x.click('text=המארח ממשיך'); await x.wait_for_selector('.tile'); await x.click('.tile >> nth=1'); await asyncio.sleep(.3); await x.screenshot(path='/tmp/e3.png'); await x.wait_for_selector('text=נכון!',timeout=15000); await x.click('text=המארח ממשיך'); await asyncio.sleep(1); await x.screenshot(path='/tmp/e4.png'); print(await x.evaluate('document.documentElement.scrollWidth'),errs)
asyncio.run(ed())
