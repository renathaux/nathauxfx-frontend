# Unified research engine implementation plan
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task.
**Goal:** Same versioned research calculations and ledgers across supported execution paths.
**Architecture:** Dependency-free JavaScript core and strategy registry; bounded Python-to-Node research invocation. Legacy retained.
**Tech Stack:** Browser JavaScript, Node, Python/FastAPI, existing free hosting.
**Spec:** ../specs/2026-12-05-unified-research-design.md
## Global constraints
No live modifications, paid infrastructure, extra Neon use, optimization, V23, invented data or silent substitutions. Preserve original versions. Certification scoped and evidence-based.
## Review focus
Outcome-dependent signals never use future legacy fills; unknown gaps never turn into known balances; marked equity includes costs; runner caps RSS/time/concurrency; unsupported versions fail explicitly.
## Tasks
- [ ] 1. RED/GREEN core independent numerical and chronology fixtures. Create Frontend/manual-replay/research-execution.js and research-execution.test.cjs. Interfaces create/advance/snapshot/finish/run as spec. Commit verified core.
- [ ] 2. RED/GREEN isolated runner, authentication/validation, byte/candle/heap/time/concurrency/output bounds and source hash verification. Backend/services/research_runner.py, research_core runner and routes/research.py; no database. Test actual Node process equivalence and resource behavior. Commit.
- [ ] 3. Inventory registry each major/minor version, migrate independent adapters without optimization, preserve exact signal rules and fixed config identities. Source adapters under manual-replay/research-strategies.js; runRequest shared browser/worker/Node. Compare raw signals on controlled contiguous prefixes and test gap effects explicitly. Block incompatible adapters visibly. Commit.
- [ ] 4. Wire research UI/Manual Replay/worker defaults only migrated paths; render/export core ledgers and metrics. RED/GREEN UI/dispatch fixtures, browser batch/replay rewind equality, strict unsupported selection. Commit.
- [ ] 5. Reproduce/triage all known baseline failures with isolated reruns. Fix research-related issues only via RED/GREEN; classify unrelated live failures and collection error. Continue bounded supported independent-provider/session research. Record evidence.
- [ ] 6. Full-period fixed configuration regression and actual browser/worker/runner ledger equality. Record runtime/RSS bounds and source/archive hashes. Fresh whole-branch review and fixture-driven fixes. Commit all verified non-live changes, deploy exact-base backend overlay and frontend, check HTTP/runner. Produce per-version matrix, before/after numerical results, blockers, commits and scoped verdict.
