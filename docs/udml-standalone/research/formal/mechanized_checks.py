import yaml, json, hashlib, pathlib, datetime, subprocess, sys
from collections import Counter

ROOT = pathlib.Path('/home/leon/dev/leonbookinsKarpathos')
UDML_DIR = ROOT/'docs/udml-standalone'
UDML = UDML_DIR/'leonbookinsKarpathos.udml.yaml'
OUT = UDML_DIR/'research/formal/mechanized-check-report.json'

report = {
    'checked_at': datetime.datetime.now().isoformat(),
    'method': 'Executable mechanized checks (Python). No Coq/Isabelle/Lean/Z3 installed in environment.',
    'ok': True,
    'proof_obligations': [],
    'metrics': {},
}

def add(pid, name, ok, details):
    report['proof_obligations'].append({'id': pid, 'name': name, 'ok': bool(ok), 'details': details})
    if not ok:
        report['ok'] = False

# P01 parse
udml = yaml.safe_load(UDML.read_text())
add('P01','UDML YAML parses', True, {'file': str(UDML.relative_to(ROOT))})

rules = udml.get('rules', [])
rule_ids = [r.get('id') for r in rules]
screens = udml.get('ui',{}).get('screens', [])
screen_ids = [s.get('id') for s in screens]
api_ids = []
for res in udml.get('apis',{}).get('rest',{}).get('resources',[]):
    for op in res.get('operations',[]):
        if op.get('id'): api_ids.append(op['id'])
for svc in udml.get('apis',{}).get('soap',{}).get('services',[]):
    for op in svc.get('operations',[]):
        if op.get('id'): api_ids.append(op['id'])

# P02-P04 uniqueness
for pid,name,ids in [('P02','Rule IDs unique',rule_ids),('P03','Screen IDs unique',screen_ids),('P04','API IDs unique',api_ids)]:
    d=[k for k,v in Counter(ids).items() if v>1]
    add(pid,name,len(d)==0,{'count':len(ids),'duplicates':d})

# P05 entity rule refs resolve
rule_set=set(rule_ids)
missing=[]
for en,ent in udml.get('entities',{}).items():
    for rid in ent.get('rules',[]):
        if rid not in rule_set: missing.append({'entity':en,'rule':rid})
add('P05','Entity rule refs resolve', len(missing)==0, {'missing':missing})

# P06 API refs resolve in screens
api_set=set(api_ids)
missing_api=[]
def walk(x, sid):
    if isinstance(x,dict):
        for k,v in x.items():
            if k=='api' and isinstance(v,str) and v.startswith('API-') and v not in api_set:
                missing_api.append({'screen':sid,'api':v})
            elif k=='apis' and isinstance(v,list):
                for a in v:
                    if isinstance(a,str) and a.startswith('API-') and a not in api_set:
                        missing_api.append({'screen':sid,'api':a})
            else:
                walk(v,sid)
    elif isinstance(x,list):
        for i in x: walk(i,sid)
for s in screens: walk(s,s.get('id'))
add('P06','Screen action API refs resolve', len(missing_api)==0, {'missing':missing_api})

# P07 state machine transitions
sm_bad=[]
for sm in udml.get('uml',{}).get('state_machines',[]):
    states=set(sm.get('states',[]))
    for tr in sm.get('transitions',[]):
        if tr.get('from') not in states or tr.get('to') not in states:
            sm_bad.append({'sm':sm.get('id'),'transition':tr})
add('P07','State machine transitions valid', len(sm_bad)==0, {'issues':sm_bad})

# P08 events
sub=set([s.get('id') for s in udml.get('subsystems',[])])
evt_bad=[]
for e in udml.get('events',[]):
    if e.get('producer') not in sub: evt_bad.append({'event':e.get('id'),'producer':e.get('producer')})
    for c in e.get('consumers',[]): 
        if c not in sub: evt_bad.append({'event':e.get('id'),'consumer':c})
add('P08','Event producer/consumers resolve', len(evt_bad)==0, {'issues':evt_bad})

# P09 required rules
required={'RUL-BOOKING-003','RUL-BOOKING-004','RUL-ROOM-001','RUL-USER-001'}
missing_req=sorted(list(required-rule_set))
add('P09','Required safety rules present', len(missing_req)==0, {'required':sorted(list(required)),'missing':missing_req})

# P10 overlap predicate cases
from datetime import date
def overlap(a,b):
    return a[0] < b[1] and b[0] < a[1]
