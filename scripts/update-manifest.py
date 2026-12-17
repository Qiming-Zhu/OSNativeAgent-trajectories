#!/usr/bin/env python3
"""Refresh static presentation hashes while preserving trajectory provenance."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def version_assets():
    # HTML and CSS may outlive a deployment in browser/CDN caches. A changed
    # asset gets a different URL, including the subset font referenced by CSS.
    for name in ('home.css', 'style.css'):
        path = ROOT / name
        def css_url(match):
            asset = match[2].split('?', 1)[0]
            target = ROOT / asset
            if not target.is_file():
                return match[0]
            return f'url({match[1]}{asset}?v={sha(target)[:12]}{match[1]})'
        text = re.sub(r'''url\((["'])([^"']+)\1\)''', css_url, path.read_text())
        path.write_text(text)
    for name in ('index.html', 'demo/index.html'):
        path = ROOT / name
        def html_asset(match):
            asset = match[2].split('?', 1)[0]
            target = ROOT / asset  # demo uses <base href="../">
            if not target.is_file():
                return match[0]
            return f'{match[1]}{asset}?v={sha(target)[:12]}{match[3]}'
        text = re.sub(r'((?:src|href)=")([^"?]+\.(?:js|css)(?:\?[^" ]*)?)(")', html_asset, path.read_text())
        path.write_text(text)


def main():
    export = ROOT / 'data/export-manifest.json'
    manifest = json.loads(export.read_text())
    for item in manifest['files'] + manifest['images']:
        if sha(ROOT / item['path']) != item['sha256']:
            raise ValueError('Trajectory export changed: ' + item['path'])
    if sha(ROOT / 'data/case-selection.json') != manifest['selection_sha256']:
        raise ValueError('Selected runs do not match the export')
    catalog = json.loads((ROOT / 'data/catalog.json').read_text())
    if len({item['id'] for item in catalog}) != 4:
        raise ValueError('Expected four distinct scenario exports')
    for item in catalog:
        data = json.loads((ROOT / 'data' / (item['id'] + '.json')).read_text())
        if any(data[key] != item[key] for key in item):
            raise ValueError('Catalog metadata does not match its trajectory')
    version_assets()
    paths = [ROOT / name for name in (
        '.nojekyll', 'index.html', 'home.css', 'home.js', 'demo/index.html',
        'app.js', 'observations.js', 'style.css', 'findings.css', 'findings.js', 'decisions.css', 'stories.js', 'catalog.js', 'paper.pdf')]
    for directory in ('data', 'fonts', 'assets/figures'):
        paths.extend(path for path in (ROOT / directory).rglob('*') if path.is_file())
    manifest['files'] = [{'path': path.relative_to(ROOT).as_posix(), 'sha256': sha(path)}
                         for path in sorted(set(paths))]
    manifest['site_build'] = {
        'model_calls': 0, 'phone_actions': 0,
        'presentation': 'paper homepage with integrated trajectory demo',
        'source_export_manifest': 'data/export-manifest.json',
        'source_export_manifest_sha256': sha(export),
    }
    (ROOT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    print(f'Checked {len(manifest["images"])} unchanged trajectory images; recorded {len(paths)} presentation files.')


if __name__ == '__main__':
    main()
