'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, 'manual-replay-indicator.js'), 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const create = context.window.NathauxReplayIndicator.create;

const bullishSetup = [
  { time: 1, open: 10, high: 11, low: 9, close: 10 },
  { time: 2, open: 10, high: 10.5, low: 8, close: 9 },
  { time: 3, open: 8, high: 9, low: 5, close: 7 },
  { time: 4, open: 8, high: 9.5, low: 8, close: 9 },
  { time: 5, open: 9, high: 10, low: 9, close: 9.5 },
  { time: 6, open: 6, high: 7, low: 4, close: 6.5 },
  { time: 7, open: 7, high: 8, low: 6, close: 7.5 },
  { time: 8, open: 10, high: 10.5, low: 9, close: 9.2 },
  { time: 9, open: 9, high: 11, low: 8.9, close: 10.6 },
];

test('no signal is produced before the engulfing confirmation candle is revealed', () => {
  const engine = create();
  const beforeConfirmation = engine.sync(bullishSetup.slice(0, 8));
  assert.equal(beforeConfirmation.stats.signals, 0);
  assert.equal(beforeConfirmation.lastSignal, null);
  const afterConfirmation = engine.sync(bullishSetup);
  assert.equal(afterConfirmation.stats.signals, 1);
  assert.equal(afterConfirmation.lastSignal.side, 'BUY');
  assert.equal(afterConfirmation.lastSignal.entry, 10.6);
  assert.equal(afterConfirmation.lastSignal.sl, 4);
  assert.ok(afterConfirmation.fvg);
});

test('2R target is the default and active trade exposes entry, stop and target', () => {
  const snapshot = create().sync(bullishSetup);
  assert.equal(snapshot.activeTrade.rr, 2);
  assert.equal(snapshot.activeTrade.entry, 10.6);
  assert.equal(snapshot.activeTrade.sl, 4);
  assert.ok(Math.abs(snapshot.activeTrade.tp - 23.8) < 1e-9);
  assert.equal(snapshot.stats.winRate, null);
});

test('pre-replay context builds swing structure without creating replay signals', () => {
  const snapshot = create().sync(bullishSetup, { signalStartIndex: 8 });
  assert.equal(snapshot.stats.signals, 0);
  assert.equal(snapshot.lastSignal, null);
});

test('indicator resets and recomputes when replay moves backward', () => {
  const engine = create();
  assert.equal(engine.sync(bullishSetup).stats.signals, 1);
  const rewound = engine.sync(bullishSetup.slice(0, 5));
  assert.equal(rewound.processedCandles, 5);
  assert.equal(rewound.stats.signals, 0);
  assert.equal(rewound.activeTrade, null);
});

test('indicator source has no network or wall-clock dependency', () => {
  assert.doesNotMatch(source, /fetch\s*\(|WebSocket|Date\.now\s*\(/);
  assert.match(source, /sync\(rawCandles,/);
});

test('FVG rectangles appear only on confirmation and stop at full fill; rewind removes future zones', () => {
  const engine = create();
  assert.equal(engine.sync(bullishSetup.slice(0,7)).zones.length,0);
  const zone = engine.sync(bullishSetup.slice(0,8)).zones[0];
  assert.equal(zone.startIndex,5);
  assert.equal(zone.confirmedIndex,7);
  assert.equal(zone.endIndex,null);
  const filled = engine.sync([...bullishSetup,{time:10,open:9,high:10,low:6,close:8}]);
  assert.equal(filled.zones[0].endIndex,9);
  assert.equal(engine.sync(bullishSetup.slice(0,7)).zones.length,0);
});

test('batch backtest and incremental replay have identical trade ledgers',()=>{
 const bars=[...bullishSetup,{time:10,open:11,high:25,low:8,close:24}];
 const batch=create().sync(bars);const replay=create();let last;
 for(let i=1;i<=bars.length;i++)last=replay.sync(bars.slice(0,i));
 assert.equal(JSON.stringify(batch.trades),JSON.stringify(last.trades));
 assert.equal(JSON.stringify(batch.stats),JSON.stringify(last.stats));
 assert.equal(batch.trades.length,1);assert.equal(batch.trades[0].result,'WIN');
});

test('optional filters disabled preserve V1 and minimum gap rejects small setup',()=>{const baseline=create().sync(bullishSetup);const off=create({structure:false,major:false,minGap:0,retest:false,session:false}).sync(bullishSetup);assert.equal(JSON.stringify(baseline),JSON.stringify(off));assert.equal(create({minGap:100}).sync(bullishSetup).stats.signals,0);assert.equal(create({structure:true}).sync(bullishSetup).stats.signals,0);assert.equal(create({major:true}).sync(bullishSetup).stats.signals,0);});
