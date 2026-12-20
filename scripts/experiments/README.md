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

`--no-judges` saves the full conversation, transition, tale and measurements without calling any judge or the Editor. `--judges-only --as <report>` re-reads a saved evening with the current judges into a separate report. Reports go to `/mnt/documents/evenings/<run>.md`. One evening per check, no retries; paid runs need the owner's go-ahead.

`--author anthropic/claude-sonnet-5-5` selects an allowed experimental author only; production stays unchanged. Each new run saves the exact system prompt and canonical author input before inference. `--story-from` reuses these bytes without rereading the account and refuses a changed system prompt, so a model comparison cannot accidentally use different memories or dates. Legacy runs still reconstruct their input from the ledger.

# Improvement loop

`loop.ts` compares variants of the service on a frozen set of saved talks (bench evenings with their ledger entries). A variant is a copy of the project outside the repository (`rsync` to `/tmp/loop/<vN>`, `node_modules` symlinked) with one change applied; the script is run from that copy, so the orchestrator, the request and the author are that variant's own. Production code is not touched by the loop.

Per iteration: `cases` (orchestrator decision with the opening → request → author → child listener and screenwriter, per talk), `duel` (a blind reader compares the champion's and the challenger's continuation of each talk; order fixed by the texts), `audit` (the product arbiter checks every review against the text, names recurring causes and whether the last change did what it promised), `edit` (the Editor returns whole new briefs between markers and an engineering task), `apply` (writes those briefs into the copy; code changes are made by hand). `summary` writes `loop.md`. The talk before consent is frozen, so the conversation brief is out of the loop's reach; a winning variant still needs one full evening.

Every answer is saved once under `/mnt/documents/evenings/loop/` and not asked again; only a reader refused by the gateway (HTTP 5xx) is asked on the next run, and an audit cut off before its decision is kept apart as truncated. Each variant folder keeps `changes.diff` against production `src`. Absolute scores move by one to two points between readings of the same text; the blind pair is the decision signal. A winning variant reaches production only after the owner has seen its briefs verbatim.