cases=[
    (('2026-06-10','2026-06-12'),('2026-06-11','2026-06-13'),True),
    (('2026-06-10','2026-06-12'),('2026-06-12','2026-06-14'),False),
    (('2026-06-10','2026-06-12'),('2026-06-09','2026-06-10'),False),
    (('2026-06-10','2026-06-12'),('2026-06-10','2026-06-12'),True),
]
res=[]
ok=True
for a,b,expected in cases:
    A=(date.fromisoformat(a[0]),date.fromisoformat(a[1]))
    B=(date.fromisoformat(b[0]),date.fromisoformat(b[1]))
    got=overlap(A,B)
    res.append({'a':a,'b':b,'expected':expected,'got':got})
    ok = ok and (got==expected)
add('P10','Overlap predicate boundary cases hold', ok, {'cases':res,'definition':'Overlap(a,b)=startA<endB and startB<endA (half-open [start,end))'})

# P11 balance formula cases
def calc(charge,received,commission,rate,nights):
    rental_tax=rate*nights
    balance=charge-(received+commission+rental_tax)
    return rental_tax,balance
formula_cases=[
    ({'charge':100,'received':20,'commission':10,'rate':2,'nights':3}, {'rentalTax':6,'balance':64}),
    ({'charge':0,'received':0,'commission':0,'rate':2.5,'nights':2}, {'rentalTax':5.0,'balance':-5.0}),
]
ok=True; out=[]
for inp,exp in formula_cases:
    rt,bal=calc(**inp)
    got={'rentalTax':rt,'balance':bal}
    out.append({'input':inp,'expected':exp,'got':got})
    ok = ok and (got==exp)
add('P11','Balance/tax formula cases hold', ok, {'cases':out,'formula':'balance=charge-(received+commission+rentalTaxPerNight*nights)'})

# P12 deterministic regeneration (hash compare)
# regenerate sim-01 and sim-02 outputs and compare hashes before/after
def hash_file(p): return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
targets=[
    (ROOT/'docs/udml-standalone/simulations/sim-01-openapi-rest/generate.py', ROOT/'docs/udml-standalone/simulations/sim-01-openapi-rest/openapi.generated.json'),
    (ROOT/'docs/udml-standalone/simulations/sim-02-sql-ddl/generate.py', ROOT/'docs/udml-standalone/simulations/sim-02-sql-ddl/schema.generated.sql'),
    (ROOT/'docs/udml-standalone/simulations/sim-03-jsonforms-ui/generate.py', ROOT/'docs/udml-standalone/simulations/sim-03-jsonforms-ui/booking.schema.json'),
]
hashes_before={str(outp):hash_file(outp) for _,outp in targets}
for gen,_ in targets:
    subprocess.check_call([sys.executable, str(gen)], cwd=str(gen.parent), stdout=subprocess.DEVNULL)
hashes_after={str(outp):hash_file(outp) for _,outp in targets}
same = hashes_before==hashes_after
add('P12','Regeneration deterministic (same bytes)', same, {'before':hashes_before,'after':hashes_after})

# P13 FE determinism artifacts present
required=[
 'docs/udml-standalone/v0.2-deterministic/fe/screens/bookings.screen.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/state/bookings.state.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/interactions/bookings.interactions.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/view-models/booking.vm.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/validation/booking.validation.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/routes.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/complex-components/timeline.contract.yaml',
 'docs/udml-standalone/v0.2-deterministic/fe/complex-components/crud-table.contract.yaml',
]
missing=[p for p in required if not (ROOT/p).exists()]
# parse present
parse_bad=[]
for p in required:
    fp=ROOT/p
    if fp.exists():
        try: yaml.safe_load(fp.read_text())
        except Exception as e: parse_bad.append({'file':p,'error':str(e).splitlines()[-1]})
add('P13','FE determinism artifacts present and parseable', len(missing)==0 and len(parse_bad)==0, {'missing':missing,'parse_bad':parse_bad,'required_count':len(required)})

report['metrics']={
    'rule_count':len(rule_ids),
    'api_count':len(api_ids),
    'screen_count':len(screen_ids),
    'entity_count':len(udml.get('entities',{})),
    'proof_obligations': len(report['proof_obligations']),
    'passed': sum(1 for p in report['proof_obligations'] if p['ok']),
    'failed': sum(1 for p in report['proof_obligations'] if not p['ok']),
}
OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False))
print(json.dumps({'ok':report['ok'],'passed':report['metrics']['passed'],'failed':report['metrics']['failed']}, indent=2))
if not report['ok']:
    sys.exit(1)
