# מעבר נושא באמצע משחק, כמות שאלות לנושא, דוב מתוק ודוב חמוד, ומסך משתתף בלי ריצוד. הרצה: python3 e2e_swap.py <תיקיית הפרויקט>
import os,sys,json,asyncio,subprocess,tempfile
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]); B='http://localhost:3337'
# בכל פריים: הניקוד שמוצג, והשקיפות של השאלה
WATCH='''()=>{window.__s=[];window.__o=[];const f=()=>{const s=document.querySelector('.score'),a=document.querySelector('.ask');if(s)__s.push(+s.textContent);if(a&&document.querySelector('.tile'))__o.push(+getComputedStyle(a).opacity);requestAnimationFrame(f)};f()}'''
BANK=json.load(open(ROOT+'/bank.json',encoding='utf8'))
# השאלה שייכת לסדרה, גם כשהיא מוצגת כנכון או לא נכון
def of_show(text,show): return any(q['topic']==show and (text.strip()==q['text'] or text.strip() in [q['tf'].replace('{}',o) for o in q['options']]) for q in BANK if q['subject']=='media')
async def main():
  srv=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':os.environ['PATH'],'PORT':'3337','HOST_PASSWORD':'t','DATA_DIR':tempfile.mkdtemp()},stdout=subprocess.DEVNULL)
  await asyncio.sleep(1); errs=[]
  try:
   async with P() as p:
    b=await p.chromium.launch()
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and errs.append(m.text));return x
    H=await pg(1280,720); await H.goto(B+'/#host'); await H.fill('#pw','t'); await H.click('text=כניסה >> nth=-1'); await H.wait_for_selector('text=החידונים שלי')
    # סדרה אחת במדיה: הרשימה, הכמות שיש, וההחלפה לנושא אחר מאפסת אותה
    await H.click('[data-do=subject][data-v=media]'); await H.wait_for_selector('#sh'); assert await H.locator('#sh option').count()==14 and await H.input_value('#sh')==''
    await H.select_option('#sh','כן, הסגנית'); await H.select_option('#ct','100'); own=[q for q in BANK if q['subject']=='media' and q['topic']=='כן, הסגנית']; t=await H.inner_text('#app'); assert f'כן, הסגנית: במאגר יש {len(own)} שאלות' in t and f'{len(own)} שאלות' in await H.inner_text('[data-do=compose]'),t
    assert await H.locator('.qrow').count()==len(own); await H.screenshot(path='/tmp/w_show.png',full_page=True); await H.set_viewport_size({'width':360,'height':640}); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.screenshot(path='/tmp/w_show_s.png',full_page=True); await H.set_viewport_size({'width':1280,'height':720})
    await H.select_option('#ct','10'); await H.click('[data-do=compose]'); await H.wait_for_selector('.quiz:has-text("כן, הסגנית")')
    made=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions']; assert len(made)==10 and all(of_show(q['text'],'כן, הסגנית') for q in made),made
    await H.click('[data-do=subject][data-v=media]'); await H.wait_for_selector('#sh'); assert await H.input_value('#sh')==''
    # תרגול לבד עם סדרה
    T=await pg(360,740); await T.goto(B+'/'); await T.click('[data-do=train]'); await T.click('[data-do=subj][data-v=media]'); await T.click('[data-do=subj][data-v=parasha]'); await T.select_option('#sh','דוד חיים'); await T.wait_for_selector('.near'); await T.screenshot(path='/tmp/w_show_train.png'); await T.click('[data-do=drill]')
    for _ in range(4): await T.wait_for_selector('.tile'); q=await T.inner_text('.ask'); assert of_show(q,'דוד חיים'),q; await T.click('.tile >> nth=0'); await T.click('[data-do=more]')
    await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=media]'); assert not await H.query_selector('#sh')
    await H.wait_for_selector('#ct'); assert await H.locator('#ct option').all_inner_texts()==[str(n) for n in range(10,101,10)]
    # ספר שלם, ופרשה שמושלמת מאותו ספר
    await H.click('[data-do=subj][data-v=parasha]'); await H.click('[data-do=subj][data-v=math]'); await H.select_option('#bk','ספר שמות'); await H.select_option('#ct','50'); assert '50 שאלות' in await H.inner_text('[data-do=compose]'); assert await H.locator('#tp option').count()==12; await H.screenshot(path='/tmp/w_book.png')
    await H.select_option('#tp','יתרו'); assert 'מפרשות קרובות בספר שמות' in await H.inner_text('#app'); await H.select_option('#tp','ספר שמות'); assert await H.input_value('#bk')=='ספר שמות'; await H.select_option('#bk',''); await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=parasha]')
    await H.click('[data-do=subj][data-v=history]'); await H.select_option('#ct','100'); assert '200 שאלות' in await H.inner_text('[data-do=compose]'); assert 'מהרמות הקרובות' in await H.inner_text('#app'); await H.screenshot(path='/tmp/w_count.png')
    await H.select_option('#ct','10'); await H.click('[data-do=style][data-v=tf]'); await H.click('[data-do=compose]'); await H.click('text=פתיחת חדר'); pin=await H.inner_text('.gate .big')
    mine=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions']; tf=[q['correct'] for q in mine if q['type']=='tf']; assert len(tf)>=10 and abs(tf.count(0)-tf.count(1))<=1,('נכון ולא נכון לא מאוזנים',tf)
    ks=[]
    for t in ('מתוק','חמוד'):
      # הדפדפן יכול לתת לאנימציה זמן מוקדם מרגע ההתחלה שלה. כאן זה קורה תמיד, והניקוד לא יורד מתחת למה שהיה
      k=await pg(390,780); await k.add_init_script('{const r=requestAnimationFrame;window.requestAnimationFrame=f=>r(t=>f(t-40))}'); await k.goto(f'{B}/#{pin}'); await k.click('.pick button >> nth=9'); await k.click(f'.chips button:text-is("{t}")'); await k.click('text=זה אני'); await k.wait_for_selector('text=מחכים לאישור'); ks.append(k)
    await H.click('text=לאשר את כולם'); names=await H.locator('.kid > span').all_inner_texts(); assert sorted(names)==['דוב חמוד','דוב מתוק'],names
    for k in ks: await k.evaluate(WATCH)
    await H.click('[data-do=next]')
    async def play():
      await ks[0].wait_for_selector('.tile',timeout=9000); q=await ks[0].inner_text('.ask')
      await ks[0].click('.tile >> nth=0'); await ks[1].click('.tile >> nth=1'); await H.wait_for_selector('.bar .go:text-is("הבא")',timeout=15000); await asyncio.sleep(1); return q
    q=await play(); assert 'התשובה:' not in q and 'האם' in q,q
    tall=await ks[0].evaluate("()=>getComputedStyle(document.querySelector('.ask')||document.body).whiteSpace")
    await H.click('[data-do=next]'); await play(); before=[await k.inner_text('.score') for k in ks]
    await H.click('[data-do=next]'); await ks[0].wait_for_selector('.tile',timeout=9000); await ks[0].screenshot(path='/tmp/w_line.png')
    # פתיחת הבחירה עוצרת את השעון, רווח לא מדלג, וביטול ממשיך
    await H.click('[data-do=swapOn]'); await H.wait_for_selector('.swapbox'); await ks[0].wait_for_selector('text=המארח עצר את השעון'); await H.keyboard.press('Escape'); await ks[0].wait_for_selector('text=המארח עצר את השעון',state='detached')
    await H.click('[data-do=swapOn]'); await H.click('.swapbox [data-v=english]'); await H.click('.swapbox [data-v=math]'); await H.click('.swapbox [data-v=history]'); await H.screenshot(path='/tmp/w_swap.png'); await H.set_viewport_size({'width':360,'height':640}); await H.screenshot(path='/tmp/w_swap_s.png'); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=שאלה 3 מתוך 12'); await play()
    after=[await k.inner_text('.score') for k in ks]; assert all(int(a)>=int(x) for a,x in zip(after,before)),(before,after)
    for k in ks:
      s=await k.evaluate('__s'); drops=[(x,y) for x,y in zip(s,s[1:]) if y<x]; assert not drops,('הניקוד ירד על המסך',drops[:5])
      o=await k.evaluate('__o'); assert o and min(o)==1,('השאלה נעלמה כשהתשובות נפתחו',min(o))
    # אחרי רענון של המארח אין סיסמה, ועדיין אפשר לעבור נושא
    await H.reload(); await H.click('[data-do=swapOn]'); await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=שאלה 4 מתוך 13')
    await H.click('[data-do=end]'); await H.click('[data-do=end]'); await H.wait_for_selector('text=משחק נוסף'); await H.click('[data-do=swapOn]'); await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=2 במשחק')
    # כשהבחירה פתוחה המשחק לא ממשיך לבד מתחתיה, גם אם נפתחה בספירה 3-2-1. ורענון בזמן שהיא פתוחה לא מכבה את ההמשך האוטומטי
    VIEW='''async()=>{const s=JSON.parse(localStorage['mi:seat']),r=(await fetch(`/api/rooms/${s.pin}/events?t=${s.token}`)).body.getReader();let t='',m;while(!(m=/data: (\\{.*\\})\\n\\n/.exec(t)))t+=new TextDecoder().decode((await r.read()).value);r.cancel();return JSON.parse(m[1])}'''
    bugs=[]; await H.click('[data-do=next]'); await H.click('[data-do=swapOn]'); await H.wait_for_selector('.swapbox'); await asyncio.sleep(4.5); v=await H.evaluate(VIEW)
    if v['phase']!='ready' or not v['holding']: bugs.append('הבחירה פתוחה, והמשחק ממשיך מתחתיה')
    await H.click('[data-do=swapOff]'); await ks[0].wait_for_selector('.tile',timeout=9000); v=await H.evaluate(VIEW); assert v['phase']=='active' and v['paused'] is None,v
    await H.evaluate("()=>{const b=document.querySelector('[data-do=swapOn]');b.click();b.click()}"); await H.wait_for_selector('.swapbox'); await asyncio.sleep(.7); v=await H.evaluate(VIEW)
    if v['paused'] is None: bugs.append('לחיצה כפולה השאירה את השעון רץ')
    await H.reload(); await H.wait_for_selector('.bar'); await asyncio.sleep(1); v=await H.evaluate(VIEW)
    if v['paused'] is not None: bugs.append('רענון כשהבחירה פתוחה השאיר את השעון עצור')
    if v['phase']=='active':
      for k in ks: await k.click('.tile >> nth=0')
      await H.wait_for_selector('.bar .go:text-is("הבא")',timeout=15000); v=await H.evaluate(VIEW)
    assert v['phase']=='reveal' and v['autoAt'],v
    await H.click('[data-do=swapOn]'); await H.wait_for_selector('.swapbox'); await asyncio.sleep(.5); await H.reload(); await H.wait_for_selector('.bar'); await asyncio.sleep(1); v=await H.evaluate(VIEW)
    if not v['autoAt']: bugs.append('רענון כשהבחירה פתוחה כיבה את ההמשך האוטומטי')
    assert not bugs,bugs
    # מעבר באמצע משחק לסדרה אחת
    await H.click('[data-do=swapOn]'); await H.click('.swapbox [data-v=media]')
    for v in await H.evaluate("()=>[...document.querySelectorAll('.swapbox [data-do=subj][aria-pressed=true]')].map(b=>b.dataset.v).filter(v=>v!=='media')"): await H.click(f'.swapbox [data-v={v}]')
    await H.select_option('.swapbox #sh','כראמל'); t=await H.inner_text('.swapbox'); assert 'עוברים (10 שאלות)' in t,t; await H.screenshot(path='/tmp/w_swap_show.png'); await H.set_viewport_size({'width':360,'height':640}); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.screenshot(path='/tmp/w_swap_show_s.png'); await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=swapGo]')
    for i in range(2):
      q=await play(); assert of_show(q,'כראמל'),q
      if not i: await H.click('[data-do=next]')
    print('ws',tall,'scores',before,after)
  finally: srv.terminate()
  print('errors',set(errs) or 'set()')
asyncio.run(main())
