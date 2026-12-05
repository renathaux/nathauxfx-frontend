"""Independent rule-contract evaluators for five frozen existing profiles.

Uses only Python primitives and this reference package. This is not a strategy
optimizer and does not read canonical outputs. Arbitrary run-local IDs differ;
comparison matches strategy/time/side/occurrence, never a replacement strategy.
"""
from .execution import utc_ms,STEP
from .aggregation import aggregate
EXPECTED={'V16.7':{'profile':'ORIGINAL_FIRST_MARKET'},'V16.9':{'profile':'ORIGINAL_FIRST_MARKET'},'V9':{'event':'both','confirmation':'engulfing','minRR':1.5},'V7':{'engine':'range','side':'both','rr':1.5,'minSL':5,'maxCost':.1,'bias':False},'V18':{'bufferPips':7}}

def v9_decision(f,b,cfg,cost,unit,index):
 if not f:return None
 at=utc_ms(b['timestamp'])+STEP;hour=at%86400000//3600000
 if not 7<=hour<21 or not(f['engulf']if cfg['confirmation']=='engulfing'else f['br'])or cfg['event']!='both'and cfg['event']!=f['type']:return None
 risk=f['side']*(b['close']-f['sl'])
 if risk<max(5*unit,5*cost)or risk>4*f['atr']:return None
 candidates=[x for x in f['targets']if cfg['minRR']*risk<=f['side']*(x-b['close'])<=4*risk]
 if not candidates:return None
 return {'side':f['side'],'stop':f['sl'],'target':candidates[0],'referencePrice':b['close'],'entryType':'MARKET','horizonBars':120}

class Base:
 def __init__(self,id,cfg,rows,context):
  self.id=id;self.cfg=cfg;self.context=context;self.unit=.1 if context['symbol']=='XAUUSD'else .0001;self.cost=context['cost'];self.rows=rows;self.a=[{'t':utc_ms(b['timestamp']),'i':i,'o':b['open'],'h':b['high'],'l':b['low'],'c':b['close']}for i,b in enumerate(rows)];self.i=-1;self.serial=0;self.signals=[]
 def step(self,raw):
  self.i+=1;b=self.a[self.i]
  if utc_ms(raw['timestamp'])!=b['t']:raise ValueError('Signal stream/input disagreement')
  return b,self.a[self.i-1]if self.i else None
 def intent(self,b,fields):
  self.serial+=1;s={'id':f'{self.id}:ref:{self.serial}','strategyId':self.id,'signalIndex':self.i,'signalCandleTime':b['t'],'signalTime':b['t']+STEP,'availableAt':b['t']+STEP,**fields};self.signals.append(s);return[s]
 def verified_gap(self,previous,next_):return all(any(x.get('evidence')and x['from']<=t and t+STEP<=x['to']for x in self.context.get('verifiedClosures',[]))for t in range(previous+STEP,next_,STEP))

