# Text-only evening — 8 Dec 2026
- [x] Add `--no-judges`: preserve the full conversation, transition, tale and measurements without judge or Editor model calls.
- [x] Run exactly one owner-authorized evening (vecher-20) on production code; read-only on the family account. Completed without judges: «Кость, которая поёт», four child turns, first scene 24.7 s, full tale 41.6 s.
- [x] Give the owner the complete saved text for his own feedback; no agent verdicts. Report: `evenings/vecher-20.md`.
- [ ] Owner’s feedback on vecher-20; no further model run authorized.

# Production candidate — 8 Dec 2026
- [x] Candidate built as a copy (v5 + reality kept as a guard for the author + a hand-made wonder without counting); 395 tests and typecheck pass in the copy; diff in `evenings/loop/v6/changes.diff`, verbatim briefs in `evenings/loop/v6-proposal.md`.
- [x] One full evening on the candidate (vecher-16): tale child 3/7, screenwriter 7/7, arbiter 3/4; first scene written in 29 s. Not passed.
- [ ] Owner's decision after reading vecher-16: apply the candidate to production verbatim (then update tests, AGENTS.md rules and the bench callers from the diff), change it, or drop it.

# Improvement loop — 7 Dec 2026
- [x] Loop bench (`scripts/experiments/loop.ts`): frozen talks, variants as project copies, readers, blind pairs, product arbiter, Editor.
- [x] Baseline and five iterations on the talks of evenings 13–15; report `evenings/loop/loop.md`. Target 8/8 not reached; v5 beats the baseline blind 3:0.
- [ ] Owner's decisions: adopt v5 into production (verbatim briefs in `evenings/loop/v5-proposal.md`; it drops profile facts from the tale's input); recalibrate the child reader; further iterations.
- [ ] If v5 is adopted: repeat the first-scene delay measurement (23/50/31 s seen once) and run one full evening.

# Semantic handoff repair — 7 Dec 2026
- [x] Apply the three shown prompt fragments verbatim; preserve other prompts and model calls.
- [x] Run regression tests and typecheck: 397 tests pass, build OK.
- [x] Run exactly one authorized evening (vecher-15), read-only on Anton’s account; retain full scores and transcript. Completed; arbiter story 3/4, not passed. The chess-homonym case did not arise, so its resolution remains unverified.
- [ ] Owner’s reading of vecher-15 and real-child listening acceptance.

# Approved Pixar minimal refinements — 7 Dec 2026
- [x] Apply the owner's five author-prompt fragments verbatim; leave all other prompts unchanged.
- [x] Guard the retired optional wonder object in the evening report.
- [x] Verify exact diff, offline report generation (missing decision, missing wonder, legacy wonder) and all 396 tests without paid calls; build OK.

# Date-aware greeting — 7 Dec 2026
- [x] Apply the approved short question and remove everyday background from the first-reply brief.
- [x] Anchor explicit relative event dates to the validated caller time zone and server clock; preserve original sources and leave ambiguous timing unknown.
- [x] Check greeting selection, event dates, one-time follow-up and retained conversation context without paid calls.
- [ ] Audible greeting acceptance: waits on the owner's next real call; no paid test authorized.

# Quality loop — 5 Dec 2026
- [x] Test bench: one evening on the live models (real voice, orchestrator, author) read-only on the real account, a model plays the child, three judges; full text and verdicts saved for the owner.
- [x] Evening 1 finding: 85-word opening with two questions, child silent, no tale. Fix by structure: the relay names each prologue step in a short note right before it; silence gets the same choice made small, then «рассказывать?».
- [x] Evening 2 on the new structure reached the tale (3 child turns, first scene written in 52 s). Arbiter: dialogue 8/6, road 6/3, tale 5/6, not passed.
- [x] Owner's reading of evening 2 (dialogue 2/10, road 1/10, tale 1/10) and the arbiter's audit: the root cause is storyboard-style sensory prose instead of an oral tale. Reform shipped: plain-word oral telling on the whole path; the road is three paragraphs with one small event; step two asks what he takes along and raises no obstacle; soft opening after a news greeting; an awaited event is asked about on one evening only; the tale has one named place, one trouble, one wonder with a stated origin and an honest limit. 382 tests pass.
- [x] Evening 3 on the reformed path: run on 5 Dec 2026 at the owner's request (see the last entries).
- [x] The bench keeps its own ledger of earlier evenings (talk, extracted memory, request, tale) laid over the account, one evening a day per series; judges have separate lenses with evidence-bound score caps; the arbiter runs on another model; the Editor has a written brief and returns a change plan; reports open with the score table.
- [x] Silent child after «рассказывать?»: the owner decided the Sphere waits; no tale without the child's consent.
- [ ] Contrasting synthetic profiles (enriched facts and interests) in the bench: universality check after the real account passes.
- [ ] Owner's reading of each evening; listening acceptance with the child.

# Clean prompt rewrite — 5 Dec 2026
- [x] Rewrite the Sphere conversation, bridge/intent and author briefs from scratch as sectioned texts with each rule once; keep every owner decision, the two-step prologue, seven road paragraphs, eight-point plan and all generation/audio contracts.
- [x] Fold in the storytelling canon: causal «поэтому/но» chain and spine retell in the plan, chance may cause trouble but only the hero's own act resolves it, feelings shown through action, a motive the child recognises.
- [x] Universality: no child-specific words in production prompts; neighbouring worlds open to any child of the age. 381 tests pass.
- [ ] Listening acceptance: a real evening with the child.

