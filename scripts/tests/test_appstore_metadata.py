import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

class MetadataChecks(unittest.TestCase):
    def test_bilingual_metadata_icon_changelog(self):
        p = subprocess.run([sys.executable, str(ROOT / 'scripts/check-appstore-metadata.py')], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)

    def test_build_release_includes_icon_and_changelog(self):
        src = (ROOT / 'build-release.sh').read_text()
        declaration = next(line for line in src.splitlines() if line.startswith('RUNTIME_ITEMS='))
        runtime_items = set(declaration.partition('=')[2].strip('"').split())
        self.assertTrue({'appinfo', 'css', 'img', 'js', 'l10n', 'lib'} <= runtime_items)
        self.assertIn('"$APP/CHANGELOG.md"', src)
        self.assertIn('"$APP/CHANGELOG.cs.md"', src)
        self.assertIn('build doc docs src assets .github)',src)

    def test_public_thumbnail_is_in_metadata(self):
        import xml.etree.ElementTree as ET
        info=ET.parse(ROOT/'src/appinfo/info.xml').getroot()
        shot=info.find('screenshot')
        self.assertIsNotNone(shot)
        self.assertIn('core-cover-small.png', shot.get('small-thumbnail'))
        self.assertIn('core-cover-small.png', shot.text)

    def test_repository_links_in_both_languages(self):
        import xml.etree.ElementTree as ET
        info=ET.parse(ROOT/'src/appinfo/info.xml').getroot()
        for lang in ('en', 'cs'):
            d=next(e.text for e in info.findall('description') if e.get('lang')==lang)
            for repo in ('GridSight', 'StickyNotes', 'Weather', 'Places-and-Navigation', 'Wiki', 'familytree', 'Playground'):
                self.assertIn(f'https://github.com/hacesoft/{repo}', d)

if __name__ == '__main__':
    unittest.main()