class RangeSweep(Base):
 def __init__(self,*args):
  super().__init__(*args);self.minutes=5 if self.id=='V16.7'else 60;self.parents=aggregate(self.rows,self.minutes);self.parent_cursor=0;self.pivots=[];self.range=None;self.pending=None;self.range_serial=0
 def on_close(self,raw,view):
  b,p=self.step(raw);i=self.i;at=b['t']+STEP
  if p and b['t']-p['t']!=STEP:
   self.pending=None
   if b['t']-p['t']>72*3600000:self.range=None;self.pivots=[]
  while self.parent_cursor<len(self.parents)and self.parents[self.parent_cursor]['sourceIndex']<=i:
   k=self.parent_cursor;q=self.parents[k];self.parent_cursor+=1
   if self.range and(q['close']>self.range['hi']or q['close']<self.range['lo']):
    self.range=None;self.pending=None
    if self.id=='V16.9':self.pivots=[]
   if k<4:continue
   ns=self.parents[k-4:k+1];v=ns[2]
   if ns[-1]['availableAt']-ns[0]['availableAt']!=4*self.minutes*60000:continue
   for side,name in[(1,'high'),(-1,'low')]:
    price=v[name]
    if all(j==2 or side*(price-z[name])>0 for j,z in enumerate(ns)):
     if self.pivots and self.pivots[-1]['side']==side:
      if side*(price-self.pivots[-1]['price'])>0:self.pivots.pop()
      else:continue
     self.pivots.append({'side':side,'price':price,'k':k-2})
   self.pivots=[z for z in self.pivots if k-z['k']<=96]
   if self.range or len(self.pivots)<2:continue
   h=[z for z in self.pivots[-2:]if z['side']==1];l=[z for z in self.pivots[-2:]if z['side']==-1]
   if len(h)!=1 or len(l)!=1:continue
   hi=h[0]['price'];lo=l[0]['price'];recent=self.parents[max(0,k-19):k+1];avg=sum(z['high']-z['low']for z in recent)/len(recent)
   if hi-lo<3*avg or not lo<q['close']<hi:continue
   self.range_serial+=1;self.range={'hi':hi,'lo':lo,'avg':avg,'id':self.range_serial,'known':i}
  if not self.range or i<=self.range['known']or not p or b['t']-p['t']!=STEP:return[]
  r=self.range;hi,lo,avg=r['hi'],r['lo'],r['avg'];width=hi-lo
  if self.pending and(i-self.pending['i']>6 or self.pending['id']!=r['id']):self.pending=None
  if b['l']<lo and lo<b['c']<hi:self.pending={'side':1,'ext':b['l'],'i':i,'id':r['id']}
  elif b['h']>hi and lo<b['c']<hi:self.pending={'side':-1,'ext':b['h'],'i':i,'id':r['id']}
  if not self.pending:return[]
  side=self.pending['side'];self.pending['ext']=min(self.pending['ext'],b['l'])if side==1 else max(self.pending['ext'],b['h'])
  if not lo<b['c']<hi:self.pending=None;return[]
  if side*(b['c']-b['o'])<=0:return[]
  entry=b['c'];stop=self.pending['ext']-side*.1*avg;target=hi if side==1 else lo;distance=side*(entry-stop);self.pending=None
  if not self.context['from']<=at<self.context['to']or distance<max(3*self.unit,3*self.cost)or side*(target-entry)<2*self.cost or side*(entry-(lo if side==1 else hi))>.35*width:return[]
  return self.intent(b,{'side':side,'stop':stop,'target':target,'referencePrice':entry,'entryType':'MARKET'})

class FixedRangeControl(Base):
 def __init__(self,*args):super().__init__(*args);self.segment=0;self.atr=0;self.features=[]
 def on_close(self,raw,view):
  b,p=self.step(raw);i=self.i
  if p and b['t']-p['t']!=STEP and not self.verified_gap(p['t'],b['t']):self.segment=i;self.atr=0
  tr=max(b['h']-b['l'],abs(b['h']-p['c']),abs(b['l']-p['c']))if p and i>self.segment else b['h']-b['l'];self.atr=tr if i==self.segment else self.atr+(tr-self.atr)/14;self.features.append(self.atr if i>=self.segment+50 else None)
  at=b['t']+STEP;hour=at%86400000//3600000
  if view.get('position')or view.get('pending')or view.get('halted')or b['t']<self.context['from']or at>=self.context['to']or i<self.segment+100 or not 7<=hour<21 or self.atr<=0 or not p:return[]
  prior=self.features[i-50];n=24 if prior and self.atr/prior>1.25 else 48;hist=self.a[i-n:i-1];hi=max(x['h']for x in hist);lo=min(x['l']for x in hist);width=hi-lo;side=0
  if 3*self.atr<=width<=12*self.atr and lo<=b['c']<=hi:
   if b['c']>p['h']and b['c']>b['o']and min(b['l'],p['l'])<=lo+.25*width:side=1
   elif b['c']<p['l']and b['c']<b['o']and max(b['h'],p['h'])>=hi-.25*width:side=-1
  if not side:return[]
  stop=min(b['l'],p['l'])-.15*self.atr if side==1 else max(b['h'],p['h'])+.15*self.atr;distance=abs(b['c']-stop);target=b['c']+side*1.5*distance
  if distance<max(5*self.unit,self.cost/.1)or distance>6*self.atr or(side==1 and target>hi)or(side==-1 and target<lo):return[]
  return self.intent(b,{'side':side,'stop':stop,'rr':1.5,'entryType':'MARKET','referencePrice':b['c']})

