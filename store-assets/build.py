#!/usr/bin/env python3
"""Compose Ro'i Play Store graphics: python3 store-assets/build.py
Needs Microsoft Edge (or set CHROME). Raw emulator captures in raw/, output in play/."""
import os, subprocess, pathlib, time

ROOT = pathlib.Path(__file__).parent.resolve()
CHROME = os.environ.get("CHROME", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")
(ROOT / "play").mkdir(exist_ok=True)

SLIDES = [
    ("01-home", "روعي بيفتكر بدالك", "آية، صلاة، وشكر النهاردة، كلها قدامك في مكان واحد"),
    ("02-leyaana", "ليا أنا", "آية اليوم والأسبوع، وأسماء الله وبركاته باسمك"),
    ("03-memorize", "احفظ آياتك بسهولة", "التطبيق بيحدد إمتى تراجع كل آية بالتكرار المتباعد"),
    ("04-intercession", "تشفع لأجل اللي بتحبهم", "اكتب مين محتاج صلاتك وتابع صلواتك كل يوم"),
    ("05-gratitude", "دفتر الشكر", "سطر شكر واحد كل يوم يتحول لشهادة على أمانة ربنا"),
]

CSS = """@font-face{font-family:T;font-weight:700;src:url("fonts/Tajawal-Bold.ttf")}
@font-face{font-family:T;font-weight:400;src:url("fonts/Tajawal-Regular.ttf")}
*{margin:0;box-sizing:border-box}html,body{overflow:hidden}
.stage{position:absolute;inset:0;overflow:hidden;font-family:T,sans-serif;color:#3a2814;
  background:linear-gradient(165deg,#fbe7c8 0%,#f0b878 55%,#d98a3d 100%)}
.blob{position:absolute;border-radius:50%;background:rgba(255,255,255,.28)}"""

PHONE = CSS + """
html,body{width:1080px;height:1920px}
.txt{direction:rtl;position:absolute;top:90px;left:70px;right:70px;height:340px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
h1{font-weight:700;font-size:92px;line-height:1.25}
p{font-weight:400;font-size:42px;margin-top:22px;opacity:.85}
.phone{position:absolute;top:470px;left:130px;width:820px;padding:18px;background:#1b1410;border-radius:112px;box-shadow:0 40px 90px rgba(90,45,0,.4),inset 0 0 0 3px #3a2e24}
.scr{overflow:hidden;border-radius:94px}
.phone img{display:block;width:100%;margin-top:-82px}"""

def shot(html, out, w, h):
    page = ROOT / "_page.html"; page.write_text(html)
    out.unlink(missing_ok=True)
    p = subprocess.Popen([CHROME, "--headless=new", "--user-data-dir=/tmp/edge-shot", "--virtual-time-budget=3000",
        "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", f"--window-size={w},{h}",
        f"--screenshot={out}", page.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(120):
        time.sleep(0.5)
        if out.exists() and out.stat().st_size > 0 and p.poll() is None:
            time.sleep(1); break
        if p.poll() is not None: break
    p.kill(); page.unlink(); print("wrote", out)

for raw, title, sub in SLIDES:
    body = (f'<div class="stage"><div class="blob" style="width:760px;height:760px;top:-300px;right:-260px"></div>'
            f'<div class="blob" style="width:520px;height:520px;top:900px;left:-300px"></div>'
            f'<div class="txt"><h1>{title}</h1><p>{sub}</p></div>'
            f'<div class="phone"><div class="scr"><img src="raw/{raw}.png"></div></div></div>')
    shot(f'<!doctype html><html lang="ar"><meta charset="utf-8"><style>{PHONE}</style><body>{body}</body></html>',
         ROOT / "play" / f"{raw}.png", 1080, 1920)

# feature graphic 1024x500
FG = CSS + """html,body{width:1024px;height:500px}
.row{position:absolute;inset:0;display:flex;direction:rtl;align-items:center;padding:0 70px;gap:50px}
.logo{width:230px;height:230px;border-radius:52px;box-shadow:0 20px 50px rgba(90,45,0,.35)}
h1{font-weight:700;font-size:96px;line-height:1.1}p{font-size:36px;margin-top:14px;opacity:.88;line-height:1.4}"""
fg = (f'<div class="stage"><div class="blob" style="width:600px;height:600px;top:-250px;left:-150px"></div>'
      f'<div class="row"><img class="logo" src="../app/assets/images/icon.png"><div><h1>روعي</h1>'
      f'<p>كلمتك، وهويتك، وصلاتك…<br>في مكان واحد</p></div></div></div>')
shot(f'<!doctype html><html lang="ar"><meta charset="utf-8"><style>{FG}</style><body>{fg}</body></html>',
     ROOT / "play" / "feature-graphic.png", 1024, 500)
