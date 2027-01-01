# בודק את האתר החי מול שירות ההיכרות האמיתי: משחק בין Chrome, Safari ו-Firefox, וקוד שלא קיים. הרצה: python3 live.py <כתובת האתר>
import asyncio,sys,json,os
from playwright.async_api import async_playwright as P
U=sys.argv[1]
LOG="""(()=>{const l=(...a)=>console.log('NET',...a),W=WebSocket;window.WebSocket=class extends W{constructor(u){super(u);l('ws',u.slice(0,90));this.addEventListener('message',e=>l('<',String(e.data).slice(0,170)));this.addEventListener('close',e=>l('close',e.code,e.reason));this.addEventListener('error',()=>l('error'))}send(d){d.includes('HEARTBEAT')||l('>',d.slice(0,170));super.send(d)}};
const R=RTCPeerConnection;window.RTCPeerConnection=class extends R{constructor(c){super(c);this.addEventListener('iceconnectionstatechange',()=>l('ice',this.iceConnectionState));this.addEventListener('icecandidateerror',e=>l('iceerr',e.url,e.errorCode,e.errorText))}}})()"""
async def game(p,name,engines):
  bs=[];errs=[];net=[]
  async def pg(kind,w,h):
    b=await getattr(p,kind).launch();bs.append(b);c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page()
    who=len(bs);await c.add_init_script(LOG);x.on('console',lambda m:'NET' in m.text and net.append(f'[{who}] '+m.text[4:]))
    x.on('pageerror',lambda e:errs.append(str(e)));return x
  try:
    H=await pg(engines[0],1280,720);await H.goto(U);await H.click('[data-do=setup]');await H.click('[data-do=subject][data-v=math]');await H.click('[data-do=compose]');await H.wait_for_selector('text=איך משחקים?');await H.uncheck('#o-approve');await H.click('[data-do=open]')
    pin=await H.inner_text('.gate .big',timeout=30000);ks=[]
    for i,e in enumerate(engines[1:]):
      k=await pg(e,390,780);await k.goto(U+'#'+pin);await k.click(f'.pick button >> nth={i}',timeout=35000);await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    w=await pg('chromium',390,780);await w.goto(U+'#'+('111112' if pin!='111112' else '111113'));await w.wait_for_selector('text=לא מצאנו משחק',timeout=26000)
    await H.click('[data-do=next]')
    for k in ks:await k.click('.tile >> nth=0',timeout=15000)
    await H.wait_for_selector('.n',timeout=15000);t=await H.inner_text('body');assert f'מתוך {len(ks)} ידעו' in t
    await H.dblclick('[data-do=end]');await H.dblclick('[data-do=close]')
    for k in ks:await k.wait_for_selector('text=החדר נסגר')
    print('עבר:',name,engines,'שגיאות:',errs,flush=True);return not errs
  except Exception as e:print('נכשל:',name,engines,str(e)[:300],errs,flush=True);print('\n'.join('  יומן '+x for x in net[:45]),flush=True);return False
  finally:
    for b in bs:await b.close()
# מסד הנתונים האמיתי: השאלות נקראות, החידונים סגורים למי שלא נכנס, ואפשר לפתוח חשבון בלי אימייל אישור
async def database(p):
  b=await p.chromium.launch()
  try:
    x=await b.new_page();await x.goto(U);r=await x.evaluate('''async()=>{const c=window.MI_CLOUD;if(!c)return null;const g=(p,o={})=>fetch(c.url+p,{...o,headers:{apikey:c.key,...o.headers}}),q=await g('/rest/v1/questions?select=id&limit=1000&offset=1000'),z=await g('/rest/v1/quizzes?select=id'),w=await g('/rest/v1/questions?id=eq.none',{method:'DELETE'}),s=await (await g('/auth/v1/settings')).json();return {read:q.status,n:q.ok?(await q.json()).length:0,quizzes:z.status,write:w.status,signup:!s.disable_signup,auto:s.mailer_autoconfirm}}''')
    want=bool(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','cloud.json')))['url'])
    ok=not want if r is None else r['read']==200 and r['n']>0 and r['quizzes'] in (401,403) and r['write'] in (401,403);print('עבר:' if ok else 'נכשל:','מסד הנתונים',r,flush=True)
    if r and not (r['signup'] and r['auto']):print('שימו לב: אי אפשר לפתוח חשבון בלי אימייל אישור. מכבים את Confirm email ב-Supabase',flush=True)
    return ok
  except Exception as e:print('נכשל: מסד הנתונים',str(e)[:300],flush=True);return False
  finally:await b.close()
async def main():
  async with P() as p:
    direct=await game(p,'חיבור ישיר',['chromium','chromium','webkit','firefox']);host=await game(p,'מארח ב-Safari',['webkit','chromium','webkit'])
    data=await database(p);sys.exit(0 if direct and host and data else 1)
asyncio.run(main())
