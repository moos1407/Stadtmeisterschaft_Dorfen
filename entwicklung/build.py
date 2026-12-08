#!/usr/bin/env python3
"""Baut die Einzeldatei Stadtmeisterschaft.html aus src/ und den Bibliotheken in lib/."""
import base64, pathlib, sys

root = pathlib.Path(__file__).resolve().parent
src, lib = root / 'src', root / 'lib'
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root.parent / 'Stadtmeisterschaft.html'

def r(p):
    return p.read_text(encoding='utf-8')

def safe(js, name):
    if '</script' in js.lower():
        js = js.replace('</script', '<\\/script').replace('</SCRIPT', '<\\/SCRIPT')
    return js

logo = 'data:image/jpeg;base64,' + base64.b64encode((src / 'logo.jpg').read_bytes()).decode()
app = r(src / 'app.js').replace('%%LOGO%%', logo)
html = r(src / 'app.html')
parts = {
    '/*%%CSS%%*/': r(src / 'app.css'),
    '/*%%XLSX%%*/': safe(r(lib / 'xlsx.core.min.js'), 'xlsx'),
    '/*%%JSPDF%%*/': safe(r(lib / 'jspdf.umd.min.js'), 'jspdf'),
    '/*%%AUTOTABLE%%*/': safe(r(lib / 'jspdf.plugin.autotable.min.js'), 'autotable'),
    '/*%%APP%%*/': safe(app, 'app'),
}
for k, v in parts.items():
    assert k in html, k
    html = html.replace(k, v)
out.write_text(html, encoding='utf-8')
print(out, len(html) // 1024, 'KB')
