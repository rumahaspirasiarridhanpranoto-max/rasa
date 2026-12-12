"""Rekam tangkapan layar tutorial RASA (mode demo) per peran.
python3 rec.py <peran> <outdir>   -> outdir/NN.jpg + outdir/steps.json
"""
import asyncio, subprocess, time, json, sys, os
from playwright.async_api import async_playwright
from story import STORY, SEED

ROLE, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
CSS = """
.demo{display:none!important}
#tutcap{position:fixed;left:12px;right:12px;bottom:var(--tb,74px);z-index:9999;background:rgba(27,39,128,.96);color:#fff;border-radius:16px;padding:12px 15px 13px;box-shadow:0 8px 24px rgba(0,0,0,.28);font:600 15.5px/1.38 Inter,system-ui,sans-serif}
#tutcap small{display:block;color:#ffd23f;font-weight:800;font-size:11.5px;letter-spacing:.06em;margin-bottom:3px}
.tut-hl{outline:3.5px solid #ffc400!important;outline-offset:3px;border-radius:14px;position:relative;z-index:5}
.toast{display:none!important}
"""

async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', '8766', '-d', '/tmp/tutsite'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
            pg = await ctx.new_page()
            await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await pg.goto('http://localhost:8766/index.html')
            await pg.wait_for_function('typeof vJanjiSaya==="function"')
            await pg.add_style_tag(content=CSS)
            await pg.evaluate(SEED)
            await pg.wait_for_timeout(300)
            meta = []
            for i, st in enumerate(STORY[ROLE]):
                if st.get('js'):
                    await pg.evaluate(st['js'])
                    await pg.wait_for_timeout(st.get('wait', 700))
                    await pg.add_style_tag(content=CSS)
                for a in st.get('fill', []):
                    await pg.fill(a[0], a[1])
                if st.get('scroll'):
                    await pg.evaluate("s=>{const e=document.querySelector(s);if(e)e.scrollIntoView({block:'center'})}", st['scroll'])
                if st.get('scrolly') is not None:
                    await pg.evaluate(f"scrollTo(0,{st['scrolly']})")
                await pg.evaluate("""([hl,lab,txt,tb])=>{document.querySelectorAll('.tut-hl').forEach(e=>e.classList.remove('tut-hl'));
                  if(hl){const e=typeof hl==='string'?document.querySelector(hl):null;if(e)e.classList.add('tut-hl')}
                  let c=document.getElementById('tutcap');if(!c){c=document.createElement('div');c.id='tutcap';document.body.appendChild(c)}
                  c.style.setProperty('--tb',tb+'px');c.innerHTML='<small>'+lab+'</small>'+txt}""",
                                  [st.get('hl'), st['lab'], st['cap'], st.get('tb', 74 if st.get('nav', True) else 16)])
                if st.get('hltext'):
                    await pg.evaluate("""t=>{const els=[...document.querySelectorAll('button,.chip,.tile,.card,a,.amb,.up')].filter(e=>e.innerText&&e.innerText.trim().startsWith(t));const e=els[0];if(e){e.classList.add('tut-hl');if(!window.__noscroll)e.scrollIntoView({block:'center'})}}""", st['hltext'])
                await pg.wait_for_timeout(250)
                fn = f'{OUT}/{i:02d}.jpg'
                await pg.screenshot(path=fn, type='jpeg', quality=92)
                meta.append({'img': fn, 'say': st['say'], 'lab': st['lab']})
            json.dump(meta, open(f'{OUT}/steps.json', 'w'), ensure_ascii=False, indent=1)
            print('errors:', errs)
            await b.close()
    finally:
        srv.kill()

asyncio.run(main())
