"""Mandatory reusable strategy admission. Every new registration needs own evidence."""
import pathlib,json,hashlib,subprocess,sys,copy
W=pathlib.Path(__file__).resolve().parent;F=W.parents[1]/'Frontend/manual-replay'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
NODE_CHECK="""let text='';process.stdin.on('data',b=>text+=b);process.stdin.on('end',()=>{const C=require(process.argv[1]),q=JSON.parse(text),full=C.runRequest(q),cuts=[...new Set([Math.max(1,Math.floor(q.candles.length/2)),q.candles.length-1,...full.signals.map(s=>s.signalIndex+1)])].filter(c=>c>0&&c<q.candles.length).sort((a,b)=>a-b);const prefixes=cuts.map(cut=>{const prefix=q.candles.slice(0,cut),mut=q.candles.map((x,i)=>i<cut?x:{...x,open:x.open*1.25,high:x.high*1.25,low:x.low*1.25,close:x.close*1.25});const state=rows=>{const r=C.createRunner({...q,candles:rows});for(const b of prefix)r.advance(b);return r.snapshot()};return{cut,prepared:state(q.candles),truncated:state(JSON.parse(JSON.stringify(prefix))),mutated:state(mut)}});const incremental=C.createRunner(q);for(const b of q.candles)incremental.advance(b);process.stdout.write(JSON.stringify({full,incremental:incremental.finish(),prefixes}))});"""

def validate_fixture_classes(id,contract,cases):
 supported={'MARKET_NEXT_OPEN','SINGLE_POSITION','FIXED_SL_TP','DECLARED_ROUND_TRIP_PRICE_COST','HORIZON_TIMEOUT','DECLARED_QUANTITY_STEP','DAILY_CLOSED_LOSS_GUARD'}
 features=contract.get('executionFeatures');assert isinstance(features,list)and features and set(features)<=supported,'Unsupported controlled execution features'
 if contract.get('retainedPhase7Scope'):
  assert id in {'V16.7','V16.9','V9','V7','V18'},'A new strategy cannot borrow retained Phase7 admission'
 else:assert {'profitable','losing','break-even','no-signal'}<=set(x['name']for x in cases),'New strategies need four explicit known-answer classes'

def check_known_answer(case,result):
 from admission_checks import compare
 anchors=case.get('knownAnswer');assert isinstance(anchors,dict),'Independent explicit known-answer ledger anchors required'
 counts={'signalCount':len(result['signals']),'tradeCount':len(result['trades'])}
 assert {'signalCount','tradeCount','metrics.closedEquity','metrics.markedEquity','metrics.closedDrawdown','metrics.markedDrawdown'}<=set(anchors),'Known-answer count/equity/drawdown anchors required'
 for i in range(len(result['signals'])):assert {f'signals.{i}.'+k for k in ['signalIndex','signalCandleTime','signalTime','availableAt','side']}<=set(anchors),'Independent signal timestamp anchors required'
 for i in range(len(result['trades'])):assert {f'trades.{i}.'+k for k in ['entryTime','exitTime','entry','stop','target','quantity','initialRiskCash','entryFee','exitFee','netPnl']}<=set(anchors),'Independent trade/risk/cost anchors required'
 for path,value in anchors.items():
  actual=counts[path]if path in counts else result
  if path not in counts:
   for key in path.split('.'):actual=actual[int(key)]if isinstance(actual,list)else actual[key]
  compare(actual,value,'.'+path)
 if case['name']!='no-signal':assert any(t.get('exitPrice')is not None and t.get('netPnl')is not None for t in result['trades']),'Outcome controls need an observed closed trade'

