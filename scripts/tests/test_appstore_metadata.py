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
        self.assertIn('RUNTIME_ITEMS="appinfo css img js lib"', src)
        self.assertIn('"$APP/CHANGELOG.md"', src)
        self.assertIn('"$APP/CHANGELOG.cs.md"', src)
        self.assertIn('build docs src assets .github)',src)

    def test_public_thumbnail_is_in_metadata(self):
        import xml.etree.ElementTree as ET
        info=ET.parse(ROOT/'src/appinfo/info.xml').getroot()
        shot=info.find('screenshot')
        self.assertIsNotNone(shot)
        self.assertIn('core-cover-small.png', shot.get('small-thumbnail'))
        self.assertIn('core-cover-small.png', shot.text)

    def test_availability_note_in_both_languages(self):
        import xml.etree.ElementTree as ET
        info=ET.parse(ROOT/'src/appinfo/info.xml').getroot()
        for lang in ('en', 'cs'):
            d=next(e.text for e in info.findall('description') if e.get('lang')==lang)
            self.assertIn('GridSight', d)
            self.assertIn('Žluté lístečky', d)
            self.assertIn('Nextcloud App Store', d)
            self.assertNotIn('https://apps.nextcloud.com/apps/', d)
            self.assertIn('https://github.com/hacesoft/GridSight', d)
            self.assertIn('https://github.com/hacesoft/nextcloud-stickynotes', d)
            self.assertIn('https://github.com/hacesoft/Playground', d)
            self.assertNotIn('https://github.com/hacesoft/Weather', d)
            self.assertNotIn('https://github.com/hacesoft/Places-and-Navigation', d)

if __name__ == '__main__':
    unittest.main()
