# Story sounds

- The sound catalog lives in `story-sounds.ts` and recordings are pointer files in `src/assets/sounds` picked up by name; cues and ambience are parsed entry by entry, quotes are snapped to the scene's exact words, and spoken lines, negations and unstated repeat counts are rejected in code. Why: one bad entry must not silence a story, and the model must not invent sounds.
