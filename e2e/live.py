# בודק את האתר החי מול שירות ההיכרות האמיתי: חיבור ישיר, ואז רק דרך שרת הממסר. הרצה: python3 live.py <כתובת האתר>
import asyncio,sys
from playwright.async_api import async_playwright as P
U=sys.argv[1]
RELAY="""window.MI_ICE={iceTransportPolicy:'relay',iceServers:[{urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}]}"""
LOG="""(()=>{const l=(...a)=>console.log('NET',...a),W=WebSocket;window.WebSocket=class extends W{constructor(u){super(u);l('ws',u.slice(0,90));this.addEventListener('message',e=>l('<',String(e.data).slice(0,170)));this.addEventListener('close',e=>l('close',e.code,e.reason));this.addEventListener('error',()=>l('error'))}send(d){d.includes('HEARTBEAT')||l('>',d.slice(0,170));super.send(d)}};
const R=RTCPeerConnection;window.RTCPeerConnection=class extends R{constructor(c){super(c);this.addEventListener('iceconnectionstatechange',()=>l('ice',this.iceConnectionState));this.addEventListener('icecandidateerror',e=>l('iceerr',e.url,e.errorCode,e.errorText))}}})()"""
async def game(p,name,relay,engines):
  bs=[];errs=[];net=[]
  async def pg(kind,w,h):
    b=await getattr(p,kind).launch();bs.append(b);c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page()
    if relay:await c.add_init_script(RELAY)
    who=len(bs);await c.add_init_script(LOG);x.on('console',lambda m:'NET' in m.text and net.append(f'[{who}] '+m.text[4:]))
    x.on('pageerror',lambda e:errs.append(str(e)));return x
  try:
    H=await pg(engines[0],1280,720);await H.goto(U);await H.click('[data-do=setup]');await H.click('[data-do=subject][data-v=math]');await H.click('[data-do=compose]');await H.wait_for_selector('text=איך משחקים?');await H.uncheck('#o-approve');await H.click('[data-do=open]')
    pin=await H.inner_text('.gate .big',timeout=30000);ks=[]
    for i,e in enumerate(engines[1:]):
      k=await pg(e,390,780);await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i}',timeout=35000);await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    await H.click('[data-do=next]')
    for k in ks:await k.click('.tile >> nth=0',timeout=15000)
    await H.wait_for_selector('.n',timeout=15000);t=await H.inner_text('body');assert f'מתוך {len(ks)} ידעו' in t
    await H.click('[data-do=end]');await H.click('[data-do=close]')
    for k in ks:await k.wait_for_selector('text=החדר נסגר')
    print('עבר:',name,engines,'שגיאות:',errs,flush=True);return not errs
  except Exception as e:print('נכשל:',name,engines,str(e)[:300],errs,flush=True);print('\n'.join('  יומן '+x for x in net[:45]),flush=True);return False
  finally:
    for b in bs:await b.close()
async def main():
  async with P() as p:
    direct=await game(p,'חיבור ישיר',False,['chromium','chromium','webkit','firefox']);host=await game(p,'מארח ב-Safari',False,['webkit','chromium','webkit']);relay=await game(p,'רק דרך ממסר',True,['chromium','chromium'])
    sys.exit(0 if direct and host else 1) # הממסר הוא שירות חינמי של צד שלישי, ולכן כישלון שלו רק מדווח
asyncio.run(main())
