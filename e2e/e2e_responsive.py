"""Responsive game screens, visual odd-one-out cards, and the public QR destination."""
import asyncio
import base64
import json
import os
import re
import subprocess
import sys

from playwright.async_api import async_playwright


ROOT = os.path.abspath(sys.argv[1])
URL = "http://localhost:3449/"
SITE = "https://www.quizzo.co.il/"


async def main():
    bank = json.load(open(os.path.join(ROOT, "bank.json"), encoding="utf-8"))
    odd = [q for q in bank if q["subject"] == "odd"]
    examples = [
        next(q for q in odd if q["grade"] == 1 and "מה שונה בין הצורות" in q["text"]),
        next(q for q in odd if q["grade"] == 2 and "רצף ציורים" in q["text"]),
        next(q for q in odd if q["grade"] == 6 and "זווית ישרה" in q["text"]),
    ]
    quiz = {"title": "מה שונה — בדיקת מסכים", "questions": [
        {"type": "choice", "text": q["text"], "options": q["options"],
         "correct": q["correct"], "seconds": 60} for q in examples
    ]}
    env = {**os.environ, "MI_CLOUD": '{"url":"","key":""}'}
    subprocess.run(["node", os.path.join(ROOT, "build-demo.js"), "/tmp/quizzo-responsive.html", SITE], check=True, env=env)
    admin_env = {**env, "MI_CLOUD": json.dumps({"url": URL[:-1], "key": "sb_publishable_test"})}
    subprocess.run(["node", os.path.join(ROOT, "cloud/build-admin.js"), "/tmp/quizzo-responsive-admin.html", os.path.join(ROOT, "cloud/admin-demo.js")], check=True, env=admin_env)
    server = subprocess.Popen(["node", os.path.join(ROOT, "e2e/broker.js"), "3449", "/tmp/quizzo-responsive.html"])
    await asyncio.sleep(.7)
    try:
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(args=["--disable-features=WebRtcHideLocalIpsWithMdns"])
            context = await browser.new_context(viewport={"width": 1280, "height": 720})
            host = await context.new_page()
            await host.add_init_script("""window.MI_BROKER='ws://localhost:3449/peerjs';window.MI_ICE={iceServers:[]};
              addEventListener('DOMContentLoaded',()=>{const old=qr.svg;qr.svg=url=>{(window.qrLinks??=[]).push(url);return old(url)}});""")
            errors = []
            host.on("pageerror", lambda error: errors.append(str(error)))

            async def fits(page, name):
                result = await page.evaluate("""() => ({width:innerWidth, scroll:document.documentElement.scrollWidth,
                  out:[...document.querySelectorAll('button,input,select,textarea,.visual-odd .tile,.gate svg,.gate .big,.gate .url,.ask,.brand-logo')]
                    .filter(x=>x.getClientRects().length && (x.getBoundingClientRect().left < -2 || x.getBoundingClientRect().right > innerWidth+2))
                    .slice(0,3).map(x=>x.outerHTML.slice(0,90))})""")
                assert result["scroll"] <= result["width"] + 1 and not result["out"], (name, result)

            async def action_visible(page, selector, name):
                result = await page.locator(selector).evaluate("""e => ({top:e.getBoundingClientRect().top,
                  bottom:e.getBoundingClientRect().bottom,height:innerHeight})""")
                assert result["top"] >= -1 and result["bottom"] <= result["height"] + 1, (name, result)

            await host.goto(URL)
            assert await host.locator('link[rel=canonical]').get_attribute('href') == SITE
            assert await host.locator('meta[property="og:url"]').get_attribute('content') == SITE
            assert await host.locator('meta[property="og:locale"]').get_attribute('content') == 'he_IL'
            assert await host.locator('meta[property="og:image"]').get_attribute('content') == SITE + 'share.jpg'
            assert await host.locator('meta[name="twitter:image"]').get_attribute('content') == SITE + 'share.jpg'
            # The preview image has the size the page declares, and the publishing workflow copies it to the site.
            declared = [int(await host.locator(f'meta[property="og:image:{k}"]').get_attribute('content')) for k in ('width', 'height')]
            image = base64.b64encode(open(os.path.join(ROOT, 'docs/share.jpg'), 'rb').read()).decode()
            actual = await host.evaluate("async b=>{const i=new Image();i.src='data:image/jpeg;base64,'+b;await i.decode();return [i.naturalWidth,i.naturalHeight]}", image)
            assert actual == declared, (actual, declared)
            assert re.search(r'^\s*cp .*docs/share\.jpg.* site/', open(os.path.join(ROOT, '.github/workflows/pages.yml'), encoding='utf-8').read(), re.M), 'share.jpg is not published'
            for width, height in [(320, 568), (390, 844), (768, 1024), (1024, 768), (1440, 900)]:
                await host.set_viewport_size({"width": width, "height": height})
                await fits(host, f"home {width}")
                # The host needs no code: opening a game comes first and is larger than joining with a code.
                start, join = [await host.locator(s).bounding_box() for s in ('.home [data-do=setup]', '.home form[data-form=pin]')]
                button = await host.locator('.home form[data-form=pin] button').bounding_box()
                assert start['y'] + start['height'] <= join['y'] and start['height'] > button['height'] * 1.5 and start['width'] > button['width'] * 2, (width, start, join, button)
                assert 'ללא צורך בקוד' in await host.inner_text('.home [data-do=setup]')
                assert await host.locator('.home form[data-form=pin] [data-do=setup]').count() == 0
                assert await host.locator('.host-start small').evaluate("e=>e.getClientRects()[0].height<30"), f"host label wraps at {width}"
                await action_visible(host, '.home [data-do=setup]', f"host entry {width}")
                await action_visible(host, '.home form[data-form=pin]', f"join entry {width}")
                if width <= 390:
                    await action_visible(host, '[data-do=shareOn]', f"share entry {width}")
                await host.click('[data-do=shareOn]')
                assert await host.locator('.share-target').count() == 5
                assert await host.locator('.share-target svg').count() == 5
                assert await host.locator('.share-preview img').is_visible()
                assert await host.locator('.home').evaluate('(x)=>x.inert')
                await fits(host, f"share dialog {width}")
                dialog = await host.locator('.share-sheet').evaluate('(x)=>({top:x.getBoundingClientRect().top,bottom:x.getBoundingClientRect().bottom,height:innerHeight})')
                assert dialog['top'] >= -1 and dialog['bottom'] <= dialog['height'] + 1, dialog
                if width == 320:
                    await host.screenshot(path="/tmp/quizzo-share-320.png")
                await host.keyboard.press('Escape')
                assert await host.evaluate("document.activeElement.dataset.do") == 'shareOn'
            # An empty or short code is explained in Hebrew, not by the browser's own tooltip in its own language.
            for short in ('', '123'):
                await host.fill('#pin', short)
                await host.click('.home form[data-form=pin] button')
                await host.wait_for_selector('#toast.on:has-text("הקוד הוא 6 ספרות")')
                assert await host.evaluate("document.activeElement.id") == 'pin'
            assert await host.locator('.home form[data-form=pin]').evaluate('f=>f.noValidate && !f.pin.required')
            await host.fill('#pin', '')
            await host.set_viewport_size({"width": 320, "height": 568})
            await host.evaluate("()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}})")
            await host.click('[data-do=shareOn]')
            links = await host.locator('.share-target').evaluate_all("xs=>xs.map(x=>x.href)")
            assert all(SITE.replace('https://', 'https%3A%2F%2F').replace('/', '%2F') in link for link in links), links
            await host.click('[data-do=shareCopy]')
            assert await host.evaluate('window.copied') == SITE
            assert 'הקישור הועתק' in await host.inner_text('[data-do=shareCopy]')
            await host.keyboard.press('Tab')
            assert await host.evaluate("document.activeElement.dataset.do") == 'shareOff'
            await host.keyboard.press('Shift+Tab')
            assert await host.evaluate("document.activeElement.dataset.do") == 'shareCopy'
            await host.keyboard.press('Escape')
            await host.evaluate("()=>{Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedData=data}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})}")
            await host.click('[data-do=shareOn]')
            await action_visible(host, '[data-do=shareNative]', 'native share at 320')
            await action_visible(host, '[data-do=shareCopy]', 'copy link at 320 with native share')
            await host.click('[data-do=shareNative]')
            shared = await host.evaluate('window.sharedData')
            assert shared['url'] == SITE and 'חידון חי' in shared['text'], shared
            assert not await host.locator('.share-sheet').count()
            await host.click('[data-do=setup]')
            for width, height in [(320, 568), (390, 844), (768, 1024), (1440, 900)]:
                await host.set_viewport_size({"width": width, "height": height})
                await fits(host, f"setup {width}")
                rows = await host.locator('.subs button').evaluate_all("xs=>Object.values(xs.reduce((a,x)=>{const y=Math.round(x.getBoundingClientRect().top);a[y]=(a[y]||0)+1;return a},{}))")
                assert rows == ([3, 3] if width <= 760 else [6]), rows
            await host.click('[data-do=subject][data-v=odd]')
            for width, height in [(320, 568), (390, 844), (768, 1024)]:
                await host.set_viewport_size({"width": width, "height": height})
                await fits(host, f"odd bank {width}")
            await host.click('[data-do=setup]')
            await host.click('[data-do=paste]')
            await host.fill('#js', json.dumps(quiz, ensure_ascii=False))
            await host.click('form .go')
            await host.uncheck('#o-approve')
            await host.click('[data-do=open]')
            await host.wait_for_selector('.gate svg')
            pin = await host.inner_text('.gate .big')
            assert await host.evaluate('window.qrLinks.at(-1)') == SITE + '#' + pin
            for width, height in [(320, 568), (390, 844), (768, 1024), (1280, 720)]:
                await host.set_viewport_size({"width": width, "height": height})
                await fits(host, f"lobby {width}")
                assert await host.locator('.gate').evaluate("e=>e.scrollWidth<=e.clientWidth+1"), width
                tops = await host.locator('.invite > *').evaluate_all("xs=>xs.map(x=>Math.round(x.getBoundingClientRect().top))")
                assert len(tops) == 2 and tops[0] == tops[1], (width, tops)
                if width == 1280:
                    await action_visible(host, '.invite', 'invite on a big screen')
                if width == 320:
                    qr_width = await host.locator('.gate svg').evaluate('(x)=>x.getBoundingClientRect().width')
                    assert qr_width >= 200, qr_width
                    await host.screenshot(path="/tmp/quizzo-lobby-phone.png")

            # On short screens the panel scrolls, and its top (address and QR) must stay reachable.
            for width, height in [(844, 390), (1280, 600)]:
                await host.set_viewport_size({"width": width, "height": height})
                gap = await host.locator('.gate').evaluate("e=>{e.scrollTop=0;return e.firstElementChild.getBoundingClientRect().top-e.getBoundingClientRect().top}")
                assert gap >= 0, (width, height, gap)
            await host.set_viewport_size({"width": 1280, "height": 720})

            # Inviting to the open room uses the same link as the QR, natively where possible and through WhatsApp otherwise.
            await host.click('[data-do=invite]')
            sent = await host.evaluate('window.sharedData')
            assert sent['url'] == SITE + '#' + pin and pin in sent['text'], sent
            await host.click('[data-do=inviteCopy]')
            assert await host.evaluate('window.copied') == SITE + '#' + pin
            await host.evaluate("()=>{Object.defineProperty(navigator,'share',{configurable:true,value:undefined})}")
            await host.click('[data-do=sound]')
            link = await host.locator('.invite a').get_attribute('href')
            assert link.startswith('https://wa.me/?text=') and f'%23{pin}' in link, link
            assert await host.locator('[data-do=invite]').count() == 0

            player_context = await browser.new_context(viewport={"width": 320, "height": 568})
            await player_context.add_init_script("window.MI_BROKER='ws://localhost:3449/peerjs';window.MI_ICE={iceServers:[]}")
            player = await player_context.new_page()
            player.on("pageerror", lambda error: errors.append(str(error)))
            await player.goto(URL + '#' + pin)
            await player.wait_for_selector('.pick button')
            for width, height in [(320, 568), (375, 667), (390, 844), (414, 896), (768, 1024)]:
                await player.set_viewport_size({"width": width, "height": height})
                await fits(player, f"avatar {width}")
                await action_visible(player, 'form[data-form=join] button.go', f"join {width}")
            await player.set_viewport_size({"width": 320, "height": 568})
            await player.click('.pick button >> nth=0')
            await player.click('text=זה אני')
            await player.wait_for_selector('text=אתם בפנים')
            await fits(player, "player lobby phone")
            # Layout size, because the card is still scaling in and a bounding box would measure the animation.
            helper = await host.locator('.kid [data-do=easy]').evaluate('x=>[x.offsetWidth,x.offsetHeight]')
            assert min(helper) >= 44, helper
            await action_visible(player, '[data-do=leave]', "player lobby exit")
            await host.click('[data-do=next]')
            await player.wait_for_selector('.visual-odd .tile', timeout=15000)
            assert await player.locator('.visual-odd .odd-art').count() == 4
            assert await host.locator('.visual-odd .odd-art').count() == 4
            for width, height in [(320, 568), (390, 844), (768, 1024), (1280, 720)]:
                await host.set_viewport_size({"width": width, "height": height})
                await fits(host, f"host answer {width}")
            for width, height in [(320, 568), (390, 844), (768, 1024)]:
                await player.set_viewport_size({"width": width, "height": height})
                await fits(player, f"player answer {width}")
                await action_visible(player, '.visual-odd .tile:last-child', f"last answer {width}")
                dimensions = await player.locator('.visual-odd .odd-art').evaluate_all("xs=>xs.map(x=>({w:x.getBoundingClientRect().width,p:x.parentElement.getBoundingClientRect().width}))")
                assert all(x["w"] <= x["p"] + 1 for x in dimensions), dimensions
            await host.screenshot(path="/tmp/quizzo-odd-host.png")
            await player.set_viewport_size({"width": 390, "height": 844})
            await player.screenshot(path="/tmp/quizzo-odd-phone.png")
            await player.click('.visual-odd .tile >> nth=0')
            await host.wait_for_selector('.visual-odd .n', timeout=15000)
            await host.click('[data-do=next]')
            await player.wait_for_selector('.visual-odd .odd-art.sequence', timeout=15000)
            assert await player.locator('.visual-odd .odd-art.sequence').count() == 4
            await fits(player, "sequence phone")
            await player.screenshot(path="/tmp/quizzo-odd-sequence.png")
            admin = await context.new_page()
            admin.on("pageerror", lambda error: errors.append(str(error)))
            await admin.goto("file:///tmp/quizzo-responsive-admin.html")
            await admin.wait_for_selector('.kpi')
            for width, height in [(320, 568), (390, 844), (768, 1024), (1280, 720)]:
                await admin.set_viewport_size({"width": width, "height": height})
                for tab in ('over', 'crowd', 'games', 'perf'):
                    await admin.click(f'[data-tab={tab}]')
                    await fits(admin, f"admin {tab} {width}")
                    targets = await admin.locator('main button, main select').evaluate_all(
                        "xs=>xs.filter(x=>x.getClientRects().length && !x.disabled).map(x=>({name:x.textContent.trim()||x.ariaLabel,height:x.getBoundingClientRect().height})).filter(x=>x.height<44)")
                    assert not targets, (f"admin touch targets {tab} {width}", targets)
            assert not errors, errors
            print("responsive ok")
            await browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)


asyncio.run(main())
