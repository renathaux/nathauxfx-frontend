"""Independent default V1 signal oracle. Written rule contract, no JS imports.
Confirmed 2-left/2-right M5 pivots; sweep close back inside; subsequent three-bar
FVG; subsequent opposite-body engulf within4 bars; stop includes all setup lows;
next-open engine handles fills. No optional filters admitted by this oracle.
"""
import sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'phase7-certification'))
from reference.execution import replay,utc_ms,STEP
class Oracle:
 def __init__(self,config):self.config=config;self.bars=[];self.high=None;self.low=None;self.setup=None;self.signals=[];self.segment=0
 def on_close(self,row,view):
  i=len(self.bars);t=utc_ms(row['timestamp']);previous=self.bars[-1]if i else None
  if previous and t-utc_ms(previous['timestamp'])!=STEP:self.high=self.low=self.setup=None;self.segment=i
  self.bars.append(row);center=i-2
  if center>=self.segment+2:
   q=self.bars[center];neighbors=self.bars[center-2:center]+self.bars[center+1:center+3]
   if all(q['high']>x['high']for x in neighbors):self.high=(q['high'],center)
   if all(q['low']<x['low']for x in neighbors):self.low=(q['low'],center)
  if t+STEP<self.config['from']or t+STEP>=self.config['to']or view['halted']:return[]
  emitted=[];s=self.setup
  if s:
   s['extreme']=min(s['extreme'],row['low'])if s['side']==1 else max(s['extreme'],row['high'])
   if i-s['sweep']>4:self.setup=None
   elif s.get('gapIndex')is None and i>s['sweep']and i>=self.segment+2:
    older=self.bars[i-2]
    if row['low']>older['high']if s['side']==1 else row['high']<older['low']:
     s['gapIndex']=i;s['fvg']={'low':older['high'],'high':row['low']}if s['side']==1 else{'low':row['high'],'high':older['low']}
   elif s.get('gapIndex')is not None and i>s['gapIndex']and previous and i-s['gapIndex']<=4:
    if s['side']==1:confirm=previous['close']<previous['open']and row['close']>row['open']and row['open']<=previous['close']and row['close']>=previous['open']
    else:confirm=previous['close']>previous['open']and row['close']<row['open']and row['open']>=previous['close']and row['close']<=previous['open']
    if confirm:
     if abs(row['close']-s['extreme'])>0:
      emitted=[{'id':'V1:oracle:'+str(len(self.signals)+1),'strategyId':'V1','signalIndex':i,'signalCandleTime':t,'signalTime':t+STEP,'availableAt':t+STEP,'side':s['side'],'stop':s['extreme'],'rr':2,'entryType':'MARKET','referencePrice':row['close'],'sweepPrice':s['swept'],'fvg':s['fvg'],'structure':0}];self.signals.extend(emitted)
     self.setup=None
  if self.setup is None and not view.get('position')and not view.get('pending')and not emitted and previous:
   if self.low and i>self.low[1]and row['low']<self.low[0]<row['close']:self.setup={'side':1,'sweep':i,'swept':self.low[0],'extreme':row['low']}
   elif self.high and i>self.high[1]and row['high']>self.high[0]>row['close']:self.setup={'side':-1,'sweep':i,'swept':self.high[0],'extreme':row['high']}
  return emitted

def run(request):
 c={**request['config']};c.pop('configuration',None);c.pop('signalStartIndex',None);oracle=Oracle(c);result=replay({'candles':request['candles'],**c},oracle.on_close);result['signals']=oracle.signals;return result
