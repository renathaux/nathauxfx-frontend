"""Final controlled admission requires actual signed-in production receipts per new strategy."""
import pathlib,json,hashlib,sys,subprocess
from admission_checks import independent_module,oracle,semantic,compare
W=pathlib.Path(__file__).resolve().parent;F=W.parents[1]/'Frontend/manual-replay'
def verify(receipt,node='node'):
 local=subprocess.run([sys.executable,str(W/'gate.py'),node],check=True,capture_output=True,text=True);local_proof=json.loads(local.stdout.splitlines()[-1]);assert local_proof['status']=='PASS_SCOPED_EXPLICIT_ADMISSIONS'
 admission=json.loads((W/'admission.json').read_text());assert receipt['status']=='PASS'and receipt['operatingModeSafe'];required=[];health=receipt['health'];assert health['operating_mode']=='research-only'and health['trading_recovery_started']is False and health['order_execution_available']is False and health['persisted_trading_preferences_restored']is False
 for id,c in admission['strategyContracts'].items():
  if c.get('retainedPhase7Scope'):continue
  module=independent_module(W,c['oracleModule'])
  for case in json.loads((W/c['fixtures']).read_text()):
   if case['name']=='no-signal':continue # negative control is mandatory in local/real-browser admission
   proof=next((p for p in receipt['checks']if p['name']==case['name']and p.get('data',{}).get('result',{}).get('strategyId')==id),None);assert proof is not None,'Authenticated receipt required for '+id+':'+case['name'];assert proof['httpStatus']==200 and all(proof[k]for k in ['pass','sourceHashesMatch','independentSignalAndLedgerMatch','resultHashMatches','actualBrowserWorkerParity']);data=proof['data'];expected=oracle(module,case['request']);compare(semantic(data['result'],case['request']['config']['from']),semantic(expected,case['request']['config']['from']));compare(semantic(proof['browser'],case['request']['config']['from']),semantic(expected,case['request']['config']['from']))
   required_files={'research-execution.js','research-rational.js','research-strategies.js','historical-integrity.js','manual-replay-indicator.js','integrity-backtest.js','research-controlled.js','research-eligibility.js'};assert required_files<=set(data['runner']['sourceHashes']);assert data['runner']['sourceHashes']==receipt['expected']['files']and data['runner']['sourceCommit']==receipt['expected']['sourceCommit']
   for name,h in data['runner']['sourceHashes'].items():assert hashlib.sha256((F/name).read_bytes()).hexdigest()==h and receipt['frontendHashes'][name]==h,'Receipt source drift: '+name
   raw=subprocess.check_output([node,'-e',"let s='';process.stdin.on('data',b=>s+=b);process.stdin.on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(s))))"],input=json.dumps(data['result']),text=True)
   assert hashlib.sha256(raw.encode()).hexdigest()==data['runner']['resultSha256'];required.append({'strategyId':id,'case':case['name'],'pass':True})
 return{'status':'PASS_CONTROLLED_EXPLICIT_ADMISSIONS','productionCases':required,'localIndependentGateRevalidated':True,'newStrategyAutoAdmission':False,'historicalPerformanceCertification':'WITHHELD','liveExecutionCertification':'NOT_GRANTED'}
if __name__=='__main__':
 if len(sys.argv)<2:raise SystemExit('Actual signed-in production verification JSON path required; missing receipt never grants admission')
 print(json.dumps(verify(json.loads(pathlib.Path(sys.argv[1]).read_text()),sys.argv[2]if len(sys.argv)>2 else'node')))
