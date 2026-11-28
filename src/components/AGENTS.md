# Components

- The parent journal renders only a window of its latest entries (`journalWindow`), extends it upward on scroll with explicit scroll-position restore, and groups entries by day under sticky labels. The Sphere preloads the journal route during the lock hold, the authenticated layout reuses a recent identity check (cleared on auth change), and the journal enters and leaves as a spring sheet. Why: opening must feel instant without rendering the whole history or waiting on repeated checks.