class NControl(Base):
 def __init__(self,*args):super().__init__(*args);self.piv=[];self.used=set();self.mode='Trend';self.failed=None;self.range=None;self.seen_exit=None
 def on_close(self,raw,view):
  b,p=self.step(raw);i=self.i;at=b['t']+STEP;buffer=.0007;closed=view.get('lastTrade')
  if closed and closed['id']!=self.seen_exit:
   self.seen_exit=closed['id'];stopped=closed['reason']in['STOP','OPENING_STOP','AMBIGUOUS_STOP_FIRST'];targeted=closed['reason']in['TARGET','OPENING_TARGET']
   if targeted and closed.get('mode')=='Reversal':self.failed=None;self.mode='Trend'
   if stopped and closed.get('mode')!='Range':
    if self.failed and self.failed['side']!=closed['side']and b['t']-self.failed['t']<=86400000:self.range={'hi':max(self.failed['hi'],closed['hi']),'lo':min(self.failed['lo'],closed['lo']),'known':b['t'],'locked':False};self.mode='Range pending'
    else:self.failed={'side':closed['side'],'t':b['t'],'hi':closed['hi'],'lo':closed['lo']};self.mode='Reversal'
  if p and b['t']-p['t']!=STEP and not self.verified_gap(p['t'],b['t']):self.piv=[];self.used.clear();self.failed=None;self.range=None;self.mode='Trend'
  if i>=4 and b['t']-self.a[i-4]['t']==4*STEP:
   ns=self.a[i-4:i+1];v=ns[2];found=[]
   for side,name in[(1,'h'),(-1,'l')]:
    if all(j==2 or side*(v[name]-x[name])>0 for j,x in enumerate(ns)):found.append({'side':side,'price':v[name],'i':i-2})
   if len(found)==1:
    z=found[0]
    if self.piv and self.piv[-1]['side']==z['side']:
     if z['side']*(z['price']-self.piv[-1]['price'])>0:self.piv[-1]=z
    else:self.piv.append(z)
    self.piv=self.piv[-12:]
  if b['t']<self.context['from']or at>=self.context['to']or view.get('halted'):return[]
  r=self.range
  if r and self.mode=='Range pending':
   if at-r['known']>86400000:self.range=None;self.failed=None;self.mode='Trend'
   elif b['t']>r['known']and r['lo']<b['c']<r['hi']and r['hi']-r['lo']>=.0014:r['locked']=True;r['known']=at;self.mode='Range'
  r=self.range
  if r and r['locked']and(b['c']>r['hi']+buffer or b['c']<r['lo']-buffer):self.range=None;self.failed=None;self.mode='Trend'
  if view.get('position')or view.get('pending')or view.get('entryHalted')or not p or b['t']-p['t']!=STEP:return[]
  side=0;stop=target=hi=lo=None;r=self.range
  if self.mode=='Range'and r and at>r['known']:
   hi,lo=r['hi'],r['lo'];width=hi-lo
   if b['l']<=lo+.1*width and lo<b['c']<lo+.25*width and b['c']>b['o']:side=1;stop=lo-buffer;target=hi
   elif b['h']>=hi-.1*width and hi-.25*width<b['c']<hi and b['c']<b['o']:side=-1;stop=hi+buffer;target=lo
  elif self.mode!='Range pending'and len(self.piv)>=3:
   a,c,e=self.piv[-3:]
   if a['side']==e['side']and c['side']==-a['side']:
    s=-a['side'];key=(e['i'],s)
    if key not in self.used and s*(e['price']-a['price'])>0 and s*(b['c']-c['price'])>0 and s*(p['c']-c['price'])<=0:
     self.used.add(key)
     if self.mode!='Reversal'or self.failed and s==-self.failed['side']:side=s;stop=e['price']-s*buffer;target=b['c']+s*2*s*(b['c']-stop);hi=max(a['price'],c['price'],e['price'],b['h']);lo=min(a['price'],c['price'],e['price'],b['l'])
  if side and side*(b['c']-stop)>0 and side*(target-b['c'])>self.cost:return self.intent(b,{'side':side,'stop':stop,**({'target':target}if self.mode=='Range'else{'rr':2}),'referencePrice':b['c'],'entryType':'MARKET','mode':self.mode,'hi':hi,'lo':lo})
  return[]

