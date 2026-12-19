import yaml, json, pathlib

root = pathlib.Path('/home/leon/dev/leonbookinsKarpathos/docs/udml-standalone')
udml = yaml.safe_load((root/'leonbookinsKarpathos.udml.yaml').read_text())
out = root/'simulations/sim-01-openapi-rest'

spec = {
    'openapi': '3.0.3',
    'info': {
        'title': udml['system']['name'] + ' API (generated skeleton)',
        'version': udml['system']['version'],
        'description': 'Generated from UDML. Skeleton only: schemas/errors/examples need refinement.'
    },
    'paths': {},
    'components': {'schemas': {}, 'securitySchemes': {'sessionCookie': {'type':'apiKey','in':'cookie','name':'JSESSIONID'}}}
}

# schemas
for name, ent in udml.get('entities', {}).items():
    props = {}
    required = []
    for fname, f in ent.get('fields', {}).items():
        t = f.get('type')
        p = {'x-udml-type': t}
        if t == 'string' or t == 'datetime':
            p['type'] = 'string'
        elif t == 'integer':
            p['type'] = 'integer'
        elif t == 'boolean':
            p['type'] = 'boolean'
        elif t == 'date':
            p['type'] = 'string'; p['format'] = 'date'
        elif t == 'money':
            p['type'] = 'number'; p['format'] = 'double'; p['x-currency']=f.get('currency','EUR')
        elif t == 'enum':
            p['type'] = 'string'; p['enum'] = f.get('values', [])
        elif isinstance(t,str) and t.startswith('EntityRef'):
            p['type'] = 'string'; p['x-ref'] = t
        else:
            p['type'] = 'string'
        if f.get('format'): p['format'] = f['format']
        if f.get('required'): required.append(fname)
        if f.get('computed'): p['readOnly'] = True
        if f.get('writeOnly'): p['writeOnly'] = True
        props[fname]=p
    schema = {'type':'object','properties':props}
    if required: schema['required']=required
    spec['components']['schemas'][name]=schema

# paths
for res in udml.get('apis',{}).get('rest',{}).get('resources',[]):
    base = res.get('basePath','')
    for op in res.get('operations',[]):
        path = base + op.get('path','')
        method = op.get('method','get').lower()
        spec['paths'].setdefault(path,{})[method] = {
            'operationId': op.get('id', f"{res.get('entity')}_{op.get('op')}"),
            'summary': f"{op.get('op')} {res.get('entity')}",
            'x-roles': op.get('roles',[]),
            'responses': {
                '200': {'description': 'OK'},
                '400': {'description': 'Validation/conflict (needs schema)'},
                '401': {'description': 'Unauthorized'},
                '403': {'description': 'Forbidden'}
            }
        }
        if op.get('request'):
            spec['paths'][path][method]['requestBody']={'required':True,'content':{'application/json':{'schema':{'x-udml':op['request']}}}}
        if op.get('request_query'):
            spec['paths'][path][method]['parameters']=[{'name':q,'in':'query','schema':{'type':'string'}} for q in op['request_query']]

(out/'openapi.generated.json').write_text(json.dumps(spec, indent=2, ensure_ascii=False))
(out/'README.md').write_text('# Simulation 01 - OpenAPI/REST skeleton\n\n**Input:** `../../leonbookinsKarpathos.udml.yaml`\n**Command:** `python3 generate.py`\n\n## What was generated\n- `openapi.generated.json`: OpenAPI 3.0 skeleton (paths + component schemas + role extensions).\n\n## Result\n- Generated successfully.\n- Covers REST operations and basic entity schemas.\n\n## Gaps exposed\n- No real request/response DTO schemas per operation (only names/refs partially).\n- No error response schemas/examples.\n- Date format differs (UI ISO vs API dd/MM/yyyy) not modeled as schema format mapping.\n- Money represented loosely (number) vs actual integer-cents DB/JSON behavior needs explicit rule.\n- Auth/CSRF/login endpoints not fully represented as OpenAPI flows.\n- PDF endpoint response type not fully described.\n')
print('ok', len(spec['paths']), 'paths', len(spec['components']['schemas']), 'schemas')
