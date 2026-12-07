"""Installs dsh-hina-theme into the desktop DSH profile (outside the workspace)."""
import json
import shutil
import pathlib

SRC = pathlib.Path(r'C:\Users\xzh666\Documents\deepseek-harness\default-workspace\dsh-hina-theme')
PROFILE = pathlib.Path(r'C:\Users\xzh666\.dsh\profiles\desktop')
DEST = PROFILE / 'node_modules' / 'dsh-hina-theme'
NAME = 'dsh-hina-theme'
VERSION = json.loads((SRC / 'package.json').read_text('utf-8'))['version']

# 1. copy the package (same file set as package.json "files")
if DEST.exists():
    shutil.rmtree(DEST)
DEST.mkdir(parents=True)
for item in ('package.json', 'cordis.patch.yml', 'lib', 'locale', 'assets', 'README.md', 'DETAIL.md', 'DETAIL.zh.md'):
    source = SRC / item
    if source.is_dir():
        shutil.copytree(source, DEST / item)
    else:
        shutil.copy2(source, DEST / item)
print('copied ->', DEST)

# 2. register the bundle in the profile manifest
manifest_path = PROFILE / 'package.json'
backup = PROFILE / 'package.json.bak-hina'
if not backup.exists():
    shutil.copy2(manifest_path, backup)
manifest = json.loads(manifest_path.read_text('utf-8'))
manifest.setdefault('dependencies', {})[NAME] = VERSION
manifest.setdefault('dsh', {}).setdefault('profile', {}).setdefault('bundles', [])
if NAME not in manifest['dsh']['profile']['bundles']:
    manifest['dsh']['profile']['bundles'].append(NAME)
manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', 'utf-8')
print('manifest updated:', json.dumps(manifest['dsh']['profile']['bundles'], ensure_ascii=False))
print('dependencies:', json.dumps(manifest['dependencies'], ensure_ascii=False))
