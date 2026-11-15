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
- [ ] Real first-story acceptance remains unverified: two completed drafts failed the strict word-count check; targeted editorial expansion now replaces full-text revision.