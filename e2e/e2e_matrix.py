"""כל תשעת סוגי השאלות בכל ששת המצבים, מול המחשב, עם הגדרות מתחלפות. בכל מסך ובכל צד: בלי שגיאות, בלי גלילה לצד, בלי מסך ריק ובלי טקסט שבור. ואז הנושאים המוכנים בכל הסגנונות.
הרצה: python3 e2e_matrix.py <תיקיית הפרויקט>"""
import asyncio,base64,io,json,os,shutil,subprocess,sys,tempfile
from PIL import Image
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);PORT=3496;U=f'http://127.0.0.1:{PORT}/';OUT=tempfile.mkdtemp(prefix='matrix-')
buf=io.BytesIO();Image.new('RGB',(300,180),(120,180,220)).save(buf,'JPEG');PIC='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode()
LONG='תשובה ארוכה במיוחד שבודקת שהטקסט נכנס לכפתור בלי להיחתך'
QS=[dict(type='choice',text='מה צורת העבר של go?',options=['goed','goes','going','went'],correct=3),dict(type='tf',text='השמש זורחת במזרח',options=['נכון','לא נכון'],correct=0),
 dict(type='multi',text='אילו מהם פירות?',options=['תפוח','כיסא','ענבים',LONG],correct=[0,2]),dict(type='order',text='סדרו מהקטן לגדול',options=['נמלה','חתול','סוס','פיל'],correct=[0,1,2,3]),
 dict(type='typed',text='מהי בירת ישראל?',options=['ירושלים'],correct=0),dict(type='number',text='כמה ימים יש בשנה רגילה?',options=[],correct=365,margin=0,closest=True),
 dict(type='poll',text='איזו עונה אתם הכי אוהבים?',options=['קיץ','חורף','אביב','סתיו'],correct=0),dict(type='open',text='מה הדבר הכי מצחיק שקרה לכם?',options=[],correct=0),
 dict(type='pin',text='איפה האמצע?',options=[],correct=dict(x=.5,y=.5),r=.15,image=PIC)]
for q in QS:q['seconds']=60;q['explain']='הסבר קצר.'
MODES=['classic','survive','together','treasure','sure','bluff']
SETS=[dict(teams=0,helps=True,board=True,pace='fast',emotes=True),dict(teams=0,helps=True,board=True,pace='fast',emotes=True),dict(teams=0,helps=True,board=False,pace='open',emotes=True),dict(teams=3,helps=True,board=True,pace='fast',emotes=False),dict(teams=2,helps=False,board=True,pace='calm',emotes=True),dict(teams=0,helps=False,board=False,pace='fast',emotes=True)]
CHECK='''()=>{const bad=[],t=document.getElementById('app').innerText;if(t.trim().length<8)bad.push('מסך ריק');if(/undefined|NaN|\\[object|null/.test(t))bad.push('טקסט שבור: '+t.match(/.{0,25}(undefined|NaN|\\[object|null).{0,15}/)[0]);if(document.documentElement.scrollWidth>innerWidth+1)bad.push('גלילה לצד '+document.documentElement.scrollWidth+' מתוך '+innerWidth+': '+[...document.querySelectorAll('#app *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1)}).slice(-3).map(e=>e.outerHTML.slice(0,110)).join(' | '));
for(const b of document.querySelectorAll('#app button,#app input')){if(!b.checkVisibility({visibilityProperty:true}))continue;const r=b.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>innerWidth+1)&&!b.closest('.emotes,.film,.chips,.scroll,.tabs,.nick .pick'))bad.push('מחוץ למסך: '+(b.innerText||b.getAttribute('aria-label')||b.outerHTML).slice(0,90)+' '+Math.round(r.left)+'..'+Math.round(r.right)+' מתוך '+innerWidth);if(r.width&&b.tagName=='BUTTON'&&!(b.textContent||b.getAttribute('aria-label')||b.title).trim())bad.push('כפתור בלי שם: '+b.outerHTML.slice(0,90))}return bad}'''
found={};shots=set();joined=[]
async def look(x,where):
  for b in await x.evaluate(CHECK):found.setdefault(b,where)
  k=where.split('|',1)[1]
  if k not in shots:shots.add(k);await x.screenshot(path=f'{OUT}/{len(shots):03d}_{k.replace("|","_").replace("/","")}.png')
async def answer(x):
  """עונים כמו ילד: מה שמופיע על המסך, לפי סוג השאלה. מחזיר מה נעשה"""
  q='.phone '
  if await x.locator(q+'[data-do=sure]').count():await x.locator(q+'[data-do=sure]').nth(1).click()
  if await x.locator(q+'#ta').count():await x.fill('#ta','365' if await x.locator('#ta[inputmode=decimal]').count() else 'ירושלים');await x.click(q+'form button.go');return 'write'
  if await x.locator(q+'.pinpic[data-do]').count():await x.click(q+'.pinpic');return 'pin'
  if await x.locator(q+'[data-do=put]').count():
    while await x.locator(q+'[data-do=put]').count():await x.click(q+'[data-do=put] >> nth=0')
    return 'order'
  if await x.locator(q+'[data-do=tog]').count():
    if await x.locator(q+'[data-do=tog][aria-pressed=true]').count():return
    await x.click(q+'[data-do=tog] >> nth=0');await x.click(q+'[data-do=sendMulti]');return 'multi'
  if await x.locator(q+'[data-do=answer]:not([disabled])').count():await x.click(q+'[data-do=answer]:not([disabled]) >> nth=0');return 'tap'
  if await x.locator(q+'[data-do=chest]').count():await x.click(q+'[data-do=chest] >> nth=0');return 'chest'
