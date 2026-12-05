# Historical integrity phase 2

This release adds explicitly selected `V1/integrity-2` and `V22/integrity-2` execution paths. Legacy V1–V22 implementations and defaults remain available and are not retroactively certified. No V23, optimization, live trading change, archive rewrite, Neon upgrade or paid infrastructure is included.

## Repairs and boundaries

| Audit finding | Change | Remaining constraint |
| --- | --- | --- |
| F01 previous day count288 | V22 integrity uses previous declared trading session and all its expected M5 slots, skipping closed calendar dates | Real broker calendar/source linkage unverified; daily rejection remains explicitly blocked without verified sessions |
| F02 continuity/warm-up | Evidence-backed calendar contract separates scheduled closure, unexpected missing slots and unverified gaps; ATR/EMA state carries across verified closures | No empirical schedule is auto-certified; unknown gaps reseed/quarantine; H1 remains diagnostics only because V22 defines no H1 strategy |
| F03 decoder | Backend pure historical decoder divides wire prices by100000 then rounds to symbol digits | Shared/live decoder deliberately unchanged; existing archive prices not rewritten or authenticated |
| F04 drawdown | Backend computes percentage drawdown at each contemporaneous peak, independently of dollar drawdown | Closed equity only |
| F05 gap execution | Shared indicator integrity2, V22 integrity2 and explicit backend integrity_v2 use opening stop price and cap favorable target gaps | M5 intrabar execution time is an observation bound; unknown data paths quarantine rather than invent fills |
| F06 loader | Reject duplicates, invalid/off-grid/rollover timestamps, impossible OHLC, invalid volume, metadata/source mismatch; only closed candles returned | Existing clean archives remain unchanged |
| F07 replay synchronization | Integrity indicator validates atomically and detects interior corrections, rewind and activation changes | Legacy incremental path remains for reproduction |
| F08 inception | Explicit evaluationStart + clampWarmup clips requested context to inception and reports actual warm-up availability | Indicators remain ineligible until their real warm-up requirements are met |
| F09 provenance/revisions | SHA256 canonical manifest/month identity returned by loader; append-only content-addressed updater candidates preserve active bytes and parent hash | New candidate revisions require explicit promotion; scheduled refresh no longer silently replaces active history |
| F10 ATR names | Document original range measures separately from true-range smoothing; integrity series exports its exact ATR definition | No legacy formula is silently replaced |

## Calendar contract

`NathauxHistoricalIntegrity.createCalendar(spec)` takes id, source, verified, evidence, coverageStart/End and sorted non-overlapping sessions with explicit UTC open/close and M5 open intervals. `verified:true` is a caller assertion requiring real evidence and correct source linkage; it is not a way to authenticate a provider automatically. Synthetic verified calendars in tests certify code behavior only. Outside coverage is UNKNOWN. The built-in real-data default is unverified. No candles are generated for closed or missing slots.

A previous session must end before the current session starts, contain every declared open slot, and be available before the signal. Missing prior sessions are not skipped to obtain more favorable older levels. UTC aggregation requires all constituent M5 starts and availableAt<=cutoff; partial buckets never bridge maintenance gaps. Discarded partial HTF buckets are distinguished from missing underlying M5 data.

## Execution and synchronization

Shared V1 integrity keeps original signal-close reference entry semantics, excluded ambiguity, and RR/configuration rules. Entries are timestamped at source candle close (signalCandleTime records start); this is a theoretical reference fill, not proof that a broker would fill that close. Unknown/data-loss gaps quarantine unresolved trades, retaining exposure counts and risk diagnostics. Verified closure gaps preserve confirmed structure, while partial HTF/setup state is cleared explicitly.

V22 integrity retains next-M5-open execution, stop-first ties, the four original A/B/C engines, and original stop10pip/exit2R configurations. It does not search or rank parameters. A/B entry schedules are unchanged. H1 is indicator/coverage diagnostics, not a newly invented H1 strategy. Train and research execution stop at their exclusive boundaries; forming final candles cannot mark positions to a future close. Results include periods, fixed costs, fractional risk, execution and ATR policies, calendar identity and dataset identity. codeRevision remains null unless the caller supplies a verified build commit; release Git references are recorded in the phase2 report.

Full July2025 EURUSD and XAUUSD batch versus per-bar incremental replay and rewind tests compare every individual signal and trade using identical settings and shared engine. Actual worker dispatch is compared with direct shared calculation; V22 actual worker dispatch is compared against its versioned module's individual ledgers. Freehand manual positions and backend Strategy Studio strategies have different rules and are not claimed equivalent to V1 or V22.

## ATR definitions retained

- V4 and V5 `atr` variables are rolling mean high-minus-low ranges, not true-range ATR.
- V13/V14/V15 and later range-width heuristics likewise intentionally use mean ranges in their specified windows.
- V6/V7/V9/V12 and integrity V21/V22-style state use true range with exponential alpha1/14, seeded from first TR, not a Wilder initial14-bar SMA.
- Integrity EMA20 is alpha2/21 seeded from first close. Across verified closures true range includes the previous actual close. Unverified/missing histories reseed and report reduced warm-up.

Changing any legacy feature definition would require a different explicit strategy version, not an integrity label pretending identical semantics.

## Regression and deployment limits

The full unmodified frontend suite already has19 failures (missing fixture files and mobile/proxy expectations outside these paths). The repair run preserves the exact failing names, with no new failures. The original backend suite likewise has28 failures plus one collection error; the repair retains those exact failures. Scoped historical loader, session, indicator, worker, updater, simulator and static-route tests pass. These facts certify the scoped change, not the entire application.

See output phase2 report for exact numerical tests, Git SHAs, independent data blockers, full failing-test names, browser evidence and deployment status. Do not infer independent historical price verification or a clean untouched holdout from this release.
