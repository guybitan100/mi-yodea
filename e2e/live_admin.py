# בודק שהדשבורד באתר החי נפתח עם סיסמת המנהל, לקריאה בלבד. הרצה: ADMIN_PASSWORD=... python3 live_admin.py <כתובת האתר>
# היומן ב-GitHub ציבורי. מדפיסים רק שלב וסוג תקלה: הודעה של Playwright יכולה לכלול את הסיסמה, והדף כולל נתונים פרטיים
import asyncio,os,sys
from playwright.async_api import async_playwright as P
U=sys.argv[1].rstrip('/')+'/admin.html';PASSWORD=os.environ.pop('ADMIN_PASSWORD','')
async def main():
  if not PASSWORD:print('נכשל: הדשבורד. חסר ADMIN_PASSWORD ב-secrets של המאגר');return 1
  async with P() as p:
    b=await p.chromium.launch();stage='פתיחת הדף';errs=[];entered=False
    try:
      x=await b.new_page(viewport={'width':1280,'height':900});x.on('pageerror',lambda e:errs.append(1));await x.goto(U)
      await x.wait_for_selector('#ps');assert not await x.locator('.kpi').count() # בלי כניסה אין נתונים
      stage='כניסה';await x.fill('#ps',PASSWORD);await x.click('.in button')
      await x.wait_for_selector('.kpi, .msg, .in [data-do=out]',timeout=30000)
      entered=await x.locator('[data-do=out]').count()>0
      stage='כניסה, הסיסמה נדחתה או שהשירות לא זמין' if not entered else 'הרשאה, החשבון לא רשום כמנהל-על' if await x.locator('.in').count() else 'טעינת הנתונים'
      assert await x.locator('.kpi').count()
      # לשונית החשבונות לא נפתחת: יש בה כתובות אימייל
      for tab in ('crowd','games','perf','over'):
        stage='לשונית '+tab;await x.click(f'[data-tab={tab}]');await x.wait_for_selector(f'[data-tab={tab}][aria-pressed=true]');await x.wait_for_selector('main .card, #m .card');assert not await x.locator('.msg').count()
      stage='יציאה';await x.click('[data-do=out]');await x.wait_for_selector('#ps');entered=False
      stage='שגיאות בדף';assert not errs
      print('עבר: הדשבורד נפתח, והנתונים נטענו');return 0
    except Exception as e:print('נכשל: הדשבורד, בשלב:',stage,f'({type(e).__name__})');return 1
    finally:
      if entered:
        try:await x.click('[data-do=out]',timeout=5000);await x.wait_for_selector('#ps',timeout=5000)
        except Exception:pass
      await b.close()
sys.exit(asyncio.run(main()))
