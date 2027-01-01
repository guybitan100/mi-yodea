# משחק בלי שרת: מארח וטלפונים בדפדפנים נפרדים, מחוברים ישירות. הרצה: python3 e2e_net.py <תיקיית הפרויקט>
import asyncio,subprocess,sys,os,json
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);U='http://localhost:3333/'
async def main():
  subprocess.run(['node',ROOT+'/build-demo.js','/tmp/net.html',U],check=True)
  srv=subprocess.Popen(['node',ROOT+'/e2e/broker.js','3333','/tmp/net.html']);await asyncio.sleep(.7)
  try:
   async with P() as p:
    b=await p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns']);errs=[]
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});await c.add_init_script("window.MI_BROKER='ws://localhost:3333/peerjs';window.MI_ICE={iceServers:[]}");x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and 'ERR_' not in m.text and errs.append(m.text));return x
    H=await pg(1280,720);await H.goto(U);await H.screenshot(path='/tmp/n_home.png')
    IMG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    big='data:image/jpeg;base64,'+'A'*90000
    qs=[dict(type='choice',text=f'שאלה {i+1}',options=['כן','לא','אולי','ככה'],correct=0,seconds=60,**({'image':IMG} if i==0 else {'image':big} if i==1 else {})) for i in range(3)]
    async def play(mode,opts=''):
      await H.click('[data-do=setup] >> nth=0') if await H.query_selector('[data-do=setup]') else None
      if not await H.query_selector('text=איך משחקים?'):
        await H.click('[data-do=paste]');await H.fill('#js',json.dumps({'title':'בדיקה','questions':qs}));await H.click('form .go');await H.wait_for_selector('text=איך משחקים?')
      await H.click(f'[data-do=mode][data-v={mode}]');await H.uncheck('#o-approve')
      if mode=='classic': # המנהל קובע זמן ומהירות
        await H.click('[data-do=pace][data-v=fast]');await H.click('[data-do=time][data-v=open]');assert not await H.query_selector('[data-do=pace]');await H.click('[data-do=time][data-v="60"]');assert await H.evaluate('(o=>o.time===60&&o.pace==="fast")(JSON.parse(localStorage["mi:opts"]))');await H.screenshot(path='/tmp/n_setup.png',full_page=True)
      elif mode=='together':assert not await H.query_selector('[data-do=pace]')
      else:await H.click('[data-do=pace][data-v=calm]')
      await H.click('[data-do=open]');await H.wait_for_selector('.gate .big');return await H.inner_text('.gate .big')
    pin=await play('classic');ks=[]
    for i in range(3):
      k=await pg(390,780)
      if i==0:
        await k.goto(U);await k.fill('#pin','111111');await k.wait_for_selector('text=לא מצאנו משחק');await k.fill('#pin',pin)
      else:await k.goto(U+'#'+pin)
      if i==1: # עיצוב פגום באחסון לא שובר את המסך
        await k.evaluate('localStorage["mi:look"]=JSON.stringify({f:null,c:"x",a:99})');await k.goto('about:blank');await k.goto(U+'#'+pin);await k.wait_for_selector('.pick button');assert 'undefined' not in await k.inner_text('form')
      await k.click(f'.pick button >> nth={i}')
      if i==2: # דמות אישית: חתול ירוק עם כיפה, שמופיעה גם במסך הגדול
        await k.click('.pick button >> nth=12');await k.click('[data-do=lookTab][data-v=c]');await k.click('.pick button >> nth=4');await k.click('[data-do=lookTab][data-v=a]');await k.click('.pick button >> nth=1');await asyncio.sleep(.3);await k.screenshot(path='/tmp/n_avatar.png',full_page=True)
        assert await k.evaluate('localStorage["mi:look"]')=='{"f":12,"c":4,"a":1}';assert 'חתול' in await k.inner_text('form');assert await k.evaluate('document.documentElement.scrollWidth')<=390
      await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    await asyncio.sleep(.5);await H.screenshot(path='/tmp/n_avlobby.png');assert await H.evaluate("""(()=>{const d=document.createElement('div');return ['','happy','think','wow'].some(m=>{d.innerHTML=Sprites.fruit(10412,m||undefined);return [...document.querySelectorAll('.fruit')].some(e=>e.innerHTML===d.firstChild.innerHTML)})})()"""),'avatar missing on host'
    print('joined 3')
    await H.click('[data-do=pad]');await H.screenshot(path='/tmp/n_pad.png')
    assert await H.evaluate("document.activeElement.dataset.do") == 'padoff'
    await H.keyboard.press('Tab');assert await H.evaluate("document.activeElement.dataset.do") == 'padoff'
    await H.keyboard.press('Shift+Tab');assert await H.evaluate("document.activeElement.dataset.do") == 'padoff'
    await H.keyboard.press('Escape');assert await H.evaluate("document.activeElement.dataset.do") == 'pad'
    await H.click('[data-do=pad]')
    R=await pg(390,780);bad=await pg(390,780);await bad.goto(U+f'#{pin}-aaaaaaaaaa');await bad.wait_for_selector('text=כבר לא בתוקף')
    key=await H.evaluate("(()=>{const o=qr.svg;let u;qr.svg=x=>{u=x;return o(x)};document.querySelector('[data-do=padoff]').click();document.querySelector('[data-do=pad]').click();return u})()")
    await R.goto(key);await R.wait_for_selector('.pad');assert not await H.query_selector('.padqr');print('remote ok')
    await ks[0].click('.emotes button >> nth=0');await H.wait_for_selector('#fly div')
    await R.click('.huge-go');await ks[0].wait_for_selector('.clock');await asyncio.sleep(.3)
    assert (await ks[0].get_attribute('.pic','src')).startswith('data:image/png')
    await ks[0].click('.tile >> nth=0')
    # רענון של המארח באמצע שאלה
    await H.reload();await H.wait_for_selector('.pinlet',timeout=15000);assert await H.inner_text('.pinlet')==pin;await H.wait_for_selector('.ring',timeout=15000);await ks[0].wait_for_selector('.tile:not(.on)',timeout=20000);await asyncio.sleep(3);print('host reload ok')
    for i,k in enumerate(ks):await k.click(f'.tile >> nth={i%2}',timeout=20000)
    await H.wait_for_selector('.n',timeout=9000);assert 'מתוך 3 ידעו' in await H.inner_text('body');print('scores',await ks[0].inner_text('.score'))
    # רענון של שחקן
    await ks[1].reload();await ks[1].wait_for_selector('text=כמעט',timeout=15000);print('player reload ok')
    await H.click('[data-do=next]');await ks[2].wait_for_selector('.clock',timeout=9000);assert len(await ks[2].get_attribute('.pic','src'))==len(big);print('big image ok')
    await H.dblclick('[data-do=end]');await ks[0].wait_for_selector('text=מקום 1');await H.dblclick('[data-do=close]')
    for k in ks:await k.wait_for_selector('text=החדר נסגר')
    await H.reload();await H.wait_for_selector('#pin');print('closed ok')
    for mode in ('survive','together','treasure','sure'):
      pin=await play(mode)
      for i,k in enumerate(ks[:2]):
        await k.goto('about:blank');await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i}');await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים')
      if mode=='survive':await H.screenshot(path='/tmp/n_lobby.png');await ks[0].screenshot(path='/tmp/n_klobby.png')
      for r in range(4):
        await H.click('[data-do=next]');await ks[0].wait_for_selector('.tile',timeout=9000)
        if mode=='sure':
          for i,k in enumerate(ks[:2]):await k.click('[data-do=sure][data-i="2"]')
          if r==0:await asyncio.sleep(.4);await ks[0].screenshot(path='/tmp/n_sure.png')
        await ks[0].click('.tile:has-text("כן")');await ks[1].click(f'.tile:has-text("{"כן" if r%2 else "לא"}")')
        await H.wait_for_selector('.n',timeout=9000);await asyncio.sleep(1)
        if r<2:
          if mode=='treasure' and r==0:await ks[0].screenshot(path='/tmp/n_chest.png');await ks[0].click('.chests button >> nth=1');await ks[0].wait_for_selector('.chests .on');await asyncio.sleep(.3)
          await H.screenshot(path=f'/tmp/n_h_{mode}{r}.png');await ks[1].screenshot(path=f'/tmp/n_k_{mode}{r}.png');await ks[0].screenshot(path=f'/tmp/n_w_{mode}{r}.png')
        if r==2:
          await H.click('[data-do=next]');await asyncio.sleep(.5)
          if await H.query_selector('.podium,.stars'):break
      if not await H.query_selector('[data-do=again]'):await H.dblclick('[data-do=end]')
      await asyncio.sleep(2.6);await H.screenshot(path=f'/tmp/n_end_{mode}.png');await ks[0].screenshot(path=f'/tmp/n_kend_{mode}.png');await H.dblclick('[data-do=close]');print(mode,'ok')
    await H.click('[data-do=bots]');await H.wait_for_selector('text=מסך המארח');print('bots ok');print('errors',set(errs))
  finally:srv.terminate()
asyncio.run(main())
