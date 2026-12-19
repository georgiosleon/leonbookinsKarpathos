import yaml, pathlib
root = pathlib.Path('/home/leon/dev/leonbookinsKarpathos/docs/udml-standalone')
udml = yaml.safe_load((root/'leonbookinsKarpathos.udml.yaml').read_text())
out = root/'simulations/sim-02-sql-ddl'

type_map = {
    'TEXT':'TEXT','INTEGER':'INTEGER','BOOLEAN':'INTEGER','DATE':'TEXT','DATETIME':'TEXT'
}
# map by declared column type; fallback
lines = ['-- Generated from UDML (skeleton). Review types/nullability/FKs/migrations before use.','PRAGMA foreign_keys = ON;','']
for t in udml.get('db',{}).get('tables',[]):
    cols=[]; fks=[]; uniques=[]
    for c in t.get('columns',[]):
        sqlt = c.get('type','TEXT')
        # normalize to sqlite-ish
        if sqlt.upper() in ('BOOLEAN',): sqlt='INTEGER'
        if sqlt.upper() in ('DATE','DATETIME'): sqlt='TEXT'
        col = f"  {c['name']} {sqlt}"
        if not c.get('nullable', True): col += ' NOT NULL'
        if c.get('unique'): col += ' UNIQUE'
        cols.append(col)
        if c.get('fk'):
            ref_table, ref_col = c['fk'].split('.')
            fks.append(f"  FOREIGN KEY ({c['name']}) REFERENCES {ref_table}({ref_col})")
    pk = t.get('primaryKey',[])
    if pk:
        cols.append(f"  PRIMARY KEY ({', '.join(pk)})")
    cols.extend(fks)
    lines.append(f"CREATE TABLE IF NOT EXISTS {t['name']} (")
    lines.append(',\n'.join(cols))
    lines.append(');')
    for idx in t.get('indexes',[]):
        lines.append(f"CREATE INDEX IF NOT EXISTS {idx['name']} ON {t['name']} ({', '.join(idx['columns'])});")
    lines.append('')

(out/'schema.generated.sql').write_text('\n'.join(lines))
(out/'README.md').write_text('# Simulation 02 - SQL DDL skeleton\n\n**Input:** `../../leonbookinsKarpathos.udml.yaml`\n**Command:** `python3 generate.py`\n\n## What was generated\n- `schema.generated.sql` for tables declared in UDML (bookings, rooms, users).\n\n## Result\n- Generated successfully.\n\n## Gaps exposed\n- Only 3 tables modeled; missing tables from actual DB/app domain: `customer_types`, `booking_agencies`, `guest_count_options`, join/aux tables if any.\n- Missing constraints/defaults/checks (enum checks, date checks, money >=0).\n- Missing indexes beyond one example.\n- Money stored as INTEGER cents is implied but not fully enforced/mapped.\n- No migrations/seed data/admin bootstrap.\n- No compatibility strategy for existing SQLite DB files.\n')
print('ok')
