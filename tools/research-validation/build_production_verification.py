"""Generate a reviewable authenticated verification page for every NEW admission.
No credentials are read here; the page uses only an existing signed-in session.
"""
import pathlib,json,hashlib,sys
from admission_checks import independent_module,oracle,semantic
W=pathlib.Path(__file__).resolve().parent;F=W.parents[1]/'Frontend/manual-replay'
if len(sys.argv)!=3:raise SystemExit('Pass committed backend research_core/manifest.json and review output HTML path')
admission=json.loads((W/'admission.json').read_text());manifest=json.loads(pathlib.Path(sys.argv[1]).read_text());fixtures=[]
for name,h in manifest['files'].items():assert hashlib.sha256((F/name).read_bytes()).hexdigest()==h,'Frontend/backend source mismatch'
for id,c in admission['strategyContracts'].items():
 if c.get('retainedPhase7Scope'):continue
 module=independent_module(W,c['oracleModule'])
 for case in json.loads((W/c['fixtures']).read_text()):
  if case['name']=='no-signal':continue
  r=oracle(module,case['request']);assert r['metrics']['closedEquity']==case['expectedEquity'];fixtures.append({**case,'reference':semantic(r,case['request']['config']['from'])})
assert fixtures,'No explicit new strategy admissions'
page=(W/'production-page.template.html').read_text().replace('__VALIDATION_FIXTURES__',json.dumps(fixtures,separators=(',',':')).replace('<','\\u003c')).replace('__CANONICAL_MANIFEST__',json.dumps(manifest,separators=(',',':')));pathlib.Path(sys.argv[2]).write_text(page);print('Generated reviewable per-strategy authenticated fixture page; no credentials or API calls')
