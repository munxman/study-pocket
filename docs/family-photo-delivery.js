'use strict';
// Optional private delivery, separate from study records and their upload queue.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.FamilyPhotoDelivery = factory({photos: () => root.FamilyPhotos, storage: () => root.localStorage});
})(typeof window === 'object' ? window : globalThis, function createDelivery(options = {}) {
  const KEY = 'opitasku-family-photo-delivery-local-v1', RETRY_MS = 15 * 60 * 1000;
  const now = options.now || Date.now;
  let running = false, lastAttempt = null;
  const storage = () => typeof options.storage === 'function' ? options.storage() : options.storage;
  async function run(readPrivatePack) {
    if (running || typeof readPrivatePack !== 'function') return false;
    running = true;
    try {
      const photos = typeof options.photos === 'function' ? options.photos() : options.photos;
      if (!photos) return false;
      await photos.ready;
      if (!photos.wantsDelivery()) return false;
      const time = now();
      if (!Number.isFinite(time) || time <= 0) return false;
      const raw = storage().getItem(KEY);
      if (raw !== null) {
        const saved = JSON.parse(raw);
        if (saved?.version !== 1 || !Number.isSafeInteger(saved.at) || saved.at < 0) return false;
        lastAttempt = Math.max(lastAttempt || 0, saved.at);
      }
      if (lastAttempt !== null && time - lastAttempt < RETRY_MS) return false;
      lastAttempt = time;
      storage().setItem(KEY, JSON.stringify({version: 1, at: time}));
      const text = await readPrivatePack();
      if (typeof text !== 'string' || text.length > 2000000 || !photos.wantsDelivery()) return false;
      return await photos.acceptDelivery(text);
    } catch {
      // No status banner, setup prompt, lost draft or failed-study result.
      return false;
    } finally { running = false; }
  }
  return {run};
});
