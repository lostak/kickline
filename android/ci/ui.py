# Find an on-screen element by (part of) its text in a uiautomator dump; print "x y" of its centre.
# usage: python3 ui.py <dump.xml> <text> [<text> ...]   (first text that matches wins)
import re, sys, xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
except Exception:
    sys.exit(1)
for want in sys.argv[2:]:
    w = want.lower()
    for n in root.iter('node'):
        t = (n.get('text') or '') + ' ' + (n.get('content-desc') or '')
        if w in t.lower():
            m = re.findall(r'\d+', n.get('bounds') or '')
            if len(m) == 4:
                x1, y1, x2, y2 = map(int, m)
                print((x1 + x2) // 2, (y1 + y2) // 2)
                sys.exit(0)
sys.exit(1)
