# Bounded offline comparisons

Use synthetic inputs only. Production author and account data are never changed.

`bun scripts/experiments/compare.ts brief.json a.json b.json` previews the reservation using the authenticated model catalog. Add `--run` to run exactly two sequential Haiku 5.5 assessments with the order reversed. Each story JSON needs a `prose` field. The entire reservation must fit 0.25 credits; this bounds model inference only, not Lovable chat/building credits. Conservative highest-tier rates include an output cap and byte-based input allowance.

Allowed authors for future comparisons are Sonnet 5.5 and Opus 5.5. This runner only evaluates existing stories; it does not generate stories, speech or pictures. Pro, Fable, Astra and all unlisted models are rejected. No automatic inference retry, fallback, fanout or overnight loop. Exact-input outcomes are cached under `.lovable/experiments`; unresolved claims block replay even after interruption. Invalid judgments retain the provider response and are not regenerated.

Four perspectives in one model are not four independent experts. Order reversal checks a little position bias, not statistical significance. Child scores are simulated; tech scores exclude unmeasured live speed and phone stability. Reusing existing stories avoids duplicate paid authoring, but one pair cannot demonstrate a whole-product quality gain.

# Test evening

`bun scripts/experiments/evening.ts --account <user id> --name <run>` plays one evening on the production path: the live voice (typed child lines instead of audio), the orchestrator, memory extraction and the author, through the app's own builders. A model plays the child. Reads the account and writes nothing to it.

**Series memory.** Everything a real evening saves — the talk, what the child told about himself (tags and dated notes), the request with its transition, the tale with its summary — is kept in the bench's ledger (`/mnt/documents/.lovable/evenings/<account>-<series>.json`) and laid over the account for the next evening of the same `--series` (default `main`). Each evening is one day after the previous (`--day <n>` overrides), so greetings, follow-ups, interest and place rotation behave as on consecutive real evenings. Start a clean series with a new `--series` name. `--dialogue-only` checks a conversation change and records nothing.

**Readers.** Three judges, each with one lens and score caps tied to evidence it must produce first: the child listener (retelling, unknown words, what could not be pictured), the screenwriter (causal spine, inventory of every named thing, law-by-law verdicts; never judges enjoyment), and the arbiter on another model (literal reading of the weakest phrases, root causes with layer and scope; never scores above either reader). `--owner-review <file>` gives the arbiter the owner's reading of earlier evenings as a strictness calibration, never his reading of the evening being judged. The owner is the fourth reader: the report opens with the score table and an empty row for him.

**Editor.** When the evening does not pass, the Editor (`EDITOR_BRIEF`) reads the arbiter's decision, the live briefs and the architecture notes and returns a change plan: each cause traced to its owner and layer, whole-section rewrites that say what they remove, rejected patches, questions for the owner. It writes no code; the plan is implemented and tested by hand.

`--story-from <run> --name <new>` keeps a saved evening's talk, memory and transition and has today's author write the tale again: a same-request comparison of an author change. It adds nothing to the series memory.

`--judges-only --as <report>` re-reads a saved evening with the current judges into a separate report. The full text, score table, verdicts and plan go to `/mnt/documents/evenings/<run>.md`. One evening per check, no retries; paid runs need the owner's go-ahead.
