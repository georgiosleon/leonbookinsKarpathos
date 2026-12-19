import yaml, json, pathlib
root = pathlib.Path('/home/leon/dev/leonbookinsKarpathos/docs/udml-standalone')
udml = yaml.safe_load((root/'leonbookinsKarpathos.udml.yaml').read_text())
out = root/'simulations/sim-03-jsonforms-ui'

# Booking JSON Schema
booking = udml['entities']['Booking']
props={}; required=[]
ui_elements=[]
for name,f in booking['fields'].items():
    t=f.get('type')
    p={}
    if t=='string': p['type']='string'
    elif t=='integer': p['type']='integer'
    elif t=='boolean': p['type']='boolean'
    elif t=='date': p['type']='string'; p['format']='date'
    elif t=='datetime': p['type']='string'; p['format']='date-time'
    elif t=='money': p['type']='number'
    elif t=='enum': p['type']='string'; p['enum']=f.get('values',[])
    elif isinstance(t,str) and t.startswith('EntityRef'): p['type']='string'
    else: p['type']='string'
    if f.get('maxLength'): p['maxLength']=f['maxLength']
    if f.get('minimum') is not None: p['minimum']=f['minimum']
    if f.get('format')=='email': p['format']='email'
    props[name]=p
    if f.get('required'): required.append(name)
    # UI schema element
    ui = f.get('ui')
    if ui and ui!='Hidden':
        control={'type':'Control','scope':f"#/properties/{name}", 'label':name}
        if ui=='TextArea': control['options']={'multi':True}
        if ui=='ReadOnlyField': control['options']= {**control.get('options',{}), 'readonly': True}
        ui_elements.append(control)

schema={'type':'object','properties':props,'required':required}
uischema={'type':'VerticalLayout','elements':ui_elements}

(out/'booking.schema.json').write_text(json.dumps(schema, indent=2, ensure_ascii=False))
(out/'booking.uischema.json').write_text(json.dumps(uischema, indent=2, ensure_ascii=False))

# screen manifest
screens=[]
for s in udml.get('ui',{}).get('screens',[]):
    screens.append({
        'id':s['id'],'name':s.get('name'),'route':s.get('route'),'roles':s.get('roles'),
        'components':[{'id':c.get('id'),'type':c.get('type'),'entity':c.get('entity'),'actions':c.get('actions',[])} for c in s.get('components',[])]
    })
(out/'screens.generated.json').write_text(json.dumps(screens, indent=2, ensure_ascii=False))
(out/'README.md').write_text('# Simulation 03 - JSON Forms / UI skeleton\n\n**Input:** `../../leonbookinsKarpathos.udml.yaml`\n**Command:** `python3 generate.py`\n\n## What was generated\n- `booking.schema.json` (JSON Schema draft for Booking)\n- `booking.uischema.json` (JSON Forms-style UI schema draft)\n- `screens.generated.json` (screen/component manifest)\n\n## Result\n- Generated successfully for basic form/table/timeline structure.\n\n## Gaps exposed\n- No layout/wireframe positions, grouping, columns, responsive behavior.\n- No i18n labels/messages (uses raw field names).\n- No custom renderer specs for complex components (`Timeline`, housekeeping `StatusSelect`, `CrudTable` row actions).\n- No conditional rules/visibility beyond basic readonly.\n- No date-format mapping (ISO UI vs dd/MM/yyyy API) and money/currency formatting rules.\n- No lookup datasource wiring details (async loading, caching, disabled options logic).\n')
print('ok')
