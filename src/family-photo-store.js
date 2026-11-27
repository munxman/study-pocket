/* Optional private images only: never add this store to study sync or backups. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FamilyPhotoStore = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const FORMAT = 'opitasku-private-family-photos', VERSION = 1;
  const DB_NAME = 'opitasku-family-photos-local-v1', STORE_NAME = 'private-photos', RECORD_KEY = 'current';
  const MAX_IMAGE_BYTES = 2 * 1024 * 1024, MAX_TOTAL_BYTES = 5 * MAX_IMAGE_BYTES;
  const MAX_TEXT_CHARS = 4 * Math.ceil(MAX_TOTAL_BYTES / 3) + 1024;
  const REQUIRED_SLOTS = Object.freeze(['wrong', 'surprise']);
  const SLOTS = Object.freeze(['wrong', 'surprise', 'italy1', 'italy2', 'winter']);
  const plain = value => value && typeof value === 'object' && !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value));
  const exactKeys = (value, keys) => plain(value) && Object.keys(value).length === keys.length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
  const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const validSlots = value => plain(value) && REQUIRED_SLOTS.every(id => has(value, id)) &&
    Object.keys(value).every(id => SLOTS.includes(id)) && has(value, 'italy1') === has(value, 'italy2');
  const jpeg = bytes => bytes.length >= 5 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
    bytes[2] === 0xff && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  function fail(message) { throw Error(message); }
  function decode(data) {
    if (typeof data !== 'string' || !data.length || data.length > 4 * Math.ceil(MAX_IMAGE_BYTES / 3) ||
        data.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) fail('Invalid private photo encoding');
    const binary = atob(data), bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    if (bytes.length > MAX_IMAGE_BYTES || !jpeg(bytes)) fail('Private photo must be a bounded JPEG image');
    return new Blob([bytes], {type: 'image/jpeg'});
  }
  function parse(text) {
    if (typeof text !== 'string' || text.length > MAX_TEXT_CHARS) fail('Private photo file is too large');
    let value;
    try { value = JSON.parse(text); } catch { fail('This is not a private photo file'); }
    if (!exactKeys(value, ['format', 'version', 'images']) || value.format !== FORMAT || value.version !== VERSION ||
        !Array.isArray(value.images) || ![2, 3, 4, 5].includes(value.images.length)) fail('Unknown private photo format');
    const result = {};
    for (const image of value.images) {
      if (!exactKeys(image, ['id', 'mime', 'data']) || !SLOTS.includes(image.id) ||
          Object.prototype.hasOwnProperty.call(result, image.id) || image.mime !== 'image/jpeg') fail('Invalid private photo entry');
      result[image.id] = decode(image.data);
    }
    if (!validSlots(result) || Object.values(result).reduce((n, image) => n + image.size, 0) > MAX_TOTAL_BYTES) fail('Invalid private photo slots or size');
    return result;
  }
  async function validated(pack) {
    if (!validSlots(pack)) fail('Both reaction photos and either both or no Italy photos are required');
    const images = Object.fromEntries(SLOTS.filter(id => Object.prototype.hasOwnProperty.call(pack, id)).map(id => [id, pack[id]]));
    let total = 0;
    for (const id of Object.keys(images)) {
      const blob = images[id];
      if (!(blob instanceof Blob) || blob.type !== 'image/jpeg' || blob.size > MAX_IMAGE_BYTES || blob.size < 5) fail('Invalid private photo');
      total += blob.size;
      // Read only the signature bytes; image decoding belongs to the preview UI.
      const head = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
      const tail = new Uint8Array(await blob.slice(-2).arrayBuffer());
      if (!jpeg(Uint8Array.of(...head, ...tail))) fail('Invalid private JPEG image');
    }
    if (total > MAX_TOTAL_BYTES) fail('Private photo file is too large');
    return images;
  }
  function create({indexedDB = globalThis.indexedDB} = {}) {
    function run(mode, operation, transform) {
      return new Promise((resolve, reject) => {
        let db, settled = false, value, requestError;
        const finish = error => {
          if (settled) return;
          settled = true;
          db?.close();
          if (error) reject(error); else resolve(value);
        };
        try {
          const opening = indexedDB.open(DB_NAME, VERSION);
          opening.onupgradeneeded = () => {
            const opened = opening.result;
            if (!opened.objectStoreNames.contains(STORE_NAME)) opened.createObjectStore(STORE_NAME);
          };
          opening.onerror = () => finish(opening.error || Error('Private photo storage could not open'));
          opening.onblocked = () => finish(Error('Private photo storage is busy'));
          opening.onsuccess = () => {
            db = opening.result;
            if (settled) { db.close(); return; }
            db.onversionchange = () => db.close();
            let tx;
            try {
              tx = db.transaction(STORE_NAME, mode);
              tx.oncomplete = () => finish();
              tx.onabort = () => finish(requestError || tx.error || Error('Private photo storage was interrupted'));
              tx.onerror = () => { requestError = tx.error || requestError; };
              const store = tx.objectStore(STORE_NAME), request = operation(store);
              request.onsuccess = () => {
                try { value = transform ? transform(request.result, store) : request.result; }
                catch (error) { requestError = error; try { tx.abort(); } catch { finish(error); } }
              };
              request.onerror = () => { requestError = request.error || Error('Private photo storage failed'); };
            } catch (error) {
              try { tx?.abort(); } catch {}
              finish(error);
            }
          };
        } catch (error) { finish(error); }
      });
    }
    return {
      async read() {
        const stored = await run('readonly', s => s.get(RECORD_KEY));
        if (stored === undefined) return null;
        if (!exactKeys(stored, ['format', 'version', 'images']) || stored.format !== FORMAT || stored.version !== VERSION) fail('Saved private photos need checking');
        return validated(stored.images);
      },
      async save(pack) {
        const images = await validated(pack);
        // One record and one transaction replace the whole pack, or none of it.
        await run('readwrite', s => s.put({format: FORMAT, version: VERSION, images}, RECORD_KEY));
      },
      async saveIfAbsent(pack) {
        const images = await validated(pack);
        // The existence check and insert share one readwrite transaction. A
        // concurrent manual import wins whenever its record already exists;
        // even malformed/future local records are preserved rather than reset.
        return run('readwrite', s => s.getKey(RECORD_KEY), (key, s) => {
          if (key !== undefined) return false;
          s.put({format: FORMAT, version: VERSION, images}, RECORD_KEY);
          return true;
        });
      },
      async clear() { await run('readwrite', s => s.delete(RECORD_KEY)); }
    };
  }
  return {FORMAT, VERSION, DB_NAME, STORE_NAME, RECORD_KEY, REQUIRED_SLOTS, SLOTS, MAX_IMAGE_BYTES, MAX_TOTAL_BYTES, MAX_TEXT_CHARS, parse, create};
});