class TimeframeTape:
 def __init__(self,minutes,unit):self.minutes=minutes;self.duration=minutes*60000;self.unit=unit;self.bucket=None;self.history=[];self.hi=None;self.lo=None;self.event=None;self.setup=None;self.wicks=[]
 def push(self,b):
  opening=b['t']-b['t']%self.duration
  if not self.bucket or self.bucket['t']!=opening:self.bucket={'t':opening,'o':b['o'],'h':b['h'],'l':b['l'],'c':b['c'],'n':0,'valid':True}
  q=self.bucket
  if b['t']!=opening+q['n']*STEP:q['valid']=False
  q['n']+=1;q['h']=max(q['h'],b['h']);q['l']=min(q['l'],b['l']);q['c']=b['c']
  if not q['valid']or q['n']!=self.minutes/5:return
  at=opening+self.duration;previous=self.history[-1]if self.history else None;self.wicks=[w for w in self.wicks if at-w['time']<=72*self.duration and(q['h']<w['price']if w['side']==1 else q['l']>w['price'])];self.history.append(q.copy());self.history=self.history[-100:]
  if len(self.history)>=5:
   five=self.history[-5:];v=five[2]
   if all(j==2 or v['h']>x['h']for j,x in enumerate(five)):self.hi=v['h']
   if all(j==2 or v['l']<x['l']for j,x in enumerate(five)):self.lo=v['l']
  side=0;kind=''
  if self.hi is not None and q['h']>self.hi and q['c']<self.hi:side=-1;kind='sweep'
  elif self.lo is not None and q['l']<self.lo and q['c']>self.lo:side=1;kind='sweep'
  elif previous and self.hi is not None and q['c']>self.hi and previous['c']<=self.hi:side=1;kind='break'
  elif previous and self.lo is not None and q['c']<self.lo and previous['c']>=self.lo:side=-1;kind='break'
  if side:self.event={'side':side,'type':kind,'time':at}
  if self.minutes==15 and previous:
   up=q['c']>q['o']and q['l']<=previous['l']and q['c']>previous['l'];down=q['c']<q['o']and q['h']>=previous['h']and q['c']<previous['h']
   if up or down:self.setup={'side':1 if up else-1,'time':at}
  for side in[1,-1]:
   price=q['h']if side==1 else q['l'];body=max(q['o'],q['c'])if side==1 else min(q['o'],q['c'])
   if abs(price-body)>=self.unit:self.wicks.append({'side':side,'price':price,'time':at})

class MultiFrame(Base):
 def __init__(self,*args):super().__init__(*args);self.tapes=[TimeframeTape(m,self.unit)for m in[5,15,60]];self.atr=0
 def on_close(self,raw,view):
  b,p=self.step(raw);previous=p or b;tr=max(b['h']-b['l'],abs(b['h']-previous['c']),abs(b['l']-previous['c']));self.atr=tr if self.i==0 else self.atr+(tr-self.atr)/14
  for tape in self.tapes:tape.push(b)
  m5,m15,h1=self.tapes;at=b['t']+STEP;event=h1.event;side=event['side']if event else 0;setup=m15.setup;valid=side and at-event['time']<=10*3600000 and setup and setup['side']==side and setup['time']>=event['time']and at-setup['time']<=3600000;swing=m5.lo if side==1 else m5.hi
  if not valid or swing is None or not self.context['from']<=at<self.context['to']:return[]
  engulf=b['c']>b['o']and previous['c']<previous['o']and b['o']<=previous['c']and b['c']>=previous['o']if side==1 else b['c']<b['o']and previous['c']>previous['o']and b['o']>=previous['c']and b['c']<=previous['o'];br=b['c']>b['o']and b['c']>previous['h']if side==1 else b['c']<b['o']and b['c']<previous['l'];targets=sorted([w['price']for tape in[m15,h1]for w in tape.wicks if w['side']==side and w['time']<at and side*(w['price']-b['c'])>0],reverse=side==-1);f={'side':side,'sl':swing-side*.15*self.atr,'atr':self.atr,'engulf':engulf,'br':br,'targets':targets,'type':event['type']};intent=v9_decision(f,raw,self.cfg,self.cost,self.unit,self.i)
  return self.intent(b,intent)if intent else[]

def create_model(profile,configuration,rows,context):
 if profile not in EXPECTED or configuration!=EXPECTED[profile]:raise ValueError('Independent oracle unavailable for this exact original profile/configuration')
 if profile=='V18'and context['symbol']!='EURUSD':raise ValueError('Original V18 is EURUSD only')
 cls=RangeSweep if profile in['V16.7','V16.9']else MultiFrame if profile=='V9'else FixedRangeControl if profile=='V7'else NControl
 return cls(profile,configuration,rows,context)
