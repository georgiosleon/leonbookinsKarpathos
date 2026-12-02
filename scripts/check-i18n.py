#!/usr/bin/env python3
"""Basic i18n consistency checks for frontend locale JSON files.

Checks:
- every locale has the same key set as en/translation.json
- reports keys not referenced in frontend source (informational)
Exit non-zero on missing/extra keys.
"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCALES = ROOT / 'frontend/src/locales'
EN = LOCALES / 'en/translation.json'


def load(path: Path):
    return json.loads(path.read_text(encoding='utf-8'))


def main() -> int:
    en = load(EN)
    en_keys = set(en.keys())
    ok = True
    for path in sorted(LOCALES.glob('*/translation.json')):
        lang = path.parent.name
        data = load(path)
        keys = set(data.keys())
        missing = sorted(en_keys - keys)
        extra = sorted(keys - en_keys)
        if missing or extra:
            ok = False
            print(f'{lang}: missing={len(missing)} extra={len(extra)}')
            for k in missing[:20]:
                print(f'  missing: {k}')
            for k in extra[:20]:
                print(f'  extra: {k}')
    src = ''
    for ext in ('js', 'jsx', 'ts', 'tsx', 'html', 'css'):
        for f in (ROOT / 'frontend/src').rglob(f'*.{ext}'):
            src += f.read_text(encoding='utf-8', errors='ignore') + '\n'
    unused = [k for k in en_keys if k not in src]
    print(f'unused_in_frontend_source={len(unused)} (informational)')
    for k in sorted(unused)[:30]:
        print(f'  unused: {k}')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(main())
