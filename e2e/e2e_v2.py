# גרסה 2: כל סוגי השאלות, קבוצות, שלט, תגובות, דוח, משחק נוסף, תרגול וייבוא מגיליון. הרצה: python3 e2e_v2.py <תיקיית הפרויקט> <demo.html>
import asyncio,json,subprocess,os,sys,shutil
from playwright.async_api import async_playwright as P
ROOT=os.path.abspath(sys.argv[1]);DEMO='file://'+os.path.abspath(sys.argv[2])
async def main():
  shutil.rmtree('/tmp/v2d',ignore_errors=True)
  srv=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':os.environ['PATH'],'PORT':'3222','PRACTICE':'1','HOST_PASSWORD':'t','DATA_DIR':'/tmp/v2d'},stdout=subprocess.DEVNULL);await asyncio.sleep(1);B='http://localhost:3222'
  try:
   async with P() as p:
    b=await p.chromium.launch();errs=[]
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h},accept_downloads=True);x=await c.new_page();x.on('pageerror',lambda e:errs.append(str(e)));x.on('console',lambda m:m.type=='error' and errs.append(m.text));return x
    async def login(x):
      await x.goto(B+'/#host');await x.fill('#pw','t');await x.click('button.go');await x.wait_for_selector('text=החידונים שלי')
    H=await pg(1280,720);await login(H)
    await H.screenshot(path='/tmp/v_empty.png',full_page=True);await H.click('text=ייבוא');await H.fill('#js',open(ROOT+'/test/fixtures/all-types.json').read());await H.click('form .go');await H.wait_for_selector('text=איך משחקים?');await H.click('text=שתי קבוצות');await H.click('[data-do=theme][data-v=sea]');await H.uncheck('#o-approve');await H.check('#o-board');await H.screenshot(path='/tmp/v_setup.png',full_page=True)
    await H.click('text=פתיחת חדר');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big')
    ks=[]
    for i in range(3):
      k=await pg(390,780);await k.goto(f'{B}/#{pin}');await k.click(f'.pick button >> nth={i}');await k.click('text=זה אני');await k.wait_for_selector('text=אתם בפנים');ks.append(k)
    R=await pg(390,780);await login(R);await R.click('text=שלט בטלפון');await R.wait_for_selector('.pad');await asyncio.sleep(.3)
    await ks[0].click('.emotes button >> nth=0');await H.wait_for_selector('#fly div');await asyncio.sleep(.9)
    await H.screenshot(path='/tmp/v_lobby.png');await ks[0].screenshot(path='/tmp/v_klobby.png');await R.screenshot(path='/tmp/v_padlobby.png')
    await R.click('.huge-go')
    for r in range(14):
      await R.wait_for_selector('.huge-go:text-is("סגירת השאלה")',timeout=9000);await ks[0].wait_for_selector('.clock');await asyncio.sleep(.2)
      kind='multi' if await ks[0].query_selector('[data-do=sendMulti]') else 'write' if await ks[0].query_selector('#ta') else 'order' if await ks[0].query_selector('.slots') else 'tile'
      for i,k in enumerate(ks):
        if kind=='multi':
          await k.click(f'.tile:has-text("תמר")');
          if i==0: await k.click('.tile:has-text("רימון")')
          await k.click('[data-do=sendMulti]')
        elif kind=='write':
          n=await k.get_attribute('#ta','inputmode');await k.fill('#ta',['366','360','400'][i] if n else ['ים כנרת','ימת גינוסר','ימת גינוסר'][i]);await k.click('form .go')
        elif kind=='order':
          for _ in range(4):await k.click('.slots button[data-do=put] >> nth=0')
        else:await k.click(f'.tile >> nth={i%2}')
      await asyncio.sleep(.4);tag=f'{r}_{kind}'
      await H.screenshot(path=f'/tmp/v_h{tag}.png');await ks[0].screenshot(path=f'/tmp/v_k{tag}.png');await R.screenshot(path=f'/tmp/v_r{tag}.png')
      assert not await H.query_selector('text=ימת גינוסר')
      await R.wait_for_selector('.huge-go:text-is("הבא")',timeout=9000);await asyncio.sleep(1)
      if await R.query_selector('[data-do=accept]') and kind=='write':
        await R.screenshot(path='/tmp/v_raccept.png');await R.click('[data-do=accept] >> nth=0');await ks[1].wait_for_selector('text=נכון!');print('accepted')
      await H.screenshot(path=f'/tmp/v_d{tag}.png');await ks[1].screenshot(path=f'/tmp/v_e{tag}.png')
      for _ in range(3):
        if await R.query_selector('[data-do=again]') or await R.query_selector('.huge-go:text-is("סגירת השאלה")') or await R.query_selector('.huge-go:text-is("לתשובות")'):break
        await R.click('.huge-go');await asyncio.sleep(.5)
        if await H.query_selector('.teams') and r==0:await H.screenshot(path='/tmp/v_teams.png')
      if await R.query_selector('[data-do=again]'):break
    print('rounds',r+1);await asyncio.sleep(3);await H.screenshot(path='/tmp/v_end.png');await ks[0].screenshot(path='/tmp/v_kend.png')
    await H.click('summary')
    async with H.expect_download() as d:await H.click('text=הורדת דוח מלא')
    await (await d.value).save_as('/tmp/v.csv');print((await d.value).suggested_filename);print(open('/tmp/v.csv',encoding='utf-8-sig').read()[:700])
    if await H.query_selector('[data-do=hard]'):await H.click('[data-do=hard]');await H.wait_for_selector('text=חידון החזרה נשמר')
    await R.click('text=משחק נוסף');await ks[0].wait_for_selector('text=אתם בפנים');await H.wait_for_selector('.gate')
    # ייבוא מגיליון
    await H.dblclick('text=סיום');await H.dblclick('text=סגירה ומחיקה');await H.click('[data-do=paste]')
    await H.fill('#js','שאלה\tנכונה\tשגויה\nכמה זה 2+2?\t4\t5\t6\t7\tחיבור\nבירת צרפת?\tפריז\n"שורה ""עם"" גרשיים"\tכן\tלא');await H.click('form .go');await H.wait_for_selector('text=חידון מיובא');print('import ok');await H.screenshot(path='/tmp/v_list.png')
    # עורך: כל הסוגים
    await H.click('[data-do=create]');await H.screenshot(path='/tmp/v_kinds.png',full_page=True);await H.click('[data-do=kind][data-v=choice]');await H.fill('#qt','כל הסוגים');await H.fill('#tx0','ש')
    for j,v in enumerate('אבג'):await H.fill(f'#op0-{j}',v)
    await H.select_option('#ty0','multi');await H.check('#c0-2');await H.screenshot(path='/tmp/v_emulti.png');assert await H.is_checked('#c0-0')
    await H.select_option('#ty0','number');await H.click('text=שמירה');await asyncio.sleep(.2);print('empty number:',await H.inner_text('#toast'));await H.fill('#nu0','1,948');await H.fill('#ma0','2');await H.screenshot(path='/tmp/v_enum.png')
    await H.select_option('#ty0','choice');print('back',await H.input_value('#op0-1'));await H.select_option('#ty0','tf');await H.select_option('#ty0','multi');assert await H.input_value('#op0-1')=='ב'
    await H.select_option('#ty0','typed');await H.screenshot(path='/tmp/v_etyped.png');await H.click('text=שמירה');await H.wait_for_selector('text=החידון נשמר')
    # נושא מוכן, בכל אחד מהסגנונות
    for sub in ('parasha','math','english','science','media'):
      for st in ('choice','tf','typed','mix'):
        await H.click(f'[data-do=subject][data-v={sub}]')
        # במדיה אין כתיבת תשובה, גם כשהסגנון נשאר מנושא קודם
        if sub=='media' and st=='typed':
          assert not await H.query_selector('[data-do=style][data-v=typed]');await H.click('[data-do=subj][data-v=math]');await H.click('[data-do=style][data-v=typed]');await H.click('[data-do=subj][data-v=math]');await H.wait_for_selector('[data-do=style][data-v=typed]',state='detached')
          assert await H.get_attribute('[data-do=style][data-v=choice]','aria-pressed')=='true';await H.click('[data-do=compose]');await H.wait_for_selector('text=החידון מוכן')
          made=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions'];assert made and all(x['type']=='choice' for x in made),made
          continue
        await H.click(f'[data-do=style][data-v={st}]')
        if st=='mix':await H.screenshot(path=f'/tmp/v_bank_{sub}.png')
        await H.click('[data-do=compose]');await H.wait_for_selector('text=החידון מוכן');await H.click('[data-do=edit] >> nth=0')
        print(sub,st,await H.evaluate("[...document.querySelectorAll('.film button:not(.plus) span')].slice(0,5).map(e=>e.innerText)"),await H.input_value('[data-f=type]'));await H.click('[data-do=cancel]');await H.click('[data-do=forget]');assert await H.locator('[data-do=forget]').count()==1;await H.click('[data-do=forget]');assert not await H.locator('[data-do=forget]').count()
    # מדיה עם נושאים אחרים: כתיבת תשובה חלה רק על האחרים. ב"מעורב" כל נושא מקבל את כל הסגנונות שמתאימים לו, גם כשמספר הנושאים מתחלק ב-3
    SUB={q['text']:q['subject'] for q in json.load(open(ROOT+'/bank.json',encoding='utf8'))}
    for subs,st in ((['math','media'],'typed'),(['media'],'mix'),(['math','media'],'mix'),(['math','science','media'],'mix'),(['media','math','science'],'mix')):
      await H.click(f'[data-do=subject][data-v={subs[0]}]')
      for x in subs[1:]:await H.click(f'[data-do=subj][data-v={x}]')
      await H.select_option('#ct','30');await H.click(f'[data-do=style][data-v={st}]');await H.click('[data-do=compose]');await H.wait_for_selector('text=החידון מוכן')
      made=(await H.evaluate("async()=>(await fetch('/api/host',{method:'POST',body:JSON.stringify({password:'t'})})).json()"))['mine'][0]['questions'];kinds={x:{q['type'] for q in made[i::len(subs)]} for i,x in enumerate(subs)};print(st,kinds)
      assert len(made)==30*len(subs) and all(SUB[q['text']]==subs[i%len(subs)] for i,q in enumerate(made) if q['type']=='choice')
      assert kinds['media']==({'choice'} if st=='typed' else {'choice','tf'}),kinds
      if 'math' in subs:assert 'number' in kinds['math'] and (st=='typed' or {'choice','tf'}<=kinds['math']),kinds
    # תרגול בשרת ובהדגמה
    tried={} # בכל חזרה של שאלה מנסים את התשובה הבאה
    for x,u in ((await pg(390,780),B),(await pg(390,780),DEMO)):
      await x.goto(u);await x.screenshot(path='/tmp/v_home.png');assert not await x.query_selector('[data-do=train]');await x.evaluate("(()=>{const b=document.createElement('button');b.dataset.do='train';document.getElementById('app').append(b);b.click()})()");await x.click('[data-do=subj][data-v=english]');await x.click('[data-do=subj][data-v=parasha]');await x.screenshot(path='/tmp/v_train.png');await x.click('text=מתחילים');n=0
      while not await x.query_selector('text=עוד סיבוב'):
        q=await x.inner_text('.ask >> nth=0');tried[q]=tried.get(q,-1)+1;await x.click(f'.tile >> nth={tried[q]%4}');n+=1;await x.wait_for_selector('[data-do=more]')
        if n==1:await x.screenshot(path='/tmp/v_drill.png')
        await x.click('[data-do=more]');await asyncio.sleep(.02)
        assert n<300
      print('drill',n,await x.inner_text('.mid .ask'),await x.evaluate('document.documentElement.scrollWidth'))
    print('errors',set(errs))
  finally:srv.terminate()
asyncio.run(main())
