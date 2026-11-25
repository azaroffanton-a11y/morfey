// Awaited authenticated requests own all paid work; no detached Worker tasks.
// Stop prevents new requests, but never replays an in-flight/unknown outcome.
export async function prefetchNarrationScenes(
  start: number,
  count: number,
  load: (scene: number) => Promise<unknown>,
  active: () => boolean,
  concurrency = 2,
) {
  let next = start;
  const worker = async () => {
    while (active() && next < count) {
      const scene = next++;
      try {
        await load(scene);
      } catch {
        // Keep other scenes usable; the player surfaces this cached failure on arrival.
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(0, count - start)) }, worker),
  );
}
