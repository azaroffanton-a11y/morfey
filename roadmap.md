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