async def game(b,mode,cfg,size,errs,quiz=None,tag=''):
  c=await b.new_context(viewport=dict(width=size[0],height=size[1]),reduced_motion='reduce');x=await c.new_page();x.on('pageerror',lambda e:errs.append(f'{mode}{tag}: {e}'));await x.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort())
  await x.goto(U);await x.evaluate('([q,o])=>{localStorage.clear();localStorage.setItem("mi:quizzes",JSON.stringify([q]));localStorage.setItem("mi:opts",JSON.stringify({v:31,where:"room",second:true,auto:false,...o}))}',[quiz or dict(id='m',title='כל הסוגים',questions=QS),{**cfg,'mode':mode}]);await x.reload()
  await x.click('[data-do=setup]');await look(x,f'{mode}|setup');await x.click('[data-do=bots]');side=lambda s:x.click(f'[data-do=side][data-v={s}]');await look(x,f'{mode}|lobby|host')
  await side('player');await look(x,f'{mode}|nick');await x.click('.pick button >> nth=3');await x.click('text=זה אני');await look(x,f'{mode}|lobby|player');await side('host');await x.wait_for_function("()=>document.querySelectorAll('.kid').length>=7",timeout=9000);acts=[];last=None;stuck=0
  for n in range(160):
    phase=await x.evaluate("()=>document.querySelector('.fin,.podium')?'ended':document.querySelector('.show')?.className+'|'+(document.querySelector('.show .ask,.show h1')?.textContent||'')+'|'+!!document.querySelector('.n')+'|'+!!document.querySelector('.tiles,.slots,.pinpic,.solved')")
    if phase=='ended':break
    stuck=stuck+1 if phase==last else 0;last=phase;assert stuck<14,f'{mode}{tag} נתקע: {phase}'
    if n==2:joined.append(await x.locator('[data-do=approveAll]').count()==0)
    kind=await x.evaluate("()=>[document.querySelector('.tiles')?'tiles':'',document.querySelector('.slots')?'slots':'',document.querySelector('.pinpic')?'pin':'',document.querySelector('.solved')?'solved':'',document.querySelector('.n')?'n':'',document.querySelector('.rank')?'rank':''].join('')")
    await look(x,f'{mode}|host|{kind}');await side('player');await look(x,f'{mode}|player|{kind}');a=await answer(x)
    if a:acts.append(a);await x.wait_for_timeout(60);await look(x,f'{mode}|player|{kind}|after-{a}')
    h=x.locator('.phone [data-do=help]')
    if n%5==0 and await h.count():await h.first.click()
    await side('host')
    if await x.locator('[data-do=next]:not([disabled])').count():await x.click('[data-do=next]:not([disabled])')
    await x.wait_for_timeout(120)
  else:raise AssertionError(f'{mode}{tag}: המשחק לא הסתיים')
  await look(x,f'{mode}|host|ended');await side('player');await look(x,f'{mode}|player|ended');await c.close();return acts
async def main():
  site=tempfile.mkdtemp();subprocess.run(['node',ROOT+'/build-demo.js',site+'/index.html','https://example.com/'],check=True,cwd=ROOT);shutil.copytree(ROOT+'/public/words',site+'/words')
  web=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--bind','127.0.0.1','-d',site],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);errs=[]
  try:
   await asyncio.sleep(1)
   async with P() as p:
    b=await p.chromium.launch();sizes=[(1280,720),(390,780),(360,640),(1024,768),(844,390),(320,568)]
    for i,(m,cfg) in enumerate(zip(MODES,SETS)):
      for size in(sizes[i],sizes[(i+1)%6]):
        acts=await game(b,m,cfg,size,errs);print(m,size,len(acts),sorted(set(acts)),flush=True);need={'write','tap','multi','order','pin'}-({'pin'} if m=='bluff' else set());assert need<=set(acts),(m,need-set(acts))
    # כל נושא מוכן בכל סגנון, בכל רמה: נבנה, וכל שאלה מוצגת
    x=await (await b.new_context(viewport=dict(width=390,height=780))).new_page();x.on('pageerror',lambda e:errs.append('bank: '+str(e)));await x.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort());await x.goto(U)
    for s in('parasha','math','geometry','english','science','geography','media','odd'):
      await x.goto(U);await x.click('[data-do=setup]');await x.click(f'[data-do=subject][data-v={s}]')
      for st in('choice','tf','typed','mix'):
        if not await x.locator(f'[data-do=style][data-v={st}]').count():continue
        await x.click(f'[data-do=style][data-v={st}]')
        for g in range(1,7):
          if await x.locator(f'[data-do=grade][data-i="{g}"]').count():await x.click(f'[data-do=grade][data-i="{g}"]')
          await look(x,f'bank|{s}|{st}');assert '(0' not in await x.inner_text('[data-do=compose]'),(s,st,g)
      await x.click('[data-do=compose]');await x.wait_for_selector('.dock [data-do=bots]');await look(x,f'bank|{s}|made');q=await x.evaluate("()=>JSON.parse(localStorage.getItem('mi:quizzes'))[0]");assert len(q['questions'])>=10,(s,len(q['questions']))
      await game(b,'classic',dict(teams=0,helps=False,board=False,pace='fast',emotes=True),(390,780),errs,q,' '+s);print('subject',s,flush=True)
   assert joined and all(joined),'שחקני המחשב לא הצטרפו למשחק'
   assert not errs,errs[:6];assert not found,json.dumps(found,ensure_ascii=False,indent=1)[:3500];print('matrix ok',len(shots),OUT)
  finally:
    web.kill()
    if found:print('ממצאים:',json.dumps(found,ensure_ascii=False)[:3000],OUT)
if __name__=='__main__':asyncio.run(main())