# Final concept alignment — 5 Dec 2026
- [x] Record each evening's pair (leading interest, familiar place) with its request; tonight's vector avoids the interests of the last three evenings (fewer interests: the one that led longest ago returns from a new side, owner's choice), and the previous evening's place never repeats.
- [x] Opening oddity clear from the first phrase; equipment is one of three kinds (tool, helper from life, skill) asked because the action needs it; the bridge exit is a physical passage of a named kind. Author prompt unchanged.
- [ ] Listening acceptance: a real evening with the child; prompt edits and unit tests do not establish it.

# Reduce prompt anchoring — 5 Dec 2026
- [x] Replace fixed opening coordinates, companion traits, road sensations, threshold and construction examples with concrete context-derived principles; keep easy contextual answer options.
- [x] Align search and detective shape hints with the author's existing no-false-trails rule; keep all seven forms and rotation unchanged.
- [x] Preserve the greeting, shared prologue, seven road paragraphs, one wonder, author plan, age calibration and generation/audio contracts; no few-shot library, filters or extra production calls.
- [x] All 376 existing tests across 49 files pass; current application diagnostics report build OK. No paid model calls or family-account writes; generation quality is not established by these regressions.
- [ ] Multi-evening variety and child enjoyment: require fresh listening feedback; prompt editing alone cannot prove freedom from anchoring.

# Road, companion and wonder — 5 Dec 2026
- [x] Refine the existing road prompt into one progressing journey with a tangible threshold, completed terrain actions and no new plot obligations; retain seven bounded stretches for the unknown writing wait.
- [x] Refine the existing companion and wonder blocks: one comic trait and a small goal on the shared route; tactile charm belongs to the same demonstrated magical effect, never an extra power or agency.
- [x] Preserve the author model, reasoning, eight-point plan, scene lengths, consent, streaming and sound timing; align author continuation and the existing parallel-bridge contract.
- [x] Generation, bridge, context and narration regressions: 101 tests pass across eight files; content-route metadata inspected, no model calls or family-account writes.
- [ ] Literary and seamless listening acceptance: requires a new evening and the child's listening feedback; prompt edits do not establish enjoyment or gapless live playback.

# Final clean author prompt — 4 Dec 2026
- [x] Remove the concrete magic example, repeated-portal wording and checklist-like movement lists; keep one physical wonder and a moving route through the adventure world.
- [x] Restore the quietly preserved shared secret, repeat the audience scene range in the output contract and make the five-sentence plan a forward causal summary; confirmed real places still rotate with home, room and kitchen.
- [x] Storycraft and streaming regressions: 13 tests pass; no paid generation or family-account writes.
- [ ] Literary acceptance: requires a fresh story and child listening feedback.

# Familiar start → new adventure → return — 4 Dec 2026
- [x] Unify author arc without fixed four-scene numbering; preserve audience min/max and one-pass narration.
- [x] Align voice offers and interest-only direction with new adventure destinations, confirmed/default familiar starts and recent-story variety; voice receives six complete bounded summaries, and new summaries record the route separately from biography.
- [x] Verify context isolation, interest rotation and generation/voice regressions: all 369 tests pass; no paid story regeneration or owner-account writes.
- [ ] Literary acceptance: requires a fresh story and child listening feedback.

# Approved Pixar author prompt — 4 Dec 2026
- [x] Install the agreed full author prompt with the three approved clarifications; adapt scene wording to the existing age-based min/max range only.
- [x] Generation/stream/metadata/name regressions: 49 tests pass; agreed text verified, with only scene-range compatibility wording changed. No paid generation or family content edits.
- [ ] Literary acceptance: requires a fresh story listened to by the child; not established by automated tests.

# Dialogue tuned for the Yandex live model, whole-path check — 1 Dec 2026
- [x] Dialogue instructions: questions about what happened instead of a thing's properties, no echo of the child's words, no opening praise, first «не знаю» answered with a small detail instead of a story offer, known things woven in; opening angles ask one thing.
- [x] Story-consent check without reasoning: named in about 0.6 s (was 0.6–3.8 s), 9 of 9 ambiguous turns decided correctly. Connection opening works both published and in preview. 332 tests pass, build OK.
- [x] Whole path on invented children (7 and 5, nothing written to the family account): nine real live sessions with spoken child turns, consent, bridge, four waiting lines, story by the production author, all seven scenes voiced with word timings and 14 of 14 sound cues grounded. First sound 1.2–2.8 s after the child's last word (0.9 s of it is the end-of-turn pause); first story scene audible about 40 s after consent, covered by the waiting lines.
- [ ] Still seen: an occasional stock exclamation or «что бы»-question to a five-year-old, rare grammar slips of the live model, recognition adding or dropping a word.
- [ ] Not verified: a real call on the family's phone and the published site's own connection to Yandex.

# One Yandex voice loop — 1 Dec 2026
- [x] Alexander 5% slower on the whole path: dialogue, waiting lines and scenes at 0.88, the last two scenes at 0.85; sentence/paragraph/effect pauses and waiting-line spacing stretched to match. 329 tests pass, build OK. Not listened to on a real call.
- [x] Waiting lines: already written fresh each evening with a fixed meaning and no word about the tale; left as is.
- [x] Dialogue on Yandex Realtime with Alexander (model `speech-realtime-deepseek-v4-flash`, the only one that allows this voice; tempo 0.90, its minimum): recognition, replies and voice in one session, all dialogue rules carried over plus "friend, not assistant", "speech only" and director's notes. Checked against the real provider: greeting, a child's phrase recognised from a browser microphone capture, reply, story consent with the bridge; first sound 0.6–1.2 s after the phrase ends. 330 tests pass, build OK.
- [ ] Not verified: a real call on the family's phone (how Alexander sounds live next to the bridge, echo with a real speaker, the published site's own connection path to Yandex). No test call was made on the owner's account, so nothing was written to the family's journal or memory.

