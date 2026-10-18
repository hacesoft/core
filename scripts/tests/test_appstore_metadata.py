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
        self.assertIn('core-cover.png', shot.text)

if __name__ == '__main__':
    unittest.main()
