# Integrity Phase 2 Implementation Plan

> **For agentic workers:** Use executing-plans and test-driven-development; independent backend and loader tasks run in parallel with ownership boundaries.

**Goal:** Repair F01–F10 without changing live trading, preserve legacy research versions, verify chronological parity and deploy only verified non-live artifacts.
**Architecture:** Explicit integrity-v2 execution, source-specific calendar contracts with fail-closed unverified status, immutable content-addressed archive identification, and pure historical normalization. Shared replay/worker calculation engine for equivalent strategies.
**Tech Stack:** Vanilla JavaScript, Node test runner, Python/pytest. No paid infrastructure or Neon changes.
**Spec:** User Phase 2 request in this chat and outputs/NathauxFX-integrity-audit.html in parent workspace.

## Global Constraints
- Preserve original strategy versions and archive bytes; no fabricated/interpolated candles.
- No live trading behavior modifications. Isolate historical decoder and simulator behavior.
- Unknown calendar assumptions never become verified closures. No strategy optimization or V23.
- Deploy only after relevant regression and end-to-end tests pass; retain independent-price BLOCKED status without data.

## Review Focus
- Gap ending inside a higher-timeframe bucket must not synthesize complete bars.
- Corrected interior history, invalid row, rewind and same-length replay must not retain stale signals.
- Next-open entry at period boundary and stop/target opening gaps must not use future prices.
- Broker schedule changes must remain unverified unless supported by explicit calendar evidence.
- Dataset content revisions must invalidate identity and preserve both original records and source side UNKNOWN.

## Task 1: Backend numerical integrity
- [x] Reproduce drawdown and gap failures; add tests for BUY/SELL/open-price priority/protected stops and historical protocol scale rounding.
- [x] Add isolated historical normalization and integrity execution version, preserving legacy/live behavior.
- [x] Run scoped and full backend regression tests; commit numerical corrections and document unsupported dependencies.

## Task 2: Static loader and dataset identity
- [x] Add failing tests for duplicates, invalid OHLC, off-grid/invalid stamps, forming candles, inception warm-up and content identity.
- [x] Validate strictly; expose warmupStart/evaluationStart, actual availability and dataset revision hashes without archive mutation.
- [x] Run replay regressions and commit loader changes.

## Task 3: Session and chronology contract
- [x] Test verified scheduled closures, verified unexpected missing slots, UNKNOWN calendars, DST, previous complete session and higher-timeframe closed availability.
- [x] Implement calendar-explicit session contract, no empirical calendar auto-certification; implement v2 worker path preserving all V1–V22 legacy code.
- [x] Replace unreachable 288-day gate only in explicit integrity-v2 mode with previous verified session; preserve ordinary closure indicator state, quarantine unknown/data-loss gaps.

## Task 4: Synchronization and execution
- [x] Reproduce V1 gap/state failures and determinable fill-bar target suppression as legacy limitations.
- [x] Introduce explicit shared integrity indicator version; test individual batch/incremental/rewind/correction signal and trade equality and entry/exit availability.
- [x] Integrate both user interfaces and workers using explicit version and immutable dataset identity. Legacy versions remain selectable.

## Task 5: Independent review, release and evidence
- [x] Run before/after audit references and full suites, full-history equivalent-path comparisons, immutable archive hash check, free provider access investigation.
- [x] Review changes independently, fix important findings with failing tests, commit and capture SHAs.
- [x] Deploy verified non-live artifacts through existing hosting only when all applicable tests pass; do not deploy partial/failed changes.
- [x] Deliver changelog, synchronization report, numerical evidence, affected versions, blockers, deployment evidence and component verdicts.

## Completion boundaries
Calendar/provider evidence is incomplete and remains PARTIAL/BLOCKED. Deployment needs verified target context; no paid infrastructure is permitted. Full suites retain exact pre-existing baseline failures, listed in final evidence. Legacy limitations remain explicitly accessible for reproducibility.
