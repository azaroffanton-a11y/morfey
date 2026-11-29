# Story start and writers' room cycle, 30 November 2026

Six cached evening briefs (ages 5, 7, 9, two evenings each), production author unchanged. Two blind judges (Sonnet 5.5, GPT Terra), each batch judged with shuffled labels; several batches judged twice. Synthetic text only: no account data, speech or live call.

| Variant | Writer | Child | PO | First scene text |
| --- | ---: | ---: | ---: | ---: |
| Production author (current instruction) | 7.2–7.6 | 7.7–8.1 | 7.3–7.8 | 25–42 s (avg 31) |
| Writers' room: three designs, picker, same author | 7.4–8.1 | 8.0–8.3 | 7.1–8.4 | 30–78 s (avg 45) |
| Room with Sonnet designs | 7.3 | 7.6 | 7.1 | avg 29 s |
| Fast opening by Haiku, author continues | 6.5–6.8 | 7.0 | 5.2–6.0 | 4–5 s |

Findings
- The writers' room scored 8.1 once and 7.4 on re-judging the same texts: judge noise is about ±0.5, so no robust gain. Not shipped.
- The production author cannot run without reasoning (the provider rejects it); its shortest setting still takes 20–35 s before the first scene. The earlier "no reasoning" measurements were not what they claimed.
- A fast opening by a small model starts the tale in 5 s but breaks parent bans and the child's request in the opening and lowers every quality score. Rejected under the owner's rule that quality outranks speed.
- Invalid arms, excluded from conclusions: short Opus designs returned empty text (reasoning consumed the budget); the Sonnet opening failed to parse.

Not measured here: dialogue, memory, sound, real voice latency. Remaining lever for the wait is what the child hears during it, not a faster author.
