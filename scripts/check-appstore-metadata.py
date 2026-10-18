#!/usr/bin/env python3
"""Offline checks for Core App Store metadata and presentation assets."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parent.parent
info=ET.parse(root/'src/appinfo/info.xml').getroot()
assert info.findtext('id')=='hc_shared_app_core'
assert info.findtext('version')=='0.18.8'
for node in ('name','summary','description'):
    elements=info.findall(node)
    assert any(e.get('lang') in (None,'en') and (e.text or '').strip() for e in elements),node
    if node!='name': assert any(e.get('lang')=='cs' and (e.text or '').strip() for e in elements),node+' cs'
assert info.find('dependencies/nextcloud').get('max-version')=='35'
assert ET.parse(root/'src/img/app.svg').getroot().tag.endswith('}svg')
shot=info.find('screenshot')
assert shot is not None, 'Missing catalog screenshot'
base='https://raw.githubusercontent.com/hacesoft/core/v0.18.7/assets/appstore/'
assert shot.text == base+'core-cover-small.png', 'Unexpected screenshot URL'
assert shot.get('small-thumbnail') == base+'core-cover-small.png', 'Unexpected thumbnail URL'
# User-confirmed dependent apps are presented accurately without speculative App Store links.
for lang, marker in [('en', 'not yet published in the Nextcloud App Store'), ('cs', 'nejsou zveřejněné v Nextcloud App Store')]:
    d=next(e.text for e in info.findall('description') if e.get('lang') == lang)
    assert marker in d, 'Missing availability note '+lang
    assert 'https://github.com/hacesoft/GridSight' in d
    assert 'https://github.com/hacesoft/nextcloud-stickynotes' in d
    assert 'https://github.com/hacesoft/Playground' in d
    assert 'https://github.com/hacesoft/Weather' not in d
    assert 'https://github.com/hacesoft/Places-and-Navigation' not in d
    assert 'https://apps.nextcloud.com/apps/' not in d
    assert all(label in d for label in ('GridSight','Wiki', 'Playground'))
# Only built-in Python modules: suitable for the Publisher Docker image.
import struct
for filename, dims in [('core-cover.png', (1280,720)), ('core-cover-small.png',(640,360))]:
    data=(root/'assets/appstore'/filename).read_bytes()
    assert len(data) < 2 * 1024 * 1024, filename+' is larger than App Store screenshot limit'
    assert data[:8]==b'\x89PNG\r\n\x1a\n', 'PNG signature '+filename
    assert struct.unpack('>II', data[16:24]) == dims, 'Image dimensions '+filename

for fn in ('CHANGELOG.md','CHANGELOG.cs.md'):
    assert re.search(r'^## 0\.18\.6\b', (root/fn).read_text(),re.M),fn
print('PASS: App Store metadata, bilingual text, icon and changelog')