def main():
 c=json.loads((W/'admission.json').read_text());node=sys.argv[1]if len(sys.argv)>1 else'node'
 for rel,h in c['boundFiles'].items():
  if sha(W/rel)!=h:raise ValueError('VALIDATION_EVIDENCE_STALE:'+rel)
 needed=['writtenRules','independentSignalOracle','profitableLosingBreakeven','causalityFutureMutation','multiTimeframe','individualLedgerComparison','executionCostAssumptions','historicalDependencyExposure','realBrowserWorkerReplayRestore','authenticatedBackend']
 if c['requirements']!=needed:raise ValueError('Validation requirements changed')
 registered=json.loads(subprocess.check_output([node,'-e','console.log(JSON.stringify(Object.keys(require(process.argv[1]).contracts)))',str(F/'research-eligibility.js')],text=True))
 contracts=c['strategyContracts'];assert set(registered)==set(contracts)==set(c['admittedFixedProfiles']),'Every controlled profile requires an explicit admission contract'
 sys.path.insert(0,str(W));from admission_checks import independent_module,oracle,semantic,compare
 results=[];retained={'V16.7','V16.9','V9','V7','V18'}
 for id,contract in contracts.items():
  module=independent_module(W,contract['oracleModule']);fixture=pathlib.Path(contract['fixtures']);assert not fixture.is_absolute()and '..'not in fixture.parts;assert fixture.as_posix()in c['boundFiles'];assert contract['oracleModule']+'.py'in c['boundFiles'];assert contract['writtenRules']in c['boundFiles'];cases=json.loads((W/fixture).read_text());assert cases
  validate_fixture_classes(id,contract,cases)
  rules=pathlib.Path(contract['writtenRules']);assert not rules.is_absolute()and '..'not in rules.parts and rules.suffix in ['.txt','.md']and len((W/rules).read_text().split())>=30,'Written deterministic rules required'
  for case in cases:
   q=case['request'];assert q['strategyId']==id and q['symbol']==contract['symbol'];assert all(k in q['config']for k in ['from','to','initialBalance','riskFraction','cost','configuration']),'Explicit execution and cost assumptions required'
   expected=oracle(module,q)
   assert all(s.get('entryType','MARKET')=='MARKET'and not any(k in s for k in ['partialExits','management','trailingStop','breakEven','scaleIn'])for s in expected['signals']),'Unsupported signal execution feature'
   if not contract.get('retainedPhase7Scope'):
    assert expected['metrics']['closedEquity']==case['expectedEquity'],case['name'];delta=case['expectedEquity']-q['config']['initialBalance'];assert case['name']=='profitable'and delta>0 or case['name']=='losing'and delta<0 or case['name']in ['break-even','no-signal']and delta==0
    assert bool(expected['signals'])==(case['name']!='no-signal');check_known_answer(case,expected)
   raw=subprocess.check_output([node,'-e',NODE_CHECK,str(F/'research-controlled.js')],input=json.dumps(q),text=True);actual=json.loads(raw);
   if not contract.get('retainedPhase7Scope'):assert actual['full']['eligibility']['inputStatus']=='ELIGIBLE_DECLARED_INPUTS','New strategy controls must use eligible declared inputs'
   compare(semantic(actual['full'],q['config']['from']),semantic(expected,q['config']['from']));compare(actual['full'],actual['incremental'])
   for state in actual['prefixes']:
    compare(state['prepared'],state['truncated']);compare(state['prepared'],state['mutated']);prefix=q['candles'][:state['cut']];ref=oracle(module,q,prefix);truncated=oracle(module,{**q,'candles':prefix},prefix);mut=copy.deepcopy(q)
    for row in mut['candles'][len(prefix):]:
     for key in ['open','high','low','close']:row[key]*=1.25
    changed=oracle(module,mut,prefix);compare(semantic(ref,q['config']['from']),semantic(truncated,q['config']['from']));compare(semantic(ref,q['config']['from']),semantic(changed,q['config']['from']));compare(semantic(state['prepared'],q['config']['from']),semantic(ref,q['config']['from']))
   results.append({'strategyId':id,'case':case['name'],'pass':True,'causalAndReplayCuts':len(actual['prefixes'])})
 subprocess.run([node,'--test',str(F/'research-integration.test.cjs'),str(F/'research-replay.test.cjs')],check=True)
 print(json.dumps({'status':'PASS_SCOPED_EXPLICIT_ADMISSIONS','newStrategyAutoAdmission':False,'perStrategyCases':results,'historicalCertification':'WITHHELD','liveExecution':'NOT_GRANTED'}))
if __name__=='__main__':main()
