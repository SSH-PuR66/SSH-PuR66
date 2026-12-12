# Sergio Rodriguez

I study cybersecurity at Iona University and am looking for a summer 2027 internship in reverse engineering or vulnerability research. I use Ghidra, C and Python to trace what compiled code does and check it against what a run actually recorded.

[Portfolio](https://sergrdz.pages.dev/) · [Research workbench](https://sergrdz.pages.dev/workbench) · [Scoped paid projects](https://sergrdz.pages.dev/work-with-me) · [Email](mailto:sergio.w.rdz@gmail.com) · [LinkedIn](https://www.linkedin.com/in/sergio-rodriguez-453551275)

## Recent investigations

**Who takes over in Guasave?** I left that field blank. The records put a date on the arrest and on the road closures. They don’t name a successor. I also checked six wallet attributions against two official records and traced where a third account disagreed. [Read the study](https://sergrdz.pages.dev/case-studies/sinaloa/) · [Explore the graph](https://sergrdz.pages.dev/case-studies/sinaloa/explorer) · [Public data and sources](case-studies/sinaloa)

**Which process wrote `MediumInstStart.exe`?** In one public SHARDLOADER run, `Project Proposal.exe` wrote a file with the same SHA-256 as itself. I checked the writer against the process tree. The 72 KB file pictured in the original report remains unidentified. [File event, hash and process tree](https://sergrdz.pages.dev/labs/binary-boundary/shardloader-disk/#writer-records)

**Which urllib3 upgrade fixed both issues?** Version 2.7.0 fixed a redirect that forwarded sensitive headers. Version 2.8.0 added the limit on chunk-line length. I checked the tagged parser against the upstream advisory and found a one-digit discrepancy. The code enforces 65,536 bytes. [Release comparison](https://sergrdz.pages.dev/labs/cve-replay/#release-guidance) · [Parser limit and upstream sources](https://sergrdz.pages.dev/labs/cve-replay/chunk-lines/#boundary-title)

## Four investigations to start with

| Investigation | Failure under test | Evidence |
|---|---|---|
| **[Prompt Boundary](https://github.com/SSH-PuR66/SSH-PuR66/tree/main/labs/prompt-boundary)** | Retrieved content becomes a command or a forged system-role frame. | Deterministic vulnerable/fixed model, fictional canary, JSONL fixture, and response-scoped exact-match evaluation. Outcomes are synthetic model behavior, not measured jailbreaks against a live LLM. [Inspect the lab](https://sergrdz.pages.dev/labs/prompt-boundary/). |
| **[Faultline](https://github.com/SSH-PuR66/cutline)** | Unsigned addition wraps a range check; decompiler-inferred types differ across optimization levels. | Original C fixtures, O0/O2 builds, Ghidra exports, native reference tests. Each recorded build covers 256 byte values and 21,728 range triples. [Inspect the instrument](https://sergrdz.pages.dev/labs/binary-boundary/). |
| **[Sealbreak](https://github.com/SSH-PuR66/countersign)** | A valid tool name survives a changed target, argument, caller, or replay. | Python/HMAC/SQLite reference gate, controlled adversarial vectors, and recorded tests for input ownership, concurrent and cross-process replay, and evidence integrity. [Inspect the decisions](https://sergrdz.pages.dev/labs/call-boundary/). |
| **[Afterimage](https://github.com/SSH-PuR66/afterimage)** | Sensitive headers cross a redirect boundary; chunk framing changes across a published fix. | Pinned upstream wheels, before/after results, benign controls, and original reporter attribution. 12 redirect cases and 32 chunk-framing cases. [Inspect the study](https://sergrdz.pages.dev/labs/cve-replay/). |

Prompt Boundary uses a deterministic instruction-boundary model. Faultline covers original C fixtures and publicly documented malware. Sealbreak tests a reference approval gate, and Afterimage independently reproduces published urllib3 issues. Forks identify their upstream authors and my contribution separately.

## How I investigate

1. Define what the input controls and which decision it reaches.
2. Trace the value through source, bytes, state, and output.
3. Reduce the failure to a deterministic counterexample.
4. Compare the failure against a benign control and a corrected implementation.
5. Publish the reproducer, result, and remaining uncertainty together.

The hard part is separating a convincing explanation from a result that survives another run.

## Interactive systems

[Three failing checks](https://sergrdz.pages.dev/labs/attack-atlas/) lets you change a 32-bit range, an approved request or the source of an event, then compare the original and corrected decisions.

[Prompt Boundary](https://sergrdz.pages.dev/labs/prompt-boundary/) compares retrieved-document instruction smuggling and forged tool-result roles in a deterministic model. Entry 003 adds role-serialization controls. Its 33 checks exercise the local fixture.

[Monstros · El Polvorín](https://sergrdz.pages.dev/labs/monstros/) is my 3D truck duel set in a Sonoran scrapyard. Pick a truck and play a single round or take the series by winning two. The two cartel crews are fictional. I kept the simulation on a fixed clock so I can play the same inputs back and check the outcome, even in the overhead view. [Garage](https://sergrdz.pages.dev/labs/monstros/?garage=1) · [Source and tests](labs/monstros) · [Cartel Kit research](https://sergrdz.pages.dev/case-studies/cartelkit)

[Discuss a scoped project](https://sergrdz.pages.dev/work-with-me): a bounded source review, a reproducible fixture, or an interactive technical demo. Deliverables, fee, schedule and acceptance criteria are agreed before work begins.

## More source

[RangeCheck / Tools](https://github.com/SSH-PuR66/Tools) · [DetectLab](https://github.com/SSH-PuR66/detect-lab) · [PolicyScout](https://github.com/SSH-PuR66/policy-scout) · [Filament](https://github.com/SSH-PuR66/filament)

**Internship focus:** offensive security, vulnerability research, reverse engineering, application security, and adversarial evaluation.

Hudson Valley / NYC metro · [sergio.w.rdz@gmail.com](mailto:sergio.w.rdz@gmail.com)

### Adversarial research updates · 28 October 2026

[Faultline's bounded JSON reader](https://github.com/SSH-PuR66/cutline/commit/a76881d542f8fb98b640cd99ee0ba0f4b32f5743) rejects excessive nesting, node/collection/text budgets, numeric overflow and invalid Unicode. Its 38 tests include 14 new decoder checks; ten rejection expectations failed against the prior reader. [Sealbreak's eight-process contention campaign](https://github.com/SSH-PuR66/countersign/blob/main/evidence/contention-2026-10-28.json) records 384 decisions across invalid-only, mixed and replay waves: 16 approvals, 96 argument mismatches, 96 bad signatures and 176 replay rejections, with exactly 16 consumed grants and zero phase failures. Both final commits passed CI on Python 3.12 and 3.14. Results concern local fixtures and evidence, not third-party exploitation or accepted vulnerability reports.
