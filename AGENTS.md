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
- Universe state (profile, stories, characters, locations, artifacts, memory) lives in a browser store (`src/lib/store.ts`) whose shape mirrors the planned database tables; pages render client-only (`defaultSsr: false`) to avoid hydration mismatch. Why: no backend yet; swap the store for Cloud tables later without changing UI.
- Story generation runs in `src/lib/story.functions.ts` and always receives the full world context built by `buildWorldContext`. Why: cross-story memory is the core product promise.
- The 18-hour creation limit lives only in `src/lib/cooldown.ts` (tested). Why: single source of truth for the rule.

- Universe map uses react-zoom-pan-pinch and deterministic unbounded spiral positions, never recycled anchors; new locations extend the world without moving old ones.
- Entity illustration and audio controls are shared presentation components; artifact art uses an icon-keyed atlas and narration uses the existing browser audio engine, keeping world data and generation unchanged.
- All illustrations follow `ART_STYLE_PROMPT` in `src/lib/art.ts`; any future image generation must reuse it. Why: one consistent storybook look.
