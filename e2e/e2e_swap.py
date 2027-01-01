# מעבר נושא באמצע משחק, כמות שאלות לנושא, דוב מתוק ודוב חמוד, ומסך משתתף בלי ריצוד. הרצה: python3 e2e_swap.py <תיקיית הפרויקט>
import os,sys,json,asyncio,subprocess,tempfile
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]); B='http://localhost:3337'
# בכל פריים: הניקוד שמוצג, והשקיפות של השאלה. שאלה חדשה נכנסת בהדרגה פעם אחת, ואסור לה להיעלם אחר כך
WATCH='''()=>{window.__s=[];window.__o=[];const f=()=>{const s=document.querySelector('.score'),a=document.querySelector('.ask');if(s)__s.push(+s.textContent);if(a&&document.querySelector('.tile'))__o.push([a.textContent,+getComputedStyle(a).opacity]);requestAnimationFrame(f)};f()}'''
BANK=json.load(open(ROOT+'/bank.json',encoding='utf8'))
# השאלה שייכת לסדרה, גם כשהיא מוצגת כנכון או לא נכון
def of_show(text,show): return any(q['topic']==show and (text.strip()==q['text'] or text.strip() in [q['tf'].replace('{}',o) for o in q['options']]) for q in BANK if q['subject']=='media')
# טלפון ברוחב 360: "חזרה" בשורה של הכותרת, שש הרמות בשורה אחת, הטקסט ברשימות לא נכנס מתחת לחץ, ואין גלילה לצד
LOOK='''()=>{const bad=[],R=e=>e.getBoundingClientRect(),h=document.querySelector('.setup>.row>h1'),l=h&&h.parentElement.querySelector('.link'),g=[...document.querySelectorAll('.levels button')],cx=document.createElement('canvas').getContext('2d');
if(document.documentElement.scrollWidth>innerWidth)bad.push('גלילה לצד');if(l&&(R(l).right>R(h).left+1||R(l).top>R(h).bottom||R(l).bottom<R(h).top))bad.push('"חזרה" לא ליד הכותרת');if(new Set(g.map(e=>R(e).top)).size>1)bad.push('הרמות לא בשורה אחת');
for(const s of document.querySelectorAll('select:not(.choice-native)')){const c=getComputedStyle(s);cx.font=`${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;const w=Math.max(...[...s.options].map(o=>cx.measureText(o.text).width));if(c.appearance!=='none'||parseFloat(c.paddingLeft)<40||w>s.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight))bad.push('הטקסט מתחת לחץ: '+s.id)}return bad}'''
PEND=[{'grade':3,'subject':s,'topic':'','text':t,'options':['א','ב','ג','ד'],'correct':0,'explain':'','source':'','seconds':20,'id':s,'ai':True} for s,t in (('media','שאלת מדיה שמחכה'),('math','שאלת חשבון שמחכה'))]
async def main():
  data=tempfile.mkdtemp(); json.dump({'pending':PEND},open(data+'/bank.json','w',encoding='utf8'))
  srv=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':os.environ['PATH'],'PORT':'3337','PRACTICE':'1','HOST_PASSWORD':'t','DATA_DIR':data},stdout=subprocess.DEVNULL)
  await asyncio.sleep(1); errs=[]
  try:
   async with P() as p:
    b=await p.chromium.launch()
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and errs.append(m.text));return x
    H=await pg(1280,720); await H.goto(B+'/#host'); await H.fill('#pw','t'); await H.click('text=כניסה >> nth=-1'); await H.wait_for_selector('text=החידונים שלי')
    # סדרה אחת במדיה: הרשימה, הכמות שיש, וההחלפה לנושא אחר מאפסת אותה
    await H.click('[data-do=subject][data-v=media]'); await H.wait_for_selector('#sh'); assert await H.locator('#sh option').count()==1+len({q['topic'] for q in BANK if q['subject']=='media' and q['topic']}) and await H.input_value('#sh')=='' and not await H.query_selector('[data-do=grade]')
    await H.set_viewport_size({'width':360,'height':640}); await H.click('.choice-control:has(#sh) summary'); await H.screenshot(path='/tmp/w_modern_picker.png'); await H.fill('.choice-control:has(#sh) .choice-search','דוד חיים'); assert await H.locator('.choice-control:has(#sh) [role=option]:visible').count()==1
    await H.click('.choice-control:has(#sh) [role=option]:visible'); assert await H.input_value('#sh')=='דוד חיים' and 'דוד חיים' in await H.inner_text('.choice-control:has(#sh) summary')
    await H.select_option('#sh',''); await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=subj][data-v=math]'); await H.wait_for_selector('[data-do=grade]'); assert 'הרמה לא משפיעה על שאלות המדיה' in await H.inner_text('#app'); await H.click('[data-do=subj][data-v=math]'); await H.wait_for_selector('[data-do=grade]',state='detached')
    # שאלות שמחכות לאישור: רמה מוצגת רק בנושא שיש בו רמות. והתווית לפי מספר הנושאים
    assert await H.locator('.qcard:has-text("שאלת מדיה שמחכה") > small').inner_text()=='מדיה' and "רמה ג', חשבון" in await H.locator('.qcard:has-text("שאלת חשבון שמחכה") > small').inner_text(); assert await H.inner_text('label[for=ct]')=='כמה שאלות?'
    await H.set_viewport_size({'width':360,'height':640}); assert not (z:=await H.evaluate(LOOK)),z; await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=parasha]'); await H.wait_for_selector('#tp'); assert await H.inner_text('label[for=ct]')=='כמה שאלות מכל נושא?'; assert not (z:=await H.evaluate(LOOK)),z; await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=parasha]'); await H.set_viewport_size({'width':1280,'height':720})
    await H.select_option('#sh','כן, הסגנית'); await H.select_option('#ct','100'); own=[q for q in BANK if q['subject']=='media' and q['topic']=='כן, הסגנית']; t=await H.inner_text('#app'); assert f'כן, הסגנית: במאגר יש {len(own)} שאלות' in t and f'{len(own)} שאלות' in await H.inner_text('[data-do=compose]'),t
    assert await H.locator('.qrow').count()==len(own); await H.screenshot(path='/tmp/w_show.png',full_page=True); await H.set_viewport_size({'width':360,'height':640}); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.screenshot(path='/tmp/w_show_s.png',full_page=True); await H.set_viewport_size({'width':1280,'height':720})
    await H.select_option('#ct','10'); await H.click('[data-do=compose]'); await H.wait_for_selector('.quiz:has-text("כן, הסגנית")')
    made=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions']; assert len(made)==10 and all(of_show(q['text'],'כן, הסגנית') for q in made),made; assert await H.locator('.quiz:has-text("כן, הסגנית, רמה")').count()==0
    await H.click('[data-do=subject][data-v=media]'); await H.wait_for_selector('#sh'); assert await H.input_value('#sh')==''
    # תרגול לבד עם סדרה
    T=await pg(360,740); await T.goto(B+'/'); await T.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()"); await T.click('[data-do=subj][data-v=media]'); await T.click('[data-do=subj][data-v=parasha]'); await T.select_option('#sh','דוד חיים'); assert not (z:=await T.evaluate(LOOK)),z; assert not await T.query_selector('[data-do=grade]'); await T.screenshot(path='/tmp/w_show_train.png'); await T.click('[data-do=drill]')
    for _ in range(4): await T.wait_for_selector('.tile'); q=await T.inner_text('.ask'); assert of_show(q,'דוד חיים'),q; await T.click('.tile >> nth=0'); await T.click('[data-do=more]')
    tried={} # בכל חזרה של שאלה מנסים את התשובה הבאה, ולכן כל שאלה נפתרת אחרי 4 ניסיונות לכל היותר
    for _ in range(60):
      if await T.query_selector('text=עוד סיבוב'): break
      q=await T.inner_text('.ask'); tried[q]=tried.get(q,-1)+1; await T.click(f'.tile >> nth={tried[q]%4}'); await T.click('[data-do=more]')
    await T.click('button:text-is("סדרה או נושא אחר")'); await T.click('[data-do=subj][data-v=math]'); assert 'הרמה לא משפיעה על שאלות המדיה' in await T.inner_text('#app') and not (z:=await T.evaluate(LOOK)),z
    await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=media]'); assert not await H.query_selector('#sh')
    await H.wait_for_selector('#ct'); assert await H.locator('#ct option').all_inner_texts()==[str(n) for n in range(10,101,10)]
    # ספר שלם, ופרשה שמושלמת מאותו ספר
    await H.click('[data-do=subj][data-v=parasha]'); await H.click('[data-do=subj][data-v=math]'); await H.select_option('#bk','ספר שמות'); await H.select_option('#ct','50'); assert '50 שאלות' in await H.inner_text('[data-do=compose]'); assert await H.locator('#tp option').count()==12; await H.screenshot(path='/tmp/w_book.png')
    await H.select_option('#tp','יתרו'); assert 'מפרשות קרובות בספר שמות' in await H.inner_text('#app'); await H.select_option('#tp','ספר שמות'); assert await H.input_value('#bk')=='ספר שמות'; await H.select_option('#bk',''); await H.click('[data-do=subj][data-v=math]'); await H.click('[data-do=subj][data-v=parasha]')
    await H.click('[data-do=subj][data-v=science]'); await H.select_option('#ct','100'); assert '200 שאלות' in await H.inner_text('[data-do=compose]'); assert 'מהרמות הקרובות' in await H.inner_text('#app'); await H.screenshot(path='/tmp/w_count.png')
    await H.select_option('#ct','10'); await H.click('[data-do=style][data-v=tf]'); await H.click('[data-do=compose]'); await H.click('text=פתיחת חדר'); pin=await H.inner_text('.gate .big')
    mine=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions']; tf=[q['correct'] for q in mine if q['type']=='tf']; assert len(tf)>=10 and abs(tf.count(0)-tf.count(1))<=1,('נכון ולא נכון לא מאוזנים',tf)
    # השם הארוך ביותר שאפשר לבחור, 60 תווים, נשמר שלם עם הרמה. ובטלפון המשחק הפתוח מוצג בלי שהכפתורים עולים על השם
    L=await pg(360,740); await L.goto(B+'/#host'); await L.fill('#pw','t'); await L.click('text=כניסה >> nth=-1'); await L.wait_for_selector('.live'); await L.evaluate("()=>document.querySelector('.live b').textContent='מדיה, תורה, חשבון, אנגלית, מדעים, רמה א'")
    assert await L.evaluate('''()=>{const [g,...k]=[...document.querySelectorAll('.live>*')].slice(0,3).map(e=>e.getBoundingClientRect());return document.documentElement.scrollWidth<=360&&g.width>250&&k.every(r=>r.top>=g.bottom&&r.height<60)&&k[0].top===k[1].top}'''); await L.screenshot(path='/tmp/w_live.png')
    await L.click('[data-do=subject][data-v=media]'); await L.select_option('#sh','משפחת ליופריו')
    for v in ('parasha','math','english','science'): await L.click(f'[data-do=subj][data-v={v}]')
    await L.select_option('#tp','וזאת הברכה'); await L.click('[data-do=grade] >> nth=5'); await L.click('[data-do=compose]'); await L.wait_for_selector('.quiz:has-text("וזאת הברכה")'); names=(await L.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine']; assert any(q['title']=="משפחת ליופריו, פרשת וזאת הברכה, חשבון, אנגלית, מדעים, רמה ו'" for q in names),[q['title'] for q in names]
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
    # בחשיפה של נכון או לא נכון התשובה גדולה מהשנייה, וכשהמשפט לא נכון גם התשובה האמיתית בשורה גדולה משלה
    big=await H.evaluate('''()=>{const f=e=>e&&parseFloat(getComputedStyle(e).fontSize);return [f(document.querySelector('.tile.on span')),f(document.querySelector('.tile.dim span')),f(document.querySelector('.fact b')),document.querySelector('.tile.on').innerText.includes('לא נכון')]}'''); assert big[0]>1.5*big[1] and bool(big[2])==big[3] and (not big[2] or big[2]>=30),big
    tall=await ks[0].evaluate("()=>getComputedStyle(document.querySelector('.ask')||document.body).whiteSpace")
    await H.click('[data-do=next]'); await play(); before=[await k.inner_text('.score') for k in ks]
    await H.click('[data-do=next]'); await ks[0].wait_for_selector('.tile',timeout=9000); await ks[0].screenshot(path='/tmp/w_line.png')
    # פתיחת הבחירה עוצרת את השעון, רווח לא מדלג, וביטול ממשיך
    await H.click('[data-do=swapOn]'); await H.wait_for_selector('.swapbox'); await ks[0].wait_for_selector('text=המארח עצר את השעון')
    assert await H.evaluate("document.activeElement.dataset.do") == 'swapOff'
    await H.keyboard.press('Tab'); assert await H.evaluate("document.activeElement.dataset.do") == 'subj'
    await H.keyboard.press('Shift+Tab'); assert await H.evaluate("document.activeElement.dataset.do") == 'swapOff'
    await H.keyboard.press('Escape'); assert await H.evaluate("document.activeElement.dataset.do") == 'swapOn'
    await ks[0].wait_for_selector('text=המארח עצר את השעון',state='detached')
    await H.click('[data-do=swapOn]'); await H.click('.swapbox [data-v=english]'); await H.click('.swapbox [data-v=math]'); await H.click('.swapbox [data-v=science]'); await H.screenshot(path='/tmp/w_swap.png'); await H.set_viewport_size({'width':360,'height':640}); await H.screenshot(path='/tmp/w_swap_s.png'); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=שאלה 3 מתוך 12'); await play()
    after=[await k.inner_text('.score') for k in ks]; assert all(int(a)>=int(x) for a,x in zip(after,before)),(before,after)
    for k in ks:
      s=await k.evaluate('__s'); drops=[(x,y) for x,y in zip(s,s[1:]) if y<x]; assert not drops,('הניקוד ירד על המסך',drops[:5])
      o=await k.evaluate('__o'); drops=[(x,y) for x,y in zip(o,o[1:]) if x[0]==y[0] and y[1]<x[1]]; assert o and max(v for _,v in o)==1 and not drops,('השאלה הבהבה',drops[:5])
    # אחרי רענון של המארח אין סיסמה, ועדיין אפשר לעבור נושא
    await H.reload(); await H.click('[data-do=swapOn]'); await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=שאלה 4 מתוך 13')
    await H.click('[data-do=end]'); await H.click('[data-do=end]'); await H.wait_for_selector('text=משחק נוסף'); await H.click('[data-do=swapOn]'); await H.click('[data-do=swapGo]'); await H.wait_for_selector('text=2 במשחק')
    # כשהבחירה פתוחה המשחק לא ממשיך לבד מתחתיה, גם אם נפתחה מיד בתחילת השאלה. ורענון בזמן שהיא פתוחה לא מכבה את ההמשך האוטומטי
    VIEW='''async()=>{const s=JSON.parse(localStorage['mi:seat']),r=(await fetch(`/api/rooms/${s.pin}/events?t=${s.token}`)).body.getReader();let t='',m;while(!(m=/data: (\\{.*\\})\\n\\n/.exec(t)))t+=new TextDecoder().decode((await r.read()).value);r.cancel();return JSON.parse(m[1])}'''
    bugs=[]; await H.click('[data-do=next]'); await H.click('[data-do=swapOn]'); await H.wait_for_selector('.swapbox'); await asyncio.sleep(4.5); v=await H.evaluate(VIEW)
    if v['phase'] not in ('ready','active') or v['paused'] is None or not v['holding']: bugs.append('הבחירה פתוחה, והמשחק ממשיך מתחתיה')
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
    # מעבר באמצע משחק לסדרה אחת. סגנון כתיבה שנשאר מנושא קודם לא חל על מדיה
    await H.evaluate("()=>{const p=JSON.parse(localStorage['mi:pick']);p.style='typed';localStorage['mi:pick']=JSON.stringify(p)}"); await H.reload(); await H.wait_for_selector('.bar')
    await H.click('[data-do=swapOn]'); await H.click('.swapbox [data-v=media]'); assert await H.query_selector('.swapbox [data-do=grade]') and 'הרמה לא משפיעה על שאלות המדיה' in await H.inner_text('.swapbox')
    await H.set_viewport_size({'width':360,'height':640}); assert not (z:=await H.evaluate(LOOK)),z; await H.screenshot(path='/tmp/w_swap_mix_s.png'); await H.set_viewport_size({'width':1280,'height':720})
    for v in await H.evaluate("()=>[...document.querySelectorAll('.swapbox [data-do=subj][aria-pressed=true]')].map(b=>b.dataset.v).filter(v=>v!=='media')"): await H.click(f'.swapbox [data-v={v}]')
    assert not await H.query_selector('.swapbox [data-do=grade]'); await H.select_option('.swapbox #sh','כראמל'); t=await H.inner_text('.swapbox'); assert 'עוברים (10 שאלות)' in t,t; await H.screenshot(path='/tmp/w_swap_show.png'); await H.set_viewport_size({'width':360,'height':640}); assert await H.evaluate('document.documentElement.scrollWidth')<=360; await H.screenshot(path='/tmp/w_swap_show_s.png'); await H.set_viewport_size({'width':1280,'height':720})
    await H.click('[data-do=swapGo]')
    for i in range(2):
      q=await play(); assert of_show(q,'כראמל') and q.strip() in {x['text'] for x in BANK},q
      if not i: await H.click('[data-do=next]')
    print('ws',tall,'scores',before,after)
  finally: srv.terminate()
  print('errors',set(errs) or 'set()')
asyncio.run(main())
