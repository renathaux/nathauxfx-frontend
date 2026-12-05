# Phase3 unified research engine

Research execution has one implementation: `research-execution.js`. Strategy conditions live in `research-strategies.js`. Browser replay, backtest worker and isolated Node runner use those exact versioned sources. Python authenticates, bounds and invokes; it implements no research pricing, risk or performance math.

## Scope
All executable major versions have explicit fixed candidate adapters. V16.1–V16.9 each support only their first original market profile, identified as `ORIGINAL_FIRST_MARKET`; other settings are rejected. V14/V15 support specified unprotected market candidates. V19 supports Breakout only; its Pullback50% remains legacy. V17.3 partial exit and Swing management remain legacy. Unsupported protection/partial/retest settings never fall back. V8/V8.1,V13/V13.1,V21 are descriptive observations, not executable trades. V10/V11 are diagnostic reports, retained as legacy reports; they are not relabeled V9 strategies. Search/ranking is never invoked by a fixed adapter, including V3 and V12.

See the per-version matrix for all36 major/minor identities and original file hashes. Hash scope is the entire file at original frontend commit abb2af4b959e7f5baf19895047a538449d37010f. Original functions remain unchanged in the legacy worker, original indicator and Git history.

## Explicit mechanics
Only closed M5 candles enter execution. Intents generated at close execute at the next observed eligible open. Structural stops remain fixed; RR targets and fixed-distance stops use actual fill. This corrects legacy signal-close reference fills and can change subsequent occupancy-dependent signals; exact legacy profit reproduction requires legacy mode.

SL opening gaps fill at actual open; favorable target gaps cap at target. Intrabar SL/TP ties use stop-first and retain ambiguity. Unknown/missing intervals quarantine exposed positions and halt the run with unknown final equity; known-prefix cash is not a completed portfolio result. No synthetic candles or forced equity floors. Scheduled closures require explicit source-bound calendar evidence. Forming higher-timeframe buckets are excluded.

Round-trip cost is an explicit price-distance assumption, half charged at entry/exit. Quantity is price-unit exposure, not an assertion of broker lots/margin. Optional quantity steps round down. Closed equity includes charged fees; marked equity samples M5 closes and deducts estimated exit cost. Both dollar/percentage drawdowns use contemporaneous peaks. This is not tick/intrabar drawdown certification. Default terminal policy retains open positions with a mark; explicit liquidation uses last closed candle only.

V18 adaptive outcomes come from core execution events, and its2% daily closed-loss halt lives in the core. V20 causal failed-N observations use the same shared barrier resolver, preserve original ambiguous-observation exclusion, and never reuse legacy future trade outcomes. Its retest priority is oldest-first, and session entry constraints are checked at actual fill. Those observations are not added to the trade ledger as funded positions.

## Interfaces and defaults
Manual Replay defaults to shared V1; its signal equity is separate from freehand manual account controls. Indicator Backtest defaults to shared V1 and exports the complete ledger/provenance JSON. The fixed settings editor is authoritative for other shared profiles; V1/V2 visible controls own their displayed settings, with only pivotBars in advanced JSON. All legacy selections are explicitly uncertified.

The backend `/research/run` route is authenticated/admin-only and uses the same vendored sources with a source-commit/hash manifest. It reads no historical store or Neon data. Existing authentication behavior is reused. HTTP permits8,000 candles/3MiB, one admitted request per application process,64MiB Node old-space heap,128MiB sampled RSS,8MiB stdout and30seconds. Sampled RSS is not a strict instantaneous OS ceiling. Oversized full-period HTTP calls reject; full five-year comparisons run locally with the same sources. The release container is also tested offline with a256MiB hard memory ceiling.

## Certification
Known execution path does not certify historical prices, calendar assumptions, strategy edge or profitability. Independent HistData comparison is limited to one EURUSD month and contains reported provider duplicate/out-of-order defects. Unknown archive price side and material quote differences remain blockers. Original archives are unchanged. No live trading changes, paid infrastructure, extra research history queries to Neon, strategy optimization or V23.
