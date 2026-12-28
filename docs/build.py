"""בונה את mi-yodea-guide.pdf מתוך guide.html. דורש Python עם playwright ו-pypdf. הרצה: python3 docs/build.py"""
import asyncio, pathlib, re
from playwright.async_api import async_playwright
from pypdf import PdfReader
D = pathlib.Path(__file__).parent; OUT = D / 'mi-yodea-guide.pdf'
AZ = [('אתגר', 'חידון שנשלח בקישור, ומשחקים בו לבד מתי שנוח.'), ('אוואטר', 'הדמות שכל משתתף מעצב: סוג, צבע ותוספת.'), ('בנק, מאגר', '1560 השאלות המוכנות, לפי רמה ונושא.'), ('גיבוי', 'קובץ עם כל החידונים שלכם. גיבוי של השרת הביתי כולל גם את השאלות שאישרתם.'), ('דוח למארח', 'מופיע בסוף המשחק: הצלחה לכל שאלה ולכל משתתף. אפשר להוריד כקובץ שנפתח ב-Excel.'), ('הסבר', 'משפט שמופיע אחרי כל שאלה, עם מקור.'), ('מהירות', 'המנהל קובע אם תשובה מהירה שווה יותר נקודות.'), ('זמן', '5 שניות עד 10 דקות לשאלה.'), ('חדר', 'משחק אחד פעיל, עם קוד משלו. נמחק לבד.'), ('טיוטה', 'חידון שלא נשמר. מופיע במסך פתיחת המשחק.'), ('יעד משותף', 'אחוז התשובות הנכונות של כולם יחד.'), ('כינוי', 'דמות ותואר מרשימה סגורה, כמו "ענב אמיץ".'), ('לובי', 'מסך ההמתנה, שבו מאשרים משתתפים.'), ('מארח, מנהל', 'מי שיש לו את הסיסמה, פותח חדרים ובונה חידונים.'), ('מסך אחד', 'משחק בקבוצות מול לוח מספרים, בלי טלפונים.'), ('לוח נושאים', 'משחק לקבוצות על מסך אחד: בוחרים נושא וניקוד.'), ('גלגלי הצלה', 'חצי-חצי וניקוד כפול, פעם אחת במשחק לכל משתתף.'), ('ממציאים תשובה', 'מצב משחק שבו כותבים תשובה מזויפת ומחפשים את האמיתית.'), ('ניקוד כפול', 'שאלה ששווה פי שניים.'), ('סיבוב שני', 'חזרה על השאלות הקשות, עם נקודות נוספות.'), ('עורך, יוצר', 'המסך שבו בונים חידון.'), ('פודיום', 'שלושת הראשונים, בסוף המשחק.'), ('צליל', 'במסך המארח בלבד. אפשר לכבות.'), ('קבוצות', '2 עד 4 קבוצות. הניקוד הוא הממוצע של חברי הקבוצה.'), ('קוד', '6 ספרות לכניסה לחדר.'), ('רשת', 'כל המכשירים צריכים להיות באותה רשת Wi-Fi, אלא אם הפעלתם מנהרה לאינטרנט.'), ('שאלה פתוחה', 'כולם כותבים תשובה ומצביעים לאהובה.'), ('שלט', 'הטלפון של המנהל, שממנו ממשיכים את המשחק.'), ('שרת', 'המחשב שמריץ את המשחק.'), ('תבנית', 'חידון התחלתי למשפחה או לחברה, שהמנהל משלים.'), ('תגובות', 'סימנים שהמשתתפים שולחים למסך הגדול בין השאלות.'), ('תרגול לבד', 'שאלות מהמאגר בלי מנהל ובלי שעון.')]
src = (D / 'guide.html').read_text('utf8')
heads = [(i, t) for i, t in re.findall(r'<h1 id="(\w+)">(.*?)</h1>', src)]
def html(pages): return src.replace('{{TOC}}', ''.join(f'<a href="#{i}"><span>{t}</span><i>{pages.get(i, "")}</i></a>' for i, t in heads)).replace('{{AZ}}', ''.join(f'<p><b>{k}</b> <bdi>{v}</bdi></p>' for k, v in AZ))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); page = await b.new_page(); tmp = D / '.guide.tmp.html'; nums = {}
        try:
            for _ in range(2):
                tmp.write_text(html(nums), 'utf8'); await page.goto(tmp.as_uri())
                await page.pdf(path=OUT, prefer_css_page_size=True, print_background=True, outline=True, tagged=True, display_header_footer=True, header_template='<i></i>', footer_template='<div style="width:100%;text-align:center;font:13px sans-serif;color:#2a1420"><span class="pageNumber"></span></div>')
                r = PdfReader(OUT); nums = {k.lstrip('/'): r.get_destination_page_number(v) + 1 for k, v in r.named_destinations.items()}
        finally: tmp.unlink(missing_ok=True)
        print(len(r.pages), 'עמודים'); assert all(i in nums for i, _ in heads), nums
asyncio.run(main())
