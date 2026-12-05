"""Neutral comparisons only. No strategy, fill, risk or accounting formulas."""
import ast,pathlib,json,math,collections,importlib
from reference.execution import replay,utc_ms,STEP

def independent_module(directory,name):
 if not name.isidentifier():raise ValueError('Independent oracle must be a local named module')
 path=directory/(name+'.py')
 if not path.is_file():raise ValueError('Independent oracle source required')
 tree=ast.parse(path.read_text());allowed={'reference','decimal','datetime','math','re','copy','collections','statistics','fractions'}
 for node in ast.walk(tree):
  if isinstance(node,(ast.Import,ast.ImportFrom)):
   imports=[a.name for a in node.names]if isinstance(node,ast.Import)else[node.module or'']
   if any(x.split('.')[0]not in allowed for x in imports):raise ValueError('Oracle dependency not independent: '+str(imports))
  if isinstance(node,ast.Name)and node.id in {'open','eval','exec','compile','__import__'}:raise ValueError('Oracle may not access code, files or external sources')
 return importlib.import_module(name)

def oracle(module,request,observed=None):
 model=module.prepare(request);c={**request['config']};c.pop('configuration',None);c.pop('signalStartIndex',None)
 if request['strategyId']=='V18':c['maxDailyLossFraction']=.02
 if observed is not None:c['terminalPolicy']='MARK_OPEN'
 r=replay({'candles':request['candles']if observed is None else observed,**c},model.on_close);r['signals']=model.signals;return r

def semantic(r,from_):
 ids={};counts=collections.Counter()
 for s in r['signals']:
  k=(s['strategyId'],s['availableAt'],s['side']);n=counts[k];counts[k]+=1;ids[s['id']]='|'.join(map(str,(*k,n)))
 strip={'engineRevision','dependencyStatus','dependencyReasons','dependencyPolicy','observedThrough'}
 def row(x):return{k:ids.get(v,v)if k=='id'else v for k,v in x.items()if k not in strip}
 metrics=r.get('diagnosticMetrics',r['metrics']);out={'signals':[row(x)for x in r['signals']],'trades':[row(x)for x in r['trades']],'rejected':[row(x)for x in r['rejected']],'events':[row(x)for x in r['events']if x['time']>=from_],'equity':[x for x in r['equity']if x['time']>=from_],'metrics':{k:metrics[k]for k in ['closedEquity','markedEquity','knownPrefixCash','netProfit','closedDrawdown','closedDrawdownPct','markedDrawdown','markedDrawdownPct']},'certified':r['certified'],'halted':r['halted'],'entryHalted':r['entryHalted'],'position':row(r['position'])if r.get('position')else None,'pending':row(r['pending'])if r.get('pending')else None};return out

def compare(a,b,path=''):
 if isinstance(a,bool)or isinstance(b,bool):assert a is b,path
 elif isinstance(a,(int,float))and isinstance(b,(int,float)):
  exact=any(k in path for k in ['time','Time','availableAt','signalIndex','barsHeld','side']);price=any(path.endswith('.'+k)for k in ['entry','exitPrice','stop','target','referencePrice','price','risk','stopDistance']);tol=0 if exact else 1e-9 if price else 1e-8+1e-10*max(abs(a),abs(b));assert math.isfinite(a)and math.isfinite(b)and abs(a-b)<=tol,(path,a,b,tol)
 elif isinstance(a,dict)and isinstance(b,dict):
  assert set(a)==set(b),(path,'schema')
  for k in a:compare(a[k],b[k],path+'.'+k)
 elif isinstance(a,list)and isinstance(b,list):
  assert len(a)==len(b),(path,'count')
  for i,(x,y)in enumerate(zip(a,b)):compare(x,y,path+str(i))
 else:assert a==b,(path,a,b)
