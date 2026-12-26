#!/usr/bin/env python3
# Regenerate onboarding-mockup.html from index.html so the mockup always loads the same assets as the live app.
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
h = (root/'index.html').read_text()
v = re.search(r'name="atlas-version" content="([^"]+)"', h).group(1)
h = h.replace('<title>Atlas</title>', '<title>Atlas · onboarding mockup</title>', 1)
h = re.sub(r'(<link rel="stylesheet" href="assets/ratings\.css\?v=[^"]+">)', r'\1\n<link rel="stylesheet" href="mockup/onboarding.css?v=%s">' % v, h, 1)
h = re.sub(r'(<body[^>]*>)', r'\1\n<div class="mockbanner">MOCKUP · nothing is saved</div>\n<script>if(!/^#\\/onb/.test(location.hash)) history.replaceState(null,"","#/onb/1");</script>', h, 1)
# app.js is booted by assets/cloud.js (APPS list), not by a <script> tag. In the mockup, swap the cloud.js tag for a loader
# that splices the onboarding mockup into app.js's closure, serves it as a blob URL, and points cloud.js's APPS entry at it.
loader = ('<script>/* mockup loader: cloud.js boots a copy of app.js with the onboarding mockup spliced into its closure */\n'
  "Promise.all(['assets/cloud.js?v=%s','app.js?v=%s','mockup/onboarding.js?v=%s'].map(u=>fetch(u).then(r=>r.text()))).then(([c,a,m])=>{ const i=a.indexOf('\\n})();')+1; const b=URL.createObjectURL(new Blob([a.slice(0,i)+'\\n'+m+'\\n'+a.slice(i)],{type:'text/javascript'})); const s=document.createElement('script'); s.text=c.replace(/'app\\.js\\?v=[^']*'/,JSON.stringify(b)); document.body.appendChild(s); });\n</script>") % (v, v, v)
h, n = re.subn(r'<script src="assets/cloud\.js\?v=[^"]+"></script>', lambda _m: loader, h)
assert n == 1, 'cloud.js script tag not found in index.html'
(root/'onboarding-mockup.html').write_text(h)
print('mockup built', v)
