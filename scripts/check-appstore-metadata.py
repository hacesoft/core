#!/usr/bin/env python3
"""Offline checks for Core App Store metadata and presentation assets."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parent.parent
info=ET.parse(root/'src/appinfo/info.xml').getroot()
assert info.findtext('id')=='hc_shared_app_core'
assert info.findtext('version')=='0.18.6'
for node in ('name','summary','description'):
    elements=info.findall(node)
    assert any(e.get('lang') in (None,'en') and (e.text or '').strip() for e in elements),node
    if node!='name': assert any(e.get('lang')=='cs' and (e.text or '').strip() for e in elements),node+' cs'
assert info.find('dependencies/nextcloud').get('max-version')=='35'
assert ET.parse(root/'src/img/app.svg').getroot().tag.endswith('}svg')
for fn in ('CHANGELOG.md','CHANGELOG.cs.md'):
    assert re.search(r'^## 0\.18\.6\b', (root/fn).read_text(),re.M),fn
print('PASS: App Store metadata, bilingual text, icon and changelog')
