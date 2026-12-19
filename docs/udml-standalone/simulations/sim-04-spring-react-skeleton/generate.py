import yaml, pathlib, re
root = pathlib.Path('/home/leon/dev/leonbookinsKarpathos/docs/udml-standalone')
udml = yaml.safe_load((root/'leonbookinsKarpathos.udml.yaml').read_text())
out = root/'simulations/sim-04-spring-react-skeleton'

# simple outputs
entities = list(udml.get('entities',{}).keys())
screens = udml.get('ui',{}).get('screens',[])
rest = udml.get('apis',{}).get('rest',{}).get('resources',[])

def java_type(t):
    if t=='string': return 'String'
    if t=='integer': return 'Integer'
    if t=='boolean': return 'Boolean'
    if t=='date': return 'LocalDate'
    if t=='datetime': return 'LocalDateTime'
    if t=='money': return 'BigDecimal'
    if t=='enum': return 'String /*enum*/'
    if isinstance(t,str) and t.startswith('EntityRef'): return 'String /*ref*/'
    return 'String'

# entity stubs
ent_dir = out/'spring'/'model'
ent_dir.mkdir(parents=True, exist_ok=True)
for name, ent in udml.get('entities',{}).items():
    fields=[]
    for fname,f in ent.get('fields',{}).items():
        fields.append(f"  private {java_type(f.get('type'))} {fname}; // {f.get('type')}")
    (ent_dir/f"{name}.java").write_text(
        f"// GENERATED SKELETON from UDML - manual review required\npublic class {name} {{\n" + "\n".join(fields) + "\n}\n"
    )

# controller stubs
ctrl_dir = out/'spring'/'api'
ctrl_dir.mkdir(parents=True, exist_ok=True)
for res in rest:
    name=res['entity']
    methods=[]
    for op in res.get('operations',[]):
        methods.append(f"  // {op.get('method')} {res.get('basePath')}{op.get('path')} roles={op.get('roles',[])} op={op.get('op')}")
        methods.append(f"  public Object {op.get('id','op').lower().replace('-','_')}() {{ throw new UnsupportedOperationException(\"TODO\"); }}")
    (ctrl_dir/f"{name}Controller.stub.java").write_text(
        f"// GENERATED SKELETON from UDML\npublic class {name}Controller {{\n" + "\n".join(methods) + "\n}\n"
    )

# react stubs
react_dir = out/'react'/'pages'
react_dir.mkdir(parents=True, exist_ok=True)
for s in screens:
    comp = "\n".join([f"      <div>{c.get('id')} ({c.get('type')})</div>" for c in s.get('components',[])])
    (react_dir/f"{s['id']}.jsx").write_text(
        f"// GENERATED SKELETON from UDML\nexport function {s['id'].replace('-','_')}() {{\n  return (\n    <div>\n      <h1>{s.get('name')}</h1>\n{comp}\n    </div>\n  );\n}}\n"
    )

(out/'manifest.txt').write_text(
    "entities=" + ",".join(entities) + "\n" +
    "screens=" + ",".join([s['id'] for s in screens]) + "\n" +
    "rest_resources=" + ",".join([r['entity'] for r in rest]) + "\n"
)
(out/'README.md').write_text('# Simulation 04 - Spring + React skeleton generation\n\n**Input:** `../../leonbookinsKarpathos.udml.yaml`\n**Command:** `python3 generate.py`\n\n## What was generated\n- `spring/model/*.java` entity stubs\n- `spring/api/*Controller.stub.java` REST controller stubs\n- `react/pages/*.jsx` screen stubs\n- `manifest.txt`\n\n## Result\n- Generated successfully as a structural scaffold.\n\n## Gaps exposed (why this is NOT the full app)\n- No real Spring wiring (annotations, repos, services, security, validation, exception handlers, transactions).\n- No real DTO mapping / date-money converters / overlap logic / PDF generation.\n- No React state, hooks, API client, forms, tables, timeline behavior, i18n, styling.\n- No build files (pom.xml, package.json, vite config), configs, migrations, scripts.\n- No tests beyond what would need to be written from scenarios.\n\n## Conclusion\nUDML can drive a **scaffold generator** now; full app generation needs the missing specs listed in `../../gap-analysis/missing_gap_analysis.md`.\n')
print('ok')
