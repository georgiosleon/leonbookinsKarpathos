import json, yaml, pathlib, datetime, re
from collections import Counter

root = pathlib.Path('/home/leon/dev/leonbookinsKarpathos/docs/udml-standalone')
udml_path = root/'leonbookinsKarpathos.udml.yaml'
report = {
    'checked_at': datetime.datetime.now().isoformat(),
    'input': str(udml_path),
    'ok': True,
    'checks': [],
    'metrics': {},
    'issues': [],
}

def add(name, ok, details):
    report['checks'].append({'name': name, 'ok': bool(ok), 'details': details})
    if not ok:
        report['ok'] = False

# Parse UDML
try:
    udml = yaml.safe_load(udml_path.read_text())
    add('parse_udml_yaml', True, 'YAML parsed')
except Exception as e:
    add('parse_udml_yaml', False, str(e))
    (root/'research/checks/math-check-report.json').write_text(json.dumps(report, indent=2))
    print('FAIL')
    raise

# Collect IDs
rules = udml.get('rules', [])
rule_ids = [r.get('id') for r in rules]
screens = udml.get('ui',{}).get('screens', [])
screen_ids = [s.get('id') for s in screens]
component_ids = []
for s in screens:
    for c in s.get('components', []):
        if c.get('id'): component_ids.append(c['id'])
        # nested children
        def walk(x):
            if isinstance(x, dict):
                if x.get('id') and x.get('component'):
                    component_ids.append(x['id'])
                for v in x.values(): walk(v)
            elif isinstance(x, list):
                for v in x: walk(v)
        walk(c)

ops = []
api_ids = []
for res in udml.get('apis',{}).get('rest',{}).get('resources',[]):
    for op in res.get('operations',[]):
        ops.append(op)
        if op.get('id'): api_ids.append(op['id'])
for svc in udml.get('apis',{}).get('soap',{}).get('services',[]):
    for op in svc.get('operations',[]):
        if op.get('id'): api_ids.append(op['id'])

# Uniqueness
for name, ids in [('rule_ids', rule_ids), ('screen_ids', screen_ids), ('component_ids', component_ids), ('api_ids', api_ids)]:
    dupes = [k for k,v in Counter(ids).items() if v>1]
    add(f'unique_{name}', len(dupes)==0, {'count': len(ids), 'duplicates': dupes})

# Rule reference checks
rule_id_set = set(rule_ids)
api_id_set = set(api_ids)
missing_rule_refs = []
missing_api_refs = []

# entity rule refs
for ename, ent in udml.get('entities',{}).items():
    for rid in ent.get('rules',[]):
        if rid not in rule_id_set: missing_rule_refs.append({'entity':ename,'rule':rid})

# screen action api refs
def walk_actions(x, screen_id):
    if isinstance(x, dict):
        if 'api' in x and isinstance(x['api'], str) and x['api'].startswith('API-'):
            if x['api'] not in api_id_set:
                missing_api_refs.append({'screen':screen_id,'api':x['api'],'context':x.get('id')})
        if 'apis' in x and isinstance(x['apis'], list):
            for aid in x['apis']:
                if isinstance(aid,str) and aid.startswith('API-') and aid not in api_id_set:
                    missing_api_refs.append({'screen':screen_id,'api':aid,'context':x.get('id')})
        for v in x.values(): walk_actions(v, screen_id)
    elif isinstance(x, list):
        for v in x: walk_actions(v, screen_id)

for s in screens:
    walk_actions(s, s.get('id'))

add('entity_rule_refs_resolve', len(missing_rule_refs)==0, {'missing': missing_rule_refs})
add('screen_action_api_refs_resolve', len(missing_api_refs)==0, {'missing': missing_api_refs})

# Basic state machine checks
sm_issues=[]
for sm in udml.get('uml',{}).get('state_machines',[]):
    states=set(sm.get('states',[]))
    for tr in sm.get('transitions',[]):
        if tr.get('from') not in states:
            sm_issues.append({'state_machine':sm.get('id'),'bad_from':tr.get('from')})
        if tr.get('to') not in states:
            sm_issues.append({'state_machine':sm.get('id'),'bad_to':tr.get('to')})
add('state_machine_transitions_valid', len(sm_issues)==0, {'issues': sm_issues, 'count': len(udml.get('uml',{}).get('state_machines',[]))})

# Event refs basic check
sub_ids = {s.get('id') for s in udml.get('subsystems',[])}
evt_issues=[]
for e in udml.get('events',[]):
    if e.get('producer') not in sub_ids:
        evt_issues.append({'event':e.get('id'),'missing_producer':e.get('producer')})
    for c in e.get('consumers',[]):
        if c not in sub_ids:
            evt_issues.append({'event':e.get('id'),'missing_consumer':c})
add('event_producer_consumer_refs_valid', len(evt_issues)==0, {'issues': evt_issues, 'count': len(udml.get('events',[]))})

# FE deterministic package parse check
v2_files = sorted((root/'v0.2-deterministic').rglob('*.yaml'))
v2_bad=[]
for f in v2_files:
    try:
        yaml.safe_load(f.read_text())
    except Exception as e:
        v2_bad.append({'file':str(f.relative_to(root)), 'error': str(e).splitlines()[-1]})
add('v2_deterministic_yaml_parse', len(v2_bad)==0, {'files': len(v2_files), 'bad': v2_bad})

# Metrics
report['metrics'] = {
    'entities': len(udml.get('entities',{})),
    'rules': len(rule_ids),
    'screens': len(screen_ids),
    'components_top_level': len(component_ids),
    'rest_operations': len(ops),
    'api_ids_total': len(api_ids),
    'state_machines': len(udml.get('uml',{}).get('state_machines',[])),
    'events': len(udml.get('events',[])),
    'subsystems': len(udml.get('subsystems',[])),
    'scenarios': len(udml.get('scenarios',[])),
}

# Simple formal overlap property sanity example (symbolic via cases)
# overlap(a,b) = a.start < b.end and b.start < a.end
from datetime import date
def overlap(a,b):
    return a[0] < b[1] and b[0] < a[1]
cases = [
    (('2026-06-10','2026-06-12'),('2026-06-11','2026-06-13'), True),
    (('2026-06-10','2026-06-12'),('2026-06-12','2026-06-14'), False), # checkout boundary
    (('2026-06-10','2026-06-12'),('2026-06-09','2026-06-10'), False),
]
case_results=[]
ok_cases=True
for a,b,expected in cases:
    A=(date.fromisoformat(a[0]), date.fromisoformat(a[1]))
    B=(date.fromisoformat(b[0]), date.fromisoformat(b[1]))
    got=overlap(A,B)
    case_results.append({'a':a,'b':b,'expected':expected,'got':got})
    if got!=expected: ok_cases=False
add('overlap_rule_sanity_cases', ok_cases, {'cases': case_results})

# Determinism checklist score for FE v2
fe_required = [
    'fe/screens','fe/state','fe/interactions','fe/view-models','fe/validation','fe/i18n','fe/complex-components'
]
present = {p: (root/'v0.2-deterministic'/p).exists() for p in fe_required}
score = sum(1 for v in present.values() if v)/len(fe_required)
report['metrics']['fe_determinism_artifact_coverage'] = score
add('fe_determinism_artifact_coverage', score==1.0, {'present': present, 'score': score})

out = root/'research/checks/math-check-report.json'
out.write_text(json.dumps(report, indent=2, ensure_ascii=False))
print(json.dumps({'ok': report['ok'], 'checks': len(report['checks']), 'issues': [c['name'] for c in report['checks'] if not c['ok']]}, indent=2))
