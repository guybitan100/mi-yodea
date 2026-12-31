# בודק את יוצר החידונים, תמונות, סקר והדגמה. הרצה: python3 e2e_builder.py <תיקיית הפרויקט> <demo.html>
import os,sys;ROOT=os.path.abspath(sys.argv[1]);DEMO='file://'+os.path.abspath(sys.argv[2])
import asyncio,subprocess,os,shutil,json
from PIL import Image,ImageDraw
from playwright.async_api import async_playwright as P
im=Image.effect_noise((2400,1600),60).convert('RGB');d=ImageDraw.Draw(im);d.rectangle((300,300,2100,1300),fill=(20,120,160));d.ellipse((900,500,1500,1100),fill=(255,220,90));im.save('/tmp/pic.png')
async def main():
  shutil.rmtree('/tmp/mkd',ignore_errors=True)
  s=subprocess.Popen(['node',ROOT+'/server.js'],env={'PATH':os.environ['PATH'],'PORT':'3336','HOST_PASSWORD':'t','DATA_DIR':'/tmp/mkd'},stdout=subprocess.DEVNULL);await asyncio.sleep(1);B='http://localhost:3336'
  try:
   async with P() as p:
    b=await p.chromium.launch();e=[]
    async def pg(w,h):
      c=await b.new_context(viewport={'width':w,'height':h});x=await c.new_page();x.on('pageerror',lambda v:e.append(str(v)));return x
    H=await pg(1280,760);await H.goto(B+'/#host');await H.fill('#pw','t');await H.click('button.go');await H.click('[data-do=create]');await H.screenshot(path='/tmp/m0.png')
    await H.click('text=מכירים את החברה');await H.set_input_files('#im0','/tmp/pic.png');await H.wait_for_selector('.picbox img')
    for j,v in enumerate(['1998','2004','2011','2019']):await H.fill(f'#op0-{j}',v)
    await H.click('#c0-2');await H.select_option('#po0','2');await H.screenshot(path='/tmp/m1.png')
    await H.click('text=שמירה');await asyncio.sleep(.3);print('jump',await H.inner_text('#toast'),await H.locator('#tx1').count())
    for i,a in enumerate([['דנה','יוסי'],['אפליקציה','ייעוץ'],['50','200']],1):
      await H.click(f'.film button >> nth={i}')
      for j,v in enumerate(a):await H.fill(f'#op{i}-{j}',v)
    await H.click('.film button >> nth=4')
    for j,v in enumerate(['הקמה','מוצר ראשון','סניף שני']):await H.fill(f'#op4-{j}',v)
    await H.reload();await H.fill('#pw','t');await H.click('button.go');await H.click('text=המשך עריכה');print('draft kept',await H.input_value('#op0-2'))
    await H.set_input_files('#im0','/tmp/pic.png');await H.wait_for_selector('.picbox img')
    await H.click('text=הוספה מהמאגר');await H.click('text=הוספה לחידון');await asyncio.sleep(.3);print('after bank',await H.locator('.film button').count()-1)
    await H.click('text=שמירה');await H.wait_for_selector('text=החידון נשמר בשרת');print(os.path.getsize('/tmp/mkd/quizzes.json'))
    await H.click('[data-do=pace][data-v=calm]');await H.click('text=פתיחת חדר');await H.wait_for_selector('.gate .big');pin=await H.inner_text('.gate .big')
    k=await pg(390,800);await k.goto(f'{B}/#{pin}');await k.click('text=זה אני');await H.click('text=אישור >> nth=0');await H.click('text=מתחילים');await k.wait_for_selector('.tile');await asyncio.sleep(.5)
    await H.screenshot(path='/tmp/m2.png');await k.screenshot(path='/tmp/m3.png');print('img',await k.evaluate("document.querySelector('.pic').naturalWidth"));await k.click('.tile >> nth=2');await k.wait_for_selector('text=2000 נקודות',timeout=9000)
    # "מה שונה?": לפחות מאה חידות חזותיות בכל רמה, ובחירת 10 עד 100 למשחק.
    O=await pg(390,800);await O.goto(DEMO)
    assert await O.locator('.brand-logo').is_visible() and await O.evaluate('document.querySelector(".brand-logo").naturalWidth')==1024
    await O.screenshot(path='/tmp/brand_phone.png');await O.click('[data-do=setup]');await O.click('[data-do=subject][data-v=odd]')
    assert await O.inner_text('.setup h1')=='מה שונה?' and await O.locator('#ct option').all_inner_texts()==[str(n) for n in range(10,101,10)]
    odd=json.load(open(ROOT+'/bank.json',encoding='utf8'))
    for grade in range(1,7):
      await O.click(f'[data-do=grade][data-i="{grade}"]')
      got=set(await O.locator('.qrow > b').all_text_contents())
      want={q['text'] for q in odd if q['subject']=='odd' and q['grade']==grade}
      assert got==want and len(got)>=100,(grade,len(got),len(want))
      assert '10 שאלות' in await O.inner_text('[data-do=compose]')
    await O.select_option('#ct','100')
    assert '100 שאלות' in await O.inner_text('[data-do=compose]')
    await O.screenshot(path='/tmp/odd_phone.png',full_page=True)
    assert await O.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert await O.locator('[data-do=style]').count()==1 and await O.locator('[data-do=style][data-v=choice]').count()==1
    await O.click('[data-do=compose]')
    assert await O.locator('.quiz:has-text("מה שונה?")').count()==1
    D=await pg(390,800);await D.goto(DEMO);await D.click('text=בניית חידון משלכם');await D.click('text=גיבוש ומשוב');await D.screenshot(path='/tmp/m4.png',full_page=True);print('w',await D.evaluate('document.documentElement.scrollWidth'))
    await D.click('text=שמירה');await D.wait_for_selector('text=איך משחקים?');await D.click('text=פתיחת חדר');await D.click('text=הטלפון שלי');await D.click('text=זה אני')
    await D.click('text=המארח ממשיך')
    for r in range(3):
      await D.wait_for_selector('.tile',timeout=9000);await D.click('.tile >> nth=1');await D.wait_for_selector('text=תודה על הדעה',timeout=15000);await D.click('text=המארח ממשיך')
    await D.wait_for_selector('text=תודה ששיתפתם');await D.click('text=מסך המארח');await asyncio.sleep(.5);await D.screenshot(path='/tmp/m5.png');print('err',e)
  finally:s.terminate()
asyncio.run(main())
