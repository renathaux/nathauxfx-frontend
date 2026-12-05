"""Mandatory CI admission check. New strategy bytes cannot inherit old evidence."""
import pathlib,json,hashlib,subprocess,sys
W=pathlib.Path(__file__).resolve().parent;F=W.parents[1]/'Frontend/manual-replay'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
 c=json.loads((W/'admission.json').read_text())
 for rel,h in c['boundFiles'].items():
  p=W/rel
  if sha(p)!=h:raise ValueError('VALIDATION_EVIDENCE_STALE:'+rel+'; independently validate and explicitly admit the new version')
 if c['requirements']!=['writtenRules','independentSignalOracle','profitableLosingBreakeven','causalityFutureMutation','multiTimeframe','individualLedgerComparison','executionCostAssumptions','historicalDependencyExposure','realBrowserWorkerReplayRestore','authenticatedBackend']:raise ValueError('Validation requirements changed')
 sys.path.insert(0,str(W));from reference_v1 import run
 for case in json.loads((W/'known-answers.json').read_text()):
  r=run(case['request']);assert len(r['signals'])==1 and r['metrics']['closedEquity']==case['expectedEquity'],case['name']
 node=sys.argv[1]if len(sys.argv)>1 else'node'
 subprocess.run([node,'--test',str(F/'research-integration.test.cjs')],check=True)
 print(json.dumps({'status':'PASS_SCOPED_EXISTING_ADMISSION','newStrategyAutoAdmission':False,'historicalCertification':'WITHHELD','liveExecution':'NOT_GRANTED'}))
if __name__=='__main__':main()
