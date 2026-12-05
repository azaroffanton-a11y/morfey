# Bounded offline comparisons

Use synthetic inputs only. Production author and account data are never changed.

`bun scripts/experiments/compare.ts brief.json a.json b.json` previews the reservation using the authenticated model catalog. Add `--run` to run exactly two sequential Haiku 5.5 assessments with the order reversed. Each story JSON needs a `prose` field. The entire reservation must fit 0.25 credits; this bounds model inference only, not Lovable chat/building credits. Conservative highest-tier rates include an output cap and byte-based input allowance.

Allowed authors for future comparisons are Sonnet 5.5 and Opus 5.5. This runner only evaluates existing stories; it does not generate stories, speech or pictures. Pro, Fable, Astra and all unlisted models are rejected. No automatic inference retry, fallback, fanout or overnight loop. Exact-input outcomes are cached under `.lovable/experiments`; unresolved claims block replay even after interruption. Invalid judgments retain the provider response and are not regenerated.

Four perspectives in one model are not four independent experts. Order reversal checks a little position bias, not statistical significance. Child scores are simulated; tech scores exclude unmeasured live speed and phone stability. Reusing existing stories avoids duplicate paid authoring, but one pair cannot demonstrate a whole-product quality gain.

# Test evening

`bun scripts/experiments/evening.ts --account <user id> --name <run>` plays one evening on the production path: the live voice (typed child lines instead of audio), the orchestrator and the author, through the app's own builders. A model plays the child; three judges (child listener, screenwriter, arbiter) read the result. Reads the account and writes nothing to it. The full text and verdicts go to `/mnt/documents/evenings/<run>.md` for the owner, the fourth reader; nothing is stored in the repository. `--dialogue-only` checks a conversation change without writing a tale; `--judges-only` re-judges a saved run. One evening per check, no retries; paid runs need the owner's go-ahead.
