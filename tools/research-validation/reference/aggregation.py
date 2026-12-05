"""Timestamp-keyed independent closed-bucket and confirmed-pivot primitives."""
from .execution import utc_ms,STEP

def aggregate(rows,minutes,cutoff=float('inf')):
 if not isinstance(minutes,int)or minutes<5 or minutes%5:raise ValueError('Invalid timeframe')
 duration=minutes*60000;by={utc_ms(b['timestamp']):(i,b)for i,b in enumerate(rows)}
 if len(by)!=len(rows):raise ValueError('Duplicate input')
 result=[]
 for opening in sorted(set(t-t%duration for t in by)):
  if opening+duration>cutoff:continue
  keys=range(opening,opening+duration,STEP)
  if any(k not in by for k in keys):continue
  group=[by[k]for k in keys];bars=[b for i,b in group];result.append({'t':opening,'availableAt':opening+duration,'open':bars[0]['open'],'high':max(b['high']for b in bars),'low':min(b['low']for b in bars),'close':bars[-1]['close'],'sourceIndex':group[-1][0]})
 return result

def confirmed_pivots(rows,consecutive=True):
 pivots=[]
 for known in range(4,len(rows)):
  group=rows[known-4:known+1];center=group[2]
  if consecutive and utc_ms(group[-1]['timestamp'])-utc_ms(group[0]['timestamp'])!=4*STEP:continue
  for side,name in [(1,'high'),(-1,'low')]:
   if all(i==2 or side*(center[name]-b[name])>0 for i,b in enumerate(group)):pivots.append({'side':side,'price':center[name],'index':known-2,'knownIndex':known})
 return pivots
