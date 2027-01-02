<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Saved evening evaluation exports use the offline `scripts/experiments/export-evening-eval.mjs` adapter, with exclusive output creation and no model calls. Why: reports must retain failed outcomes without purchasing another run.
- Current story-intent output omits the retired wonder object; local validation accepts it optionally for compatibility. Why: strict provider schemas require every listed property, so optional local validation alone would still force empty model output.
- Current story-intent output requests only the handoff, not backup waiting lines; local validation defaults absent waiting to an empty array and still reads legacy requests. Why: one approved paragraph leads into the tale, with music covering any remaining wait without filler speech.
- `storyWritingContext` always passes the brief's handoff and waiting lines as `spokenBridge`: a lead-in already spoken, which the author does not repeat and does not treat as the tale's opening. Why: the tale, opening included, belongs to the author.
- Cloud tables own private universe state; the browser store is a presentation cache only. Protected pages share the authenticated layout and query loader so account data never renders before authentication.
- Story generation reads only confirmed real-life knowledge, the current consented choice via `storyWritingContext`; stories are self-contained and no fictional entities are extracted, stored or fed back. `storagePayload` sends only the new story with empty retired entity keys; a save never rewrites older stories or entity rows. Database advisory locks serialize per-account jobs. Why: world memory caused repeated places, heroes and invented household details.
- `cooldown.ts` defines the effective client/server cooldown duration, including temporary zero-duration mode; PostgreSQL validates the same policy and always retains per-account job serialization. Why: presentation and protected generation must agree without weakening concurrent-job protection.
- Server code never uses the service-role client: writes run as the signed-in owner via `auth.uid()`-derived SECURITY DEFINER routines and owner-prefix storage policies. Why: the VM has no service key.
- The browser store is only an in-memory cache of the signed-in account; nothing is imported from browser storage. Why: fresh registration must not inherit deleted private data.

- Story middles advance through successful «yes, but» actions that change place, scale or task; adults are only known close family, never commanders or rescuers; people and places of the child's real circles are only confirmed ones, and his real activity stays authentic. Why: repeated failures stalled the plot and indifferent strangers broke trust.
- All illustrations follow `ART_STYLE_PROMPT` in `src/lib/art.ts`; any future image generation must reuse it. Why: one consistent storybook look.
- Storycraft writes prose before extracting metadata; validated original scene text is immutable during extraction, and all canonical memory is retained until explicitly resolved. Why: formatting must not distort prose or erase continuity.
- World reset uses an authenticated owner-derived SQL transaction with the generation advisory lock and refuses running jobs. Why: reset cannot affect other accounts or race a story save.
- Child profile extensions are optional validated JSON fields preserved with legacy details and passed unchanged to storycraft. Why: richer personalization must not erase existing profiles or invent facts.
- Stream one validated writing pass; synthesize the first scene only after the next complete heading, deliver its owner-signed recording over the request stream, then promote playback to the saved story without replaying scene zero; await uploads and commit narration with the story. Why: early listening must preserve exact prose, account isolation and paid-outcome deduplication.
- Keep topic/bridge rules in child-conversation; authenticated recent dialogue is not biography. Resolve greeting dates in conversation-calendar using the validated caller time zone and server clock, keeping ambiguous dates unknown and everyday background outside the opening brief. Why: vary speech without false facts or shifted event days.
- Sphere calls run through the relay (`live-relay.server.ts`) to the Yandex Realtime voice: server-verified account identity before any provider session, caller audio forwarded and never stored, browser heartbeats answered by the relay. Persist only caller transcript sources separately from fiction; parent corrections override them. Why: voice must remember honestly without recording raw audio or leaking accounts.
- Parent long-press is a cancellable continuous gesture, not an authorization mechanism; private account tools stay behind the authenticated layout. Why: accidental-entry protection must not weaken data access controls.
- Parent navigation uses knowledge/account bottom sheets inside the protected journal; legacy content URLs redirect there. Why: preserve bookmarks without retaining separate screens.
- Keep one account-scoped parent conversation as Cloud UIMessage parts; raw streaming routes verify bearer identity and adapt Gateway events, while serializable history/actions use authenticated server functions. Why: private history must restore across devices without leaking account data or provider credentials.
- Parent input has three lifetimes: a `rule` knowledge tag (verbatim, edited in settings) reaches every call and tale; other parent messages reach only the voice for one evening (a dated event waits for its day); the author gets rules plus the accepted invitation. Why: an old one-evening idea was law for every later tale.
- Parent chat turns use owner-derived transactional locks and request deduplication; only successfully completed answers are committed, and unknown outcomes are never replayed automatically. Why: multiple tabs, cancellation and failed streams must not create duplicate model calls or false saved responses.
- Compose parent chat using AI Elements conversation, message, composer and loading primitives with semantic dark tokens. Why: proven message parts, streaming markdown and input behavior should survive visual customization.
- Sphere handoffs claim one durable request per call and reuse server-only Storycraft; private, deduplicated scene narration preserves prose and the conversation voice. Why: interrupted playback must not duplicate stories or paid audio.
- Narration uses bounded story-scoped downloads, two-scene decoding, one clock, shared leveling, separate ambience, bounded thinking, exact-file recovery and immediate call release; centralize TTS-only direction with scene/count and immutable prose/audio. Why: no stalled/overlapping speech, extra model calls or paid replay.
- Journal projection merges Cloud parent UIMessage parts, actual provider voice transcript turns and story text/lifecycle timestamps; keep caller memory separate and highlight only exact known terms. Why: show a complete history without inventing past speech or promoting fiction to facts.
- Persist onboarding and owner-scoped knowledge overrides in Cloud; parent command answers/tags commit together and voice extraction claims once. Include current edits/deletions in every model context without rewriting historical prose. Why: memory must survive devices, respect corrections and avoid duplicate actions.