# End-to-end evening A/B — 30 Nov 2026
- [x] Whole-evening bench: dialogue, transition, second-by-second wait, story and ending judged blind by two models in four roles on six cached evenings (ages 5, 7, 9).
- [x] Shipped: a 4–6 line spoken lead-in right after the transition instead of two lines in 30 s of music (anticipation from the child's own request, then settling in). Against the current wait: child 7.25 → 7.67, screenwriter 6.67 → 6.92, PO 6.75 → 7.08, tech lead 6.83 → 7.00 (n=12 each, noise about ±0.5).
- [x] Shipped: the author is told which offer the child turned down. On the evening where a rejected theme came back: child 5.5 → 7, screenwriter 6 → 7, PO 6 → 7.5; neutral elsewhere.
- [x] Not shipped: bedtime-meditation ritual and "the Sphere stores your day" (no gain for child/screenwriter; judged formulaic), goodnight line after the story (no measurable gain).
- [ ] Not verified: real call on the family's phone; lead-in timing and audio are simulated from text and measured author times. Remaining judged weakness: 30–40 s before the story itself, set by the author's reasoning.

# Story start and writers' room cycle — 30 Nov 2026
- [x] Blind A/B on six cached evenings: writers' room (three designs + picker) and a fast first scene by a small model, against the production author. Neither shipped: the room's gain vanished on re-judging (noise ±0.5), the fast opening cut the wait from 31 s to 5 s but lowered writer/child/PO scores and broke parent bans.
- [x] Established that the production author cannot write without reasoning; 20–35 s to the first scene is its floor.
- [ ] Not verified: live call on the family's phone; dialogue and memory were not re-run in this cycle.

# Budgeted continuation — 29 Nov 2026
- [x] Replaced temporary unbounded comparisons with a persistent allowlisted, pre-budgeted runner; no Pro, Fable or Astra tests/judges, at most two sequential calls, no replay.
- [x] Continued with one cached blind pair and reversed order, no new story/audio/account writes; retained production author. 317 behavioral regressions pass across 44 files; 16 obsolete prompt-wording tests removed rather than rewritten to match copy.
- [x] Recorded results and limitations in the budgeted-cycle review: model token-price estimate 0.0164208 credits, not chat/building cost; four perspectives from one cheap judge, not independent people or real voice E2E. Verified rerun used both cached answers with no inference.

# Four-role A/B improvement cycle — 29 Nov 2026
- [x] Test bench: three children (5, 7, 9), two evenings each, four independent judges. Baseline: PO 4.8, tech lead 3.8, screenwriter 4.3, child ~5.
- [x] Seven rounds: age-calibrated dialogue, released callback, awaited parent news, make-believe kept out of memory, grounded bridge and waiting lines, parent bans above the child's wish, dated notes and told stories for the author, simpler magic rules.
- [x] Story author switched to the stronger model after a blind comparison (owner's answer: quality over the wait); first scene ready in 20–64 s in the last run.
- [x] Last two full runs: PO 6.2 / 5.8, tech lead 6.3 / 6.2, screenwriter 6.8 / 6.5, child 7.0 / 6.7. 324 tests pass.
- [ ] Not verified: a real call on the family's phone with the live voice model and the stronger author (bench replaces the voice model and the child with text models and writes nothing to the account).
- [ ] Known ceiling: stories still share one search-and-probe skeleton; memory extraction on the low-cost model still saves an occasional trivial fact.

# Clean-up of patches and delays — 29 Nov 2026
- [x] Dialogue: hesitation/backchannel rewriting removed; reply released on the streamed `continue` decision; regex topic ranking replaced by seeded suggestions; orchestrator reminds the voice model to offer a story; a memory opens a call once.
- [x] Story: first scene starts without waiting for later recordings; plan shortened (first scene 27 s → 19 s measured); reasoning stays off after measurement (25 s–3 min to first word).
- [x] Memory: interests may generalise, facts stay literally grounded. Sound: vocabulary filters removed, score checked on a generated story.
- [x] Old name, dead narration-ending code, browser-storage world and its import function removed. 320 tests pass.
- [ ] Not changed on evidence: delegated memory answers stay whole (Live contract); pronunciation hints stay (in use); retired entity keys stay in the save routine (needs a database change with no user-visible gain).
- [ ] Live microphone run on the family's phone: reply latency, offer timing with the real voice model and the scene 0 → 1 join are verified only by simulation and unit tests.

# Faster dialogue and organic handoff — 29 Nov 2026
- [x] Remove short-reply length/hold gates while preserving complete-sentence batching, ordered audio and consent locks.
- [x] Replace process-status bridge directions with a grounded emotional continuation and recent owner-scoped Sphere speech for semantic variation; no lexical style filters or extra model calls.
- [x] Delay optional waiting speech to 10 seconds, space it by 12 seconds and cap it at two; load only when due, preserve music and natural speech drain. Legacy envelopes remain readable.
- [x] 314 regressions pass; 70 affected regressions rerun after history wiring; authenticated Sphere opens without runtime errors. No account writes or new paid story/audio.
- [ ] Live microphone → new story latency and subjective organic speech acceptance: requires a working media connection and listening on the family's phone; not verified by the signed-in screen or mocked pipeline tests.

# Home-screen «Сфера» — 28 Nov 2026
- [x] Manifest-only installation with fullscreen preference and standalone fallback, iOS home-screen metadata, actual Sphere/graphite-star icons and matching favicon. Three tests pass; phone browser verifies manifest, every icon, iOS tags and no runtime errors or app-shell worker; build OK.
- [ ] Physical-device installation acceptance: install from the published app on iOS/Android and check OS chrome; requires a real phone and publishing this update.

# Introduction polish — 28 Nov 2026
- [x] Two short step marks, no button arrows, symmetric stable single-line tags, shared journal fades in introduction and settings, full-screen custom-interest Dialog. Verified actual test-account introduction save and profile readback, dismissed draft, clipping, 320/402/1280px widths and identical settings/journal masks; 14 regressions pass, build OK.

# Sphere-led redesign — step 3, child memory — 28 Nov 2026
- [x] Full-page memory in the journal's minimal style: dim centered title, round close, text tabs, borderless fact/interest tags in the bubble shades, inline popover editor (text, delete, move, save), no add button, name and age left out. Owner's real tags checked on phone and desktop without saving: only 12px/16px text, popover closes alone on Escape, return to journal, no errors; knowledge tests pass.
- [x] Step 4: full-page minimal settings, name/age through existing owner-scoped identity mutations and centered editors; confirmation guards checked without deleting owner data. Original profile values saved and read after reload, phone/320px/desktop layout, typography and sign-out checked; 24 tests pass.
- [x] Settings polish: no story-deletion row, no header word, name and age as pills; clearing the journal also removes stories and narration (owner's answer). Checked signed in on phone/320px/desktop: editors, age save and restore, confirmation guards, sign-out; the destructive clear itself was not run on owner data.
- [x] Step 5a: email-only sign-in page and password reset in the parent pages' matte style, three animated feature blocks under the form; Google sign-in disabled for the project (owner's answer). Checked signed out on phone/desktop: modes, wrong-password notice, show password, features, no overflow, only 12/16/20px text. Real sign-up and reset e-mails were not sent.
- [x] Step 5b: matte two-step introduction with shared 12/16/20px typography, form/tag tokens, age controls, spring transitions and a scrollable interest area between a fixed header/footer. Verified actual test-account save and reload: name/age, selected/custom interests, deselection, age 13 rejection, back/forward preservation; 320px/phone/desktop without overflow.
- [x] Final redesign pass: Sphere and stars visible on graphite on phone/desktop, long-press opens journal, settings/editor/memory/return work; registration carousel dots, sign-in/forgot without presentation and password-reset page checked without sending emails. No runtime errors; 27 regressions pass, build OK.
- [ ] Final physical-device acceptance: iOS/Android safe areas, keyboard, haptics and GPU smoothness require the family phone; browser checks cannot verify them.

# Two-size journal typography — 28 Nov 2026
- [x] Dim author names and use the secondary size; standardize journal text to 16px main and 12px secondary tokens, including header, dates, timestamps, events and commands. Actual owner history and commands checked on phone/desktop: computed text sizes only 12px/16px, no errors; 18 regressions pass, build OK.

# Header date — 28 Nov 2026
- [x] Move the visible day into the exact center of the header as dim plain text without a pill; update on history scroll. Real owner history and today/yesterday change verified at phone/320px/desktop sizes without errors; 18 regressions pass, build OK.

# Borderless parent journal polish — 28 Nov 2026
- [x] Remove bubble/day borders, align authors left, harmonize graphite shades with the controls, match header ink to composer text and keep day tags below the full upper fade. Authenticated actual child/parent history, phone/desktop rendering and input checked without sending; 18 regressions pass, build OK.

# Minimal parent journal — 28 Nov 2026
- [x] Remove the grabber/header drag and sky; retain full-page enter/close transitions.
- [x] Match the resting parent-button background, update restrained surfaces and inline accents, soften both scroll fades and remove Sphere author labels.
- [x] Show a solid send control only with nonblank input, retain the existing Stop behavior while streaming; verified real owner history, empty/whitespace/text input, 40→80 entries, phone/desktop/320px and return to Sphere without errors. No messages sent or account data changed; 20 regressions passed. Physical system-area appearance remains the existing phone-only acceptance check.

# Sphere-led redesign — step 2, parent journal
- [x] Unify the parent header, journal, composer and transitions with the main Sphere palette and seamless night background; keep existing account tools.
- [x] Keep stories as collapsed Sphere messages without cards, images or playback; distinguish confirmed facts and interests inline with restrained interactive accents.
- [x] Verified the owner's 434 journal entries and 16 stories, expand/collapse without media, fact/interest popovers, command selection/input without sending, knowledge/settings opening, return to the visible Sphere, reload, mobile/desktop/320px and reduced motion. No private data or paid output changed; 34 relevant regressions pass, build OK. Physical phone vibration remains device-dependent and unverified.

# Deeper night sky around the Sphere — 28 Nov 2026
- [x] Three depths of independently twinkling stars, occasional shooting stars, a faint drifting nebula kept away from the top and bottom screen edges, stars bent toward the glass limb and a slight depth shift under a finger; the sky warms a little during a story.
- [x] Shader frames at rest, during a story and with a shooting star drew without errors; the top and bottom tenth of a phone screen measured as the plain page colour apart from single stars. Signed-in phone and desktop screens rendered without runtime errors.
- [ ] Physical phone smoothness and the look of the system areas on iOS/Android remain unverified: need checking in the family's phone preview.

# Fairy-tale Sphere effects — 28 Nov 2026
- [x] Drifting stardust layers, spectral crystal limb, soft shafts from the core, wide breathing haze around the ball, light and dust drawn toward a finger or cursor, and a few rarely flaring stars across the screen background.
- [x] Phone and desktop screens rendered without shader or runtime errors; backdrop colour unchanged away from the ball.
- [ ] Physical phone smoothness and the finger response remain unverified: need checking in the family's phone preview.

# Aurora Sphere — 28 Nov 2026
- [x] Replace pointed petals with flowing northern-light curtains in brand hues; add sparse, independently twinkling stars inside the existing glass sphere.
- [x] Eight shader states and mobile/desktop rendering verified: round glass silhouette, aurora and stars visible, motion detected, no shader/runtime errors; nine Sphere regressions passed.
- [ ] Physical phone smoothness remains unverified: needs checking in the family's phone preview.

# Sharper glass Sphere — 28 Nov 2026
- [x] Crisp glass limb of uneven thickness, sharp highlight, darker smoked body, smaller core, tighter silk petals with gradients along and across; indigo token joins the palette.
- [ ] Not verified on a real phone GPU: motion smoothness and brightness.

# Glass-ball Sphere — 28 Nov 2026
- [x] Replace ribbons, lines and orbits with a volumetric glass ball: contour-free petals, depth wash, white core, fresnel rim; all states kept.
- [ ] Not verified on a real phone GPU: motion smoothness and brightness.

# Abstract ribbon Sphere — 28 Nov 2026
- [x] Replace the ball with overlapping translucent ribbons, flowing wave lines, tilted orbits, a luminous core and a faint living membrane in the brand hues; each state reshapes size, openness, speed and colour. Voice and audio behaviour untouched.
- [x] Resting, listening, thinking, speaking, story and sleep rendered on a 402x725 phone screen without runtime errors; real motion on a phone was not watched.

# Sphere redesign, first step — 28 Nov 2026
- [x] Refresh the full-screen Sphere with luminous flowing petals and distinct listening/thinking/speech/story/sleep motion; preserve voice and audio behavior.
- [x] Move the borderless parent pill below the Sphere, retain cancellable two-second hold and add supported completion haptics.
- [x] Slightly enlarge status pills with the same faint control surface; preserve crossfades and text-wave effects.
- [x] Desktop/mobile and reduced-motion rendering, cancelled hold and authenticated owner parent navigation verified without runtime errors or overflow. State visuals checked in an isolated renderer probe without speech generation or account writes; physical vibration depends on device support and was not checked on a phone.

# Maximum current-stack voice improvements — 28 Nov 2026
- [x] Reduce complete-sentence coalescing from 380 to 180ms, short-opener hold from 700 to 420ms and semantic scheduling from 300 to 180ms; unfinished speech stays unsaid. The current Live contract exposes no input VAD configuration, and Worker fetch owns connection pooling: no unsupported VAD/HTTP2 settings added.
- [x] Stream one writing pass, synthesize the first scene when the next heading closes it, deliver an owner-signed recording, then promote playback to the saved story without replaying the opening. Preserve durable claims and await paid work.
- [x] Preserve Alexander/good/0.93 across modes; add bounded direct-speech entrances and conservative pronunciation, reduce room reflections and use slower peak-compressor attack. No guessed character ages, unsupported per-span speeds or stored-audio regeneration.
- [x] Add 51 effect kinds (97 recordings) and nine surrounding loops: catalog now 116 kinds and 16 surroundings. All 106 additions decoded successfully in the authenticated browser; provenance is retained.
- [x] Add original mystery/adventure music, 2.8-second transitions and scene moods from the existing metadata call; calm/resolution keep the familiar bed. A new resolution-music render was refused, not retried.
- [x] 290 regressions passed, then 69 affected tests passed including a new opening-promotion test; current build OK. Authenticated mobile/desktop Sphere rendered without errors; every new sound decoded and musical switches ran without runtime errors.
- [ ] Full live call, exact end-to-end latency and subjective family-phone acceptance remain unverified: the synthetic-microphone browser attempt never reached listening. No 18-second story-start or 1.5-second reply guarantee.

# Whole-thought dialogue turns — approved
- [x] Every Sphere reply is one connected thought ending in a question, choice or invitation; short answers are complete turns; one concrete image at a time, no renaming of named objects, no empty «О,» openers (also stripped before speech).
- [x] Microphone stays closed while the Sphere speaks (+350ms, 45s limit); a 4.5s unanswered caller turn gets one nudge; sentence batching widened to 380ms and separately synthesized sentences get a 0.3s breathing pause.
- [x] 209 tests, lint and typecheck pass.
- [ ] Not verified in a live call: needs listening on the family's phone. The child can no longer interrupt the Sphere by voice mid-reply.

# Organic handoff and continuous Alexander delivery — approved
- [x] Remove spoken template fallback and rigid word-count/theme-keyword gates; retain safety validation and durable consent/direction, including empty speech. Invalid handoffs yield music, never stock phrases or a repeated paid call; 1600-character safety bound and 90-second final guard remain.
- [x] Use Alexander/good/0.93 and identical bounded 320/450/600ms pauses across new dialogue, bridge and story; add conservative 140ms clause pauses, close hesitant ellipses for TTS and filter humming. Saved prose/audio remain unchanged.
- [x] Begin preloaded music on server-verified consent, use a 450ms attack and speech ducking through handoff/wait/story, cancel on withdrawn consent and remove prerecorded waiting speech from the active Sphere flow.
- [x] 223 regression tests pass; changed-code lint has zero errors and three existing component warnings, preview build OK. Authenticated family journal/Sphere render on mobile and desktop without runtime errors. Actual new Yandex sample dialogue (6.3s), bridge (14.2s), wait and story excerpt (26.8s) complete through one clock and one continuous music bed; measured nonzero background before speech and through waiting/story. No account writes or stored-story regeneration.
- [ ] Full live microphone-to-new-story call and perceived intonation/loudness acceptance on the family's phone remain unverified; the browser check used real audio samples, not a live call or complete generated story.

# Unified dialogue and story audio — approved
- [x] Share one gesture-unlocked clock and speech bus across conversation, microphone metering, thinking and narration; keep ambience on a separate bus and clean up only owned sources/leases. The unmounted legacy greeting hook is unchanged.
- [x] Retain common decoded speech normalization, add gentle shared peak compression, stop microphone/peer tracks before requesting playback mode where supported and resume the retained clock; never force phone volume or claim the hardware cause is proven.
- [x] All 218 tests pass; changed-code lint has zero errors and four existing narration-hook warnings; preview build OK. Authenticated mobile journal and Sphere reload without errors/overflow. Real previously recorded Yandex dialogue, one thinking cue and a 30-second adventure sample finish through one 44.1kHz context; stopping dialogue/thinking/ambience does not close narration, and the last release closes once. This is a saved-sample transition probe, not a full live microphone call or a complete story; no paid regeneration or account writes.
- [ ] Family-phone loudness, speaker route and perceived timbre acceptance require the family's device.

# Whole-phrase Alexander delivery — approved
- [x] Remove unfinished timeout speech, coalesce complete sentences over 220ms and prefetch at most two ordered synthesis requests; preserve interruption and unknown-outcome protection. A provider tail without closing punctuation remains unsaid rather than being guessed from silence.
- [x] Direct new speech with bounded 250/320/450ms sentence pauses and 600/750ms paragraph pauses, conservative ё and stress hints, and connected conversational wording. Alexander/good remains the only voice: dialogue 0.99, adventure 0.93, final two scenes 0.88. No deletion/repunctuation of author attribution and no guessing все/замок/стоит/воды; saved prose/audio and prerecorded thinking clips unchanged.
- [x] All 213 tests pass, changed-code lint and preview build OK. Real Yandex queue produced two complete ordered dialogue recordings; authenticated browser playback ended naturally in 12.1s with zero added scheduling gap. Actual adventure (30.0s) and settling (16.3s) samples decoded and finished naturally; journal survived reload with no runtime errors or account writes. These are neutral audio samples, not a newly generated story or a live microphone conversation.
- [ ] Subjective warmth, all context-sensitive stresses and complete phone conversation acceptance require listening on the family's device. No ear-based 10/10 assessment or guarantee of error-free pronunciation; short samples do not establish universally gapless live calls.

# Theme continuity and varied emergency openings — approved
- [x] Preserve accepted multi-turn proposals across bounded clarification turns and provider deltas, including late acknowledgements; direct requests override, refused/superseded branches never become consent.
- [x] Add 72 distinct emergency images across 12 themes plus neutral scenery; use active Cloud interests despite empty legacy profile fields, rank against recent plots and rotate images across recent calls without extra model calls.
- [x] Strengthen same-pass directions against repeating the last territory, missing-object plot or perpetual repairs; preserve explicit continuations, causal optional returns and all stored stories/audio.
- [x] Exact saved family dialogue reproduced in authenticated browser: mechanism proposal survives “Оживает и что” and “Давай”, then selects a mechanism-related opening rather than a boat. Current active interests read correctly, envelope round-trip passes, journal remains readable, no runtime errors or writes. Regression suite and changed-code lint pass.
- [ ] New-story literary variety acceptance needs future child feedback; no paid story/audio generation purchased in this change, so new prose diversity is instructed rather than proven.

# Understandable adventures and causal magic — approved
- [x] Replace contradictory literary directions with a clear everyday entry, introduced companions, adult whereabouts, tangible magic and necessary scene transitions; retain child initiative, age calibration and optional universe returns. Remove formerly encouraged personified shadows/roads and retain flexible events rather than a mandatory portal/timer template.
- [x] Ground sound direction in audible physical events; reject silent glow/trace chimes with four concrete regression cases. Alexander, stored prose/audio and model-call counts are unchanged.
- [x] 185 tests pass, changed-code lint/format clean. A real isolated eight-year-old profile generated and saved one seven-scene story in 50s; full prose read back in the parent UI after reload with no runtime errors. The sample still invented a family-linked neighbor/grandmother, changed magic functions and contradicted exit order. Strengthen the final same-pass filter from these observations without rewriting or purchasing a second sample; this does not establish literary success or 10/10.
- [ ] Literary acceptance of the final filter: requires a new story and child feedback; the only paid sample preceded this last correction and failed comprehension/reality criteria. Phone voice acceptance remains unchanged; no new audio was generated in this check.

# Strict personal-reality boundaries — approved
- [x] Strengthen the same-pass writing instructions: explicit evidence for ownership, relatives, habits and past experiences; interests, fictional requests and canonical artifacts never prove household biography. Unknown or deleted details remain unconfirmed; new adventure objects have an explicit fictional origin. Keep child agency, mystery and magic, with no extra model calls or changes to saved stories/audio.
- [x] Regression cases cover invented flashlight/habit, dog absence, scooter ownership, interests/fiction separation and deleted profile evidence; all 181 tests pass. No paid story regeneration or new listening assessment; effectiveness of the strengthened writing instructions still requires a future story sample.

# Engaging ages 7–10 stories and expressive Alexander — approved
- [x] Strengthen age-aware literary direction: primarily 7–10, actual age preserved, child-led mysteries, earned reversals, causal magic, humor and a completed calm bedtime ending without extra generation passes. Actual sample still exposed invented habits, inline editing, a rude companion phrase and a weak light/timeout inference; strengthen the same-pass final editorial filter without regenerating stored prose.
- [x] Keep only Alexander with provider-accepted good role; dialogue 0.96, adventure 0.92, last two scenes 0.89. TTS-only internal 350/450ms pauses have a 2000ms scene budget and no added scene-edge gaps; old recordings and paid-outcome protection remain unchanged. Existing thinking clips retain their previously recorded Alexander delivery.
- [x] 176 tests pass, changed-file lint/format clean and current build OK. Independent actual microphone peer received new Alexander greeting/replies and confirmed the lost-lighthouse-shadow request, including handoff recording and final usage. Authenticated new prose saved in 52.9s; UI preparation including all speech took 76.8s. The 430-second playback observation window expired before natural completion; a fresh browser resumed the remaining audio and reached natural sleep with no runtime errors, and full journal text survived reload. This is not proof of uninterrupted entire playback or subjective 10/10; the final editorial filter was not tested with another paid generation.
- [ ] Child enjoyment and phone acoustic acceptance: requires listening and feedback on the family's device; one generated sample cannot establish consistent 10/10 stories or vocal warmth.

# Uninterrupted narration, audible thinking and voice balance — approved
- [x] Reproduce scene-boundary cancellation and fix story-scoped prefetch; download all scenes before decoded narration, retain durable claims and recover already-uploaded files without replaying unknown paid requests.
- [x] Strengthen shared peak-limited speech level and music ducking; use Alexander for new Yandex dialogue/narration and close microphone/WebRTC media before narration while retaining the final control drain. LUFS -16 was a normalization target, not attenuation; do not cite it as the cause of the old quiet sound.
- [x] Add six varied prerecorded thinking phrases after the handoff, at eight-second intervals without overlap or plot promises; finish the active phrase before the first scene. Existing recordings are not regenerated.
- [x] 165 regression tests pass; current build OK. An isolated authenticated account completed actual dialogue, consent, story creation (52.3 seconds server work), seven saved recordings and 418.3 seconds of narration through natural sleep with no runtime errors; journal survived reload. Sandbox Chromium needed an independent aiortc media bridge, so this is not proof of phone microphone/speaker behavior. Actual sample: reality alignment 9/10, dialogue 7/10, prose 7/10; sensory detail and a thematic opening work, but adult-led action, weakly explained magic and uneven time progression prevent a higher literary score. Timbre cannot be rated by ear in the headless sandbox.
- [ ] Family phone acoustic acceptance: requires the family's device; web code cannot force hardware volume or guarantee its audio route.

# Reality-aligned living stories and theme-linked handoffs — approved
- [x] Separate real-life constraints, interests, current choice, recent-story variety and optional canonical archive without losing memory or rewriting saved prose; preserve exact cited caller fact/interest evidence.
- [x] Make conversation directions optional, respond naturally to refusals and preserve direct-request consent and transcript-only facts. A later direct request supersedes an earlier topic refusal even without provider punctuation; later cancellation still wins.
- [x] Persist one server-created versioned consent/brief envelope in the existing private request text, with grounded thematic handoff and original caller words; Storycraft reads it without a new model call or client-provided context. Close failed Responses tool pairs so a subsequent legitimate request is not rejected.
- [x] Consolidate literary instructions around child-led causal action, tangible magic, broader worlds and varied soft endings; preserve voices, models and audio transport. Actual sample exposed an invented toy-building habit, English filler and unsafe mechanical action; strengthen within-answer reality/language/safety checks without regenerating paid prose.
- [x] 158 regression tests pass; changed-file lint and current build OK. Real authenticated independent microphone peer persisted refusal plus lighthouse consent and delivered trusted handoff audio; the actual new story was prepared in 47.3s (UI readiness 50.6s), entered narration mode and persisted in the journal after reload. The family account was untouched. Voice and story UI were verified separately, not a continuous phone call; no series of extra paid stories purchased.
- [ ] Family-device listening and multi-story literary acceptance: requires the family's phone and reading/listening feedback. One real sample is not proof of consistent literary quality; the final strengthened prose checks have not purchased another generation. Live still sometimes adds an introductory phrase despite instructions; do not promise verbatim voice or zero wait.

# Balanced narration, early audio preparation and semantic effects — approved
- [x] Match decoded dialogue/narration active-speech energy with a shared peak-limited policy, without replaying recordings; lower speech-time music to 0.08, hold ducking and reduce voice-band masking.
- [x] Prepare all remaining scenes through bounded awaited authenticated requests immediately, decode two ahead and schedule joins on the audio clock; read back competing claims and never retry unknown paid outcomes.
- [x] Expand to twenty recorded/foley effect kinds; extract exact prose anchors within the existing metadata call and persist optional scene JSON without altering prose or adding model calls. Old scenes retain text-matching fallback.
- [x] 130 tests pass. Authenticated actual seven-scene saved recording completed (~8 minutes), pause/resume retained position and every scene boundary stayed playing with zero added scheduling gap; no new generation or owner journal writes. All twenty effects fetched, decoded and measured nonzero. Current build OK. All content-route metadata inspected.
- [ ] Family phone listening and acceptance of new-story semantic cues: actual phone loudness/warmth and future generated sound placement require listening on the family's device. New sound extraction/persistence is covered by tests, not a newly purchased story; the full playback check used existing saved narration in an isolated UI probe.

# Yandex signature voice and repaired sound — approved
- [x] Use configured Yandex SpeechKit credentials for filipp in new narration and trusted live replies, retaining authenticated transcripts, delegation and unknown-outcome protection. Enable documented long-text segmentation; the default 250-character limit failed actual handoff/scene tests before correction.
- [x] Remove oscillator ambience and narration media-source routing; restore full voice level, add original Lyria music and CC0 recorded effects, and preload/decode/schedule the next scene on the same audio clock. Keep old recordings unchanged.
- [x] Add a variable prose epilogue for new stories and full-level final words with a separate 2.8-second music tail.
- [x] 111 tests pass; latest build OK; changed-code lint has no errors and four hook warnings. Independent real voice channel delivered Yandex replies and a 30.168-second complete handoff with durable consent and final usage. In the temporary account, actual new story generation took 50.8s (first audio 4.4s), Yandex narration played through the Sphere, pause worked, and journal story survived reload. The owner's journal remained unchanged. Music output had measurable nonzero RMS, pause was silent, stop closed audio, and mobile showed no overflow/runtime errors.
- [ ] Family phone listening and uninterrupted whole-story acceptance: the browser sandbox still could not initialize its microphone peer; the independent real peer verified conversation, while UI verified the generated narration separately. Full multi-scene listening, perceived accent/warmth and final ritual require the child's actual phone; do not promise 10/10 or universally zero gaps.

# Signature male voice and immersive Sphere audio — approved
- [x] Use ash for new dialogue and narration, with shared Russian storyteller delivery and 0.92 narration speed; keep existing paid recordings unchanged.
- [x] Add quiet mood ambience, speech-aware ducking, sparse text-grounded approximate event sounds and soft Sphere reactions without modifying saved prose or adding model calls.
- [x] 101 tests pass, changed-file lint has no errors (three existing warnings), current build OK. Authenticated desktop/mobile/reduced-motion Sphere and parent-lock navigation checked. Real ash test clip advanced 6.4s; AudioDirector click, music duck/release, silence and closed context verified. Isolated actual soundscape hook + renderer probe confirmed event pulse, pause silence and exit cleanup without runtime errors. This probe is not a real story handoff.
- [ ] Authentic dialogue-to-new-story verification blocked: sandbox peer first gathered zero candidates; loopback flag fixed gathering, but remote media never connected within the existing 12-second grace. Gateway returned the remote track; no audible exchange, delegation or story save occurred. No production transport/timer change, fake heartbeat or paid automatic retry was introduced. Retest on a working media network and phone remains required.
- [ ] Family listening acceptance: judge Russian accent, emotional warmth and perceived voice continuity on the child's phone; shared voice IDs cannot guarantee identical delivery across two models.

# Varied conversation and living stories — approved
- [x] Vary opening topics using actual prior Sphere questions; learn new facts/interests without repeating known questions or inventing biography.
- [x] Add relevant, truthful curiosity hooks and responsive short dialogue; direct story requests bypass the questions in policy and retain tested server consent checks.
- [x] Replace fixed handoff with model-provided 45–70-word fairy-tale speech and varied fallback in the existing delegation, without extra paid calls; raise client guard so 15–25-second speech is not cut at 12 seconds.
- [x] Refine Storycraft around the parent's examples: everyday anchor, child-led experiments, tactile causal magic, humor and a warm varied ending. Keep existing prose/metadata models and single-pass preparation.
- [x] 91 tests pass, changed-file lint has no errors, current build OK. Two independent authenticated voice exchanges used different opening questions and durable handoffs; actual audio and independent transcription confirm the second full preface. Two saved stories played and were read back in the journal after reload (65.7s and 60.3s preparation).
- [ ] Family/device acceptance: assess story warmth, greeting-to-story continuity and remaining improvised pre-handoff phrases on a phone. Live still sometimes paraphrases or starts speaking before delegation despite explicit instructions; do not promise verbatim voice or a zero pause. The final direct-request probe was interrupted by dev reload during verification, not accepted as a passing result. Sample stories exposed moralizing/family inventions; final instructions strengthened without rewriting saved prose. Device and subjective literary feedback require the family.

# Faster, reliable Sphere stories — approved
- [x] Accept complete 6–8-scene prose with a 750–1250-word tolerance; accepted drafts are never expanded. Keep one exceptional full-draft editorial repair only for out-of-range delivered prose.
- [x] Verify workspace-eligible Gemini 3.1 Flash Lite for story metadata only; keep Sonnet and the signature voice. Ground extracted references in known IDs/text rather than reject valid prose over invented optional links.
- [x] Start preparation during the greeting; retained server transcript persistence precedes the confirmed request. Repeated events, cancellation and non-overlapping voices are tested.
- [x] Prepare first-scene audio alongside metadata; service-only transactional save attaches its ready/error/unknown outcome to the world. Private storage, per-account locks and no ambiguous paid retries are retained.
- [x] Verify authenticated generation, journal read-back, playback, mobile reload/resume/pause and cleanup on an isolated account; 80 tests pass, changed-file lint has no errors and current build is OK.

Measured successful new request: prose 48.8s, metadata 1.8s overlapping first audio 9.1s, save 0.4s; full server work 58.5s, UI story readiness 60.7s and real audio advancing. No routine editorial pass. The earlier failed user attempt spent 105s on two prose passes, plus its greeting. One sample is not a guaranteed latency or a verified 20–25s target. New early handoff is covered by state/concurrency tests; live phone greeting/microphone quality remains the owner-device acceptance task below. User data was not changed. Test account, dependent request references and recordings were removed.

# Replika-dark application refresh — approved
- [x] Replace registration presentation and Lovable sign-in; add two-step child introduction.
- [x] Add editable knowledge bottom sheet with child facts/interests and canonical universe tags; persist parent commands and voice/world additions safely.
- [x] Add account settings bottom sheet, unify chat styling, scroll fades, command composer and collapsible stories.
- [x] Refresh Sphere surroundings/status/parent-lock glow without changing its renderer or voice behavior.
- [x] Delete the explicitly requested old app account and its private data/storage, without permitting legacy reimport.
- [x] Verify actual authenticated introduction, tag CRUD, commands, reload, isolation and mobile/desktop; run tests.

Verification: 68 tests pass. Real account-scoped introduction, six model-backed commands, tag add/edit/delete and reload, empty-account separation, story expand/collapse without media, continuous lock hold/cancellation, mobile/desktop rendering and sign-out denial verified. The requested old account has zero auth, profile, story, voice, message and owned recording rows. No new stories/narration generated; new voice-memory extraction is covered by rule/claim tests, not a new phone conversation. Existing family/device acceptance remains below.

# Story ending and sleep — limited delivery
- [x] Gently soften and slow only the final narration; preserve every word and existing saved audio.
- [x] On natural completion, turn off the microphone and enter a dim, slowly pulsing sleeping state; touch wakes the Sphere. No timers, summaries, memory moderation or publishing.
- [x] All 50 tests pass; final-scene envelope, pause/resume and completed versus paused lifecycle checked. Signed-in mobile/desktop/reduced-motion playback checks use the account's real story plus the existing welcome recording, with narration retrieval and position writes isolated to avoid paid generation or changing the parent's journal. Web Audio gain, slow playback, natural end, zero microphone acquisition, dim nonblank WebGL and no errors/overflow verified. This account has no saved story audio, so a real full-story/device listening acceptance remains unverified; no new story or audio generated.

# Unified parent journal — approved simplification
- [x] Combine parent chat, both sides of voice conversations and story lifecycle into one private chronological journal; provider-only voice transcripts remain separate from caller memory.
- [x] Render three named authors and plain full-text Sphere stories with exact inline memory highlights; never reconstruct missing historical Sphere speech.
- [x] Replace extra story/world navigation with a compact child-profile dialog; retain old URLs as authenticated redirects.
- [x] Verify 41 passing tests, existing user story text without media, profile save/reload, real parent correction/answer, distinct-account history, signed-out denial, and mobile/desktop. Independent WebRTC exchange persisted both speakers as three complete turns; phone microphone/speaker acceptance remains the existing device-only task below. No user world reset or new story generation.

# UI refresh
- [x] Refresh shared design and home; remove duplicate settings and universe blocks.
- [x] Full-screen draggable, zoomable expanding universe map; remove recent adventures.
- [x] Illustrated characters and artifacts with audio; hide speech style and genres.
- [x] Verify mobile, desktop, navigation, map and audio controls (speech requests checked; audible output unavailable in headless browser).

# Cloud foundation
- [x] Account sign-in, registration, password recovery and sign-out implemented; providers enabled, email confirmation preserved.
- [x] Private world storage and one-time import of the existing browser universe implemented.
- [x] Authenticated generation with atomic saves and server-enforced 18-hour limit implemented.
- [x] Authenticated reset and profile persistence verified after reload.

# Personalized storyteller
- [x] Atomic owner-only fresh start, preserving child and voice profiles; reset this account.
- [x] Claude Sonnet 5 prose-first generation, personalized plots, organic continuity, strict length and metadata validation.
- [x] Rule tests pass; rejected drafts do not consume cooldown.
- [x] First new story passed strict word-count validation, saved and opened through the authenticated UI; no browser errors. Subjective delight requires the family's reading feedback.

# Story pacing and profile refinement
- [x] Refine profile fields and examples while preserving existing personal details.
- [x] Improve pacing, native personalization and explicit magical-world connections; eliminate automatic map links and padded scenes. Literary outcome awaits the user's next generation.
- [x] Temporarily disable story cooldown in the app and database; keep concurrent-generation protection.
- [x] Fifteen rule/routing tests pass; authenticated settings save and read back, examples work, creation button available, mobile checked with no runtime errors. No reset or story generation performed.

# Voice-first Sphere — approved first delivery
- [x] Create an ultra-dark single-screen Sphere with a muted abstract background and soft transitions.
- [x] Implement resting, thinking, speaking and microphone-reactive listening states using a real prerecorded greeting; raw microphone audio is not stored and no model dialogue is simulated.
- [x] Add two-second continuous parent-lock hold with gentle enlargement and preserve access to existing authenticated account tools.
- [x] Verify gesture cancellation, real greeting playback, microphone start/stop, mobile/desktop rendering and reduced motion on a temporary signed-in account; 17 tests pass. No user world reset or new story generation.

# Later approved stages — separate deliveries
- [x] Connect Live SDK voice conversation with account-scoped caller context and one signature voice; preserve the single Sphere screen. Caller text is stored separately and exposed in the parent chat; parent corrections and full caller sources reach future Storycraft calls.
- [x] Verify real 64-second WebRTC exchange and delegated memory response using an independent test peer, caller text after parent-page reload, parent correction response, mobile/desktop rendering, Stop during startup, second-account isolation and signed-out denial; 27 tests and changed-file lint pass, current build OK. No user world reset or story generation.
- [ ] Family/device acceptance: browser microphone-to-speaker conversation and voice quality on the published app. Sandbox Chromium produces no ICE candidates, so real browser audio is unverified despite independently verified voice transport; published/device access requires the owner's deployment and microphone.
- [x] Conversation-to-story delivery implemented below.

# Sphere conversation-to-story delivery
- [x] Add confirmed, account-scoped, deduplicated voice-to-Storycraft handoff; retain full real-life and world context.
- [x] Save scene narration privately using the Sphere's signature voice; play, pause, resume and finish on the same screen.
- [x] Restore saved narration through the archive and restore interrupted Sphere playback without creating a second story.
- [x] Independent real voice handoff, actual 1170-word/seven-scene story and all seven saved audio scenes verified; pause/resume, reload, cancelled/complete long hold, archive replay, mobile/desktop, second-account isolation and signed-out denial pass. 33 tests pass; changed-file lint has no errors, four hook warnings. Browser microphone transport remains the existing sandbox limitation. No user account stories changed.
- [ ] Real-family device listening remains an owner/device acceptance check: publish and listen on a phone; subjective voice quality and end-to-end phone microphone transport cannot be supplied by sandbox testing.

# Parent model chat
- [x] Confirm one continuous parent conversation with day separators.
- [x] Confirm account-based Cloud storage before creating chat storage or layout.
- [x] Replace temporary access sheet with authenticated dark parent chat; preserve existing account tools.
- [x] Stream real model answers, save account history, and make dated parent statements available to Storycraft without promoting assistant guesses to child facts.
- [x] Verify real answers, recall after reload, second-account isolation, signed-out denial, manual failure recovery, cancellation, mobile/desktop and preserved settings; 23 tests pass and current build is OK. Changed-file lint has no errors; full lint retains pre-existing formatting errors. No user story generation or world reset.

# Simplification: no fairy-tale universe memory
- [x] Stop extracting, storing and reusing fictional heroes, places and items; stories are self-contained and only recent summaries are used to avoid repetition.
- [x] Split parent memory into separate Facts and Interests tabs; remove universe tags and commands.
- [x] Replace the story-linked bridge with a soft preparation plus varied spoken reminders while the story is written.
- [x] Rewrite story rules: any confirmed relative (none by default), gradual real-life opening, tangible magic; remove child-specific examples from all prompts.
- [x] Remove standalone "угу/мгм" backchannels from speech.
- [ ] Owner listening check on a phone: reminders timing and a fresh story.

# Tactile magic and no false listening pause
- [x] Storycraft: hero starts magic by hand, real materials only, magic returns in the decisive scene; plan gains a seventh line. Control tale checked.
- [x] Dialogue: hold short opening statements, mark handover per spoken piece, wait for the rest of a reply before listening.
- [ ] Owner listening check on a phone: pause after short Sphere phrases and a fresh story.

# Living dialogue and reliable semantic handoff — current request
- [x] Replace keyword consent and offer adoption with one semantic, transcript-grounded relay decision; exact caller evidence and referenced provider offer turns are checked, durable requests deduplicate writes.
- [x] Remove scripted reply/turn quotas and the old offer counter; retain easy questions, honest callbacks, contextual memory and interest-led crossovers.
- [x] Lock microphone through preparation even beyond the speech guard; write under bridge speech, duck continuous music for reminders, drain the current line into narration, skip failed reminders without paid retry.
- [x] Regression verification: 268 tests pass; real delegated model correctly distinguishes 8/8 varied requests, acceptances, ordinary yes, questions, quotes and refusals (0.7–1.9s in this sample). Authenticated mobile Sphere renders without errors or overflow; changed-code lint has no errors (three pre-existing hook warnings).
- [ ] Full live browser/device dialogue → bridge → new spoken story: blocked by sandbox Chromium WebRTC producing zero ICE candidates. Actual microphone capture succeeds but network gathering never completes; no family story was generated or changed by the check. Final phone listening/transport acceptance remains an owner-device check, not a guaranteed 10/10 result.

# Episodic context and lasting knowledge — current request
- [x] Separate semantic knowledgeTags/contextNotes in one extraction; preserve original caller evidence and reject unsupported titles without quote fallback.
- [x] Store context on the existing owner-scoped session; read it for callbacks with legacy compatibility, never as interests.
- [x] 280 regression tests pass; six real semantic cases pass, actual capture/atomic persistence/owner readback and same-evening interests pass; «Будущее» appears in the knowledge sheet after reload while the film-viewing event stays only in journal/context. Existing family tags untouched. Live microphone conversation not repeated for this memory-only change.

# Redesign step 2b — journal polish (current request)
- [x] Journal data and route warm up during the lock hold; history reads run in parallel; only the latest 40 entries render, earlier ones join on scroll with position kept.
- [x] Sheet enter/leave spring, pull-down dismiss, header capsule + round settings/close, sticky day tag, bubble-less Sphere messages, right-side child/parent bubbles with names inside, one font and size.
- [ ] Owner-device acceptance: opening speed, iOS keyboard behaviour and haptics on a real phone (sandbox renders the Sphere in software, so timings here are not representative).
- [x] Redesign steps 3–5 are implemented above; introduction verification is tracked in Step 5b.


# Clear, picturable evening after «Длинные руки Ноля» — current request
- [x] Dialogue: news greeting is its own reply; whole, self-explanatory opening event; direct answers to the child's questions; forks as a friend's question.
- [x] Road: seven told paragraphs (35–45 words) covering the author's wait; line limit raised to `WAITING_LINE_CHARS`. One synthetic check: 7 paragraphs, 261 words.
- [x] Tale: goal clear in one phrase, nameable places and things, companion separate from the wonder, comic manner instead of a verbal tic, a surprising wonder property.
- [x] 376 tests pass.
- [ ] Owner listening check with Anton: a real evening on the phone (dialogue and written tale were not re-run live).

# Final concept: two-step prologue → bridge → tale — current request
- [x] Evening vector only from the child's own interests; a neighbouring world is branch B of the first fork.
- [x] Dialogue in two steps: event with two branches, then real equipment for the task; that answer starts the tale.
- [x] Orchestrator builds the physical exit and the road; equipment works on the road and in the tale with real properties.
- [x] Memory wording follows the new fork and equipment question. 377 tests pass; one synthetic check: branch choice continues, equipment answer starts a seven-paragraph road.
- [ ] Owner listening check with Anton: a real evening on the phone (live dialogue and a written tale were not run).

- [x] Evening 3 judged (arbiter: talk 6/5, road 3/2, tale 4/4). Owner's decision, 6 Dec 2026: rebuild the path from the wanted result backwards. Shipped: talk «hook → live response → one real thing»; threshold and a three-paragraph road with the companion and the first proof of the wonder; the child's thing is the tale's only wonder; forks, helpers, skills and the rotating starting place removed.
- [x] Evening 4 judged (arbiter: talk 4/3, road 4/4, tale 4/5; owner 4/4, 4/2, 6/3): tale started without consent, the named screwdriver became a pencil.
- [x] Rebuilt after evening 4: consent gate (thing → invitation → yes), `heroThing` contract, opening «Представь… и вдруг…» with a third-person road, universal threshold, openly magical land, domino obstacles solved by wit, clear easy way home; judges no longer see scene headings.
- [x] Evening 5 run and judged (arbiter: talk 5/3, road 3/3, tale 3/4; owner 5/3, 3/3, 4/3).
- [x] Rebuilt after evening 5 (owner's go-ahead, 6 Dec 2026): talk without the thing question (short hooks, response to his words, invitation about what lit him up, length follows the child); wonder card `wonder` decided before the road and shared with the author; the find is the only magic and the keepsake; slow mystery before the threshold; real varied start place; family warmth at start and haven; no real names for fairy beings; varied obstacles with one honest shortfall of the wonder. Judges and Editor briefs follow. 362 tests pass.
- [x] Evening 6 run and judged (arbiter: talk 6/4, road 4/4, tale 3/4).
- [x] «Pixar minimal» experiment (owner, 6 Dec 2026): talk, transition and tale on minimal instructions without bans; step notes removed.
- [ ] Evening 7 on the minimal path: judged run, then the owner's own reading and the decision whether to keep it.


# Clean vector (v7) — current request
- [x] Audit of prompts, data and architecture; clean variant built as a copy outside the repo (`/tmp/loop/v7`): one author for the whole tale on the bare story spine, orchestrator decides consent and speaks a lead-in only, `rule` / plot-shape queue removed, personalization kept (`reality` with facts and interests). 393 tests and typecheck pass in the copy.
- [x] Verbatim before/after: `evenings/loop/v7-proposal.md`; full diff: `evenings/loop/v7/changes.diff`.
- [x] Evening 17 on the variant: not passed (child 8/6, 7/5, 2/5; screenwriter 7/5, 6/4, 5/5; arbiter 6/4, 3/3, 2/4); first scene in 11 s. Report `evenings/vecher-17.md`.
- [ ] Owner's decision on the texts and on what sounds while the tale is written; only then apply to `src`.


# Owner’s verbatim author prompt — Evening 19 (8 Dec 2026)
- [x] Restore v7 in an isolated test copy and replace only the author prompt with the owner’s exact 08:53 UTC text (v8); production unchanged.
- [x] Offline checks: 393 tests pass and typecheck passes in the copy.
- [x] Started exactly one authorized vecher-19 with unchanged readers, models, series memory and calm lead-in (background task bgexec_17j10j4dhs9gfsxh24fnesbeqb).
- [x] Read completed vecher-19: «Фонарик с зелёным огоньком», four child turns, first scene 6.2s, full prose 21.9s; child 9/7, 7/6, 3/5; screenwriter 8/6, 8/5, 5/6; arbiter 7/5, 3/4, 3/4. Full transcript and reviews saved; no new run or production changes.


# Clean vector in production (8 Dec 2026)
- [x] Owner's author prompt with the agreed `reality` line, one author for the whole tale and the calm lead-in applied to `src`; 393 tests pass.
- [ ] Owner reads the text of a real evening; pinpoint prompt edits only if he asks. No bench or judge runs.
