# Routes

- Introduction reuses account form tokens and the shared measured `TagLabel` used by memory; keep its two-step profile/interest flow on the existing authenticated save. Why: consistent presentation without duplicating private persistence or overflow behavior.
- Custom interests use a portalled Radix Dialog with the memory composer and fade transition; interest selection changes only the tag colour, and introduction/settings share the journal edge mask. Why: trapped focus, stable selection geometry and consistent full-page editing.
- `/` shows guests the start screen and keeps the loading splash (`data-pending`) until the account is known; `/auth` (sign-in) and `/signup` share `EmailCodeAccess`, which sends one emailed code for both and maps failures through `access-messages.ts`. Why: a signed-in family must not glimpse the guest screen, and an installed app cannot receive a session from a link opened in the browser.
