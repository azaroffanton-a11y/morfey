# Economical continuation, 29 November 2026

## Spending controls
- Pro, Fable and Astra are excluded from testing. The persistent allowlist permits Haiku 5.5 for judging and Sonnet 5.5 / Opus 5.5 as future author comparators. Production author is unchanged.
- Replaced the old temporary judging/story-comparison entry points with refusals directing callers to the bounded runner.
- New runner: dry-run by default, authenticated catalog required, maximum two sequential calls, full conservative reservation below 0.25 model credits, output capped, no inference retries or fallback, durable claims and exact-input result reuse.
- This limit applies to model inference, not to the separate Lovable building/chat cost. It is not an account-wide billing limit.

## Completed experiment
One existing synthetic seven-year-old brief; two previously generated stories, evaluated twice by Haiku 5.5 with A/B order reversed. No story, audio, image or account data was generated or modified. Conservative reservation: 0.196636 credits. Usage: 15,962 input tokens and 5,018 output tokens, including reported thinking tokens. Standard catalog price for the applicable tier gives approximately **0.0164208 model credits**, not a reconciled workspace invoice.

| Perspective | Existing baseline | Existing experimental story |
| --- | ---: | ---: |
| PO | 6.0 | 8.5 |
| Technical correctness only | 7.0 | 8.0 |
| Screenwriter | 6.5 | 7.5 |
| Simulated child | 5.5 | 8.5 |

Both orderings preferred the experimental story. Remaining criticism: adult support sometimes replaces the child's decisive action; base-building is summarized rather than dramatized; some physical/magical mechanics are not clear. Judges also made debatable comments (for example, treating a normal real-life opening as a defect). Do not optimize blindly to every judge remark.

## What this does not prove
- Four perspectives from one model are not four independent judges or human experts.
- These are cached stories, not new production generations; one pair cannot establish a product-level improvement or maximum quality.
- These scores do not measure live dialogue, actual memory persistence, acoustic quality, phone performance or speed. Technical score is only observed textual correctness.
- Verified a rerun returned both cached outcomes without inference. No new product prompt was promoted on this narrow evidence.

## Regression repair
Removed 16 prompt-wording-only tests rather than locking the author to obsolete sentences. Retained parsing, immutable prose, profile, age and metadata behavior tests. Updated the existing extraction model expectation and explicitly marked imagined-context expectation. Added behavior checks for story-form rotation and test-model exclusion, budget rejection and fanout rejection. **317 tests pass across 44 files**; preview build log reports build OK.

## Remaining acceptance
Real microphone/audio E2E requires a working family-phone call and listening acceptance; synthetic text cannot supply it. Broader multi-age held-out trials remain necessary before declaring the author instruction a robust improvement.