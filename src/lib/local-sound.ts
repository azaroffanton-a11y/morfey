// Recordings are played from this site's own /sounds folder (public/sounds), not from the
// Lovable asset route, which a self-hosted release does not have. The pointer files stay
// the catalogue; `scripts/sync-sounds.mjs` keeps the folder in step with them.
export const localSound = (pointer: { original_filename: string }) =>
  `/sounds/${pointer.original_filename}`;
