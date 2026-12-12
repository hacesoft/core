#!/usr/bin/env python3
"""Offline checks for Core App Store metadata and presentation assets."""
from pathlib import Path
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parent.parent
info=ET.parse(root/'src/appinfo/info.xml').getroot()
assert info.findtext('id')=='hc_shared_app_core'
# 2026-12-04 / 0.20.10 — úplnost jazyků a konzistence verze.
import re
import json
s_version = info.findtext('version')
assert re.fullmatch(r'\d+\.\d+\.\d+', s_version)
assert f"VERSION = '{s_version}'" in (root/'src/lib/AppInfo/Application.php').read_text()
assert f"CORE_VERSION = '{s_version}'" in (root/'build/frontend/version.ts').read_text()
# 2026-12-12 / 0.31.6: synchronizace NPM metadat s autoritativním info.xml.
# Předpony: o = objekt, s = řetězec.
o_package = json.loads((root/'build/package.json').read_text())
o_lock = json.loads((root/'build/package-lock.json').read_text())
assert o_package.get('version') == s_version, 'package.json version differs from info.xml'
assert o_lock.get('version') == s_version, 'package-lock.json version differs from info.xml'
assert o_lock.get('packages', {}).get('', {}).get('version') == s_version, 'package-lock.json root version differs from info.xml'
a_languages = {'en','cs','de','es','fr','it','nl','pl','pt','sk','uk'}
for s_tag in ('name','summary','description'):
    a_nodes = info.findall(s_tag)
    a_locales = [o_node.get('lang', 'en') for o_node in a_nodes]
    assert len(a_locales) == len(set(a_locales)) and set(a_locales) == a_languages, (s_tag, a_locales)
    assert all((o_node.text or '').strip() for o_node in a_nodes), s_tag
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
# 2026-12-04 / 0.30.1: compare all declared image URLs with both README files.
for s_readme in ('README.md', 'README_CZ.md'):
    s_body = (root / s_readme).read_text()
    for o_shot in info.findall('screenshot'):
        for s_url in (o_shot.text, o_shot.get('small-thumbnail')):
            if s_url:
                assert s_url.strip() in s_body, (s_readme, s_url)
# Verify the same public dependent repositories in both languages.
for lang in ('en', 'cs'):
    d=next(e.text for e in info.findall('description') if e.get('lang') == lang)
    for repo in ('GridSight', 'StickyNotes', 'Weather', 'Places-and-Navigation', 'Wiki', 'familytree', 'Playground'):
        assert f'https://github.com/hacesoft/{repo}' in d, (lang, repo)
# Only built-in Python modules: suitable for the Publisher Docker image.
import struct
for filename, dims in [('core-cover.png', (1280,720)), ('core-cover-small.png',(640,360))]:
    data=(root/'assets/appstore'/filename).read_bytes()
    assert len(data) < 2 * 1024 * 1024, filename+' is larger than App Store screenshot limit'
    assert data[:8]==b'\x89PNG\r\n\x1a\n', 'PNG signature '+filename
    assert struct.unpack('>II', data[16:24]) == dims, 'Image dimensions '+filename

for fn in ('CHANGELOG.md','CHANGELOG.cs.md'):
    assert f"## {info.findtext('version')}" in (root/fn).read_text(), fn
print('PASS: App Store metadata, 11 language metadata, version, icon and changelog')
