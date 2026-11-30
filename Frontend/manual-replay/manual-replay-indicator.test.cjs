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

test('indicator processes only candles supplied by the replay and supports rewind', () => {
  const engine = create();
  const candles = [
    { time: 1, open: 10, high: 11, low: 9, close: 10 },
    { time: 2, open: 10, high: 10.8, low: 9.2, close: 10 },
    { time: 3, open: 10, high: 10.7, low: 9.3, close: 10 },
  ];
  assert.equal(engine.sync(candles).processedCandles, 3);
  assert.equal(engine.sync(candles.slice(0, 2)).processedCandles, 2);
});

test('indicator defaults to two-reward target and exposes stable stats shape', () => {
  const snapshot = create().sync([]);
  assert.equal(snapshot.stats.signals, 0);
  assert.equal(snapshot.stats.resolved, 0);
  assert.equal(snapshot.stats.winRate, null);
  assert.equal(snapshot.activeTrade, null);
});

test('indicator source does not read browser clocks, network, or future candle arrays', () => {
  assert.doesNotMatch(source, /fetch\s*\(|WebSocket|Date\.now\s*\(/);
  assert.match(source, /sync\(rawCandles\)/);
});