- The voice relay owns semantic story intent and one durable handoff, while the live voice owns conversational speech; current-turn evidence is verified before locking capture and starting concurrent writing/bridge playback. Why: a probabilistic tool call and lexical consent gates must not compete to start the same story.
- Memory extraction returns independent lasting knowledge and episodic context in one call; dated session context keeps exact caller evidence, while unsupported tag titles are dropped, never replaced by quotes. Why: one-day events must not become story interests or biography; callbacks remain grounded without lexical classifiers.
- Expand sound kinds only alongside licensed asset pointers and a provenance manifest; extract optional scene moods with existing metadata and crossfade original musical themes on the shared ambience bus. Why: a larger library must add real coverage, not fabricated events, extra model calls or speech masking.
- Story author reasoning cannot be disabled; never give scene one to a smaller model. Why: provider rejects it; quality and parent bans suffered.
- Name stress and grammatical gender come from `src/lib/child-phonetics.ts`; stress marks are provider-only and never stored. Dialogue vectors are calibrated by the profile's age and the story audience by age and name, never a fixed age. Why: declined names were mis-stressed and prompts were tuned to one seven-year-old.
- Keep author direction in `STORYCRAFT_SYSTEM` and age-based scene ranges in `storyAudience` (`storycraft.ts`); interest rotation serves the voice's opening only, and later dialogue follows the child's chosen path with a contrasting branch in the named hook. Why: avoid conflicting briefs and a starting interest becoming the whole evening.
- One author writes the whole tale; the orchestrator decides consent and speaks the lead-in. Author input: identity, selected guards/optional facts, accepted talk and parent notes, never past tales or interests. Voice input: standalone interests and caller-only `lastTalk`, never prior greetings, dialogue or story titles. `rule` is retired. Why: prior fiction and interests primed unrelated plots.
- Prompt texts in `src` change only after the owner approves them verbatim as before/after; an evening is checked by the owner reading its text, without judge agents or variant copies unless he asks for them. Why: the bench cost more than it told (owner, 8 Dec 2026).
- Voice upgrade: `X-Forwarded-Proto` only from loopback (VM Nginx TLS).

- Route text inference through `model-provider.server.ts`: Lovable SDK in preview, explicit ProxyAPI on the VM, with native payloads, unchanged models and no automatic fallback or replay; check the authenticated catalog before deployment. Why: self-hosting must not depend on a managed Lovable credential or repurchase unknown outcomes.

- The service's own PostgreSQL data path is `src/lib/db.server.ts`: a gateway that mirrors the call shape the service uses (`from().select/update/eq/neq/gte/not/order/limit/range/maybeSingle`, `rpc()`) and sets `request.account` to the verified owner for each transaction. Why: the service runs on its own PostgreSQL and must keep the same owner-scoped routines and row security without a managed cloud client.
