'use strict';
// Private device-only pictures. Never imports or exports study records.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    const api = factory({
      store: () => root.FamilyPhotoStore.create(),
      parse: text => root.FamilyPhotoStore.parse(text),
      maxFileBytes: root.FamilyPhotoStore?.MAX_TEXT_CHARS,
      storage: () => root.localStorage,
      URL: root.URL, Image: root.Image, document: root.document, events: root
    });
    root.FamilyPhotos = api;
    api.install();
  }
})(typeof window === 'object' ? window : globalThis, function createFamilyPhotos(options = {}) {
  const KEY = 'opitasku-family-photos-local-v1';
  const slots = ['wrong', 'surprise', 'italy1', 'italy2', 'winter'];
  const labels = {wrong: 'Naljapilt 1', surprise: 'Naljapilt 2', italy1: 'Itaaliapilt 1', italy2: 'Itaaliapilt 2', winter: 'Talvepilt'};
  const document = options.document;
  let store = null, storedPack = null, cache = null, preview = null, sequence = 0, cacheVersion = 0, decodeSequence = 0;
  let preferenceVersion = 0, forceOff = false, busy = false, installed = false, disposed = false, status = '';
  let loadChecked = false, storageHealthy = true, deliveryBusy = false, manualPending = 0, removeRequested = false;
  const removeWaiters = [];
  try { store = typeof options.store === 'function' ? options.store() : options.store; } catch { /* Optional storage may be unavailable. */ }
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const nativeStorage = () => typeof options.storage === 'function' ? options.storage() : options.storage;
  function neverConfigured() {
    try { return nativeStorage().getItem(KEY) === null; } catch { return false; }
  }
  function preference() {
    try {
      const value = JSON.parse(nativeStorage().getItem(KEY) || 'null');
      return value?.version === 1 && typeof value.confirmed === 'boolean' && typeof value.enabled === 'boolean' ? value : null;
    } catch { return null; }
  }
  function savePreference(on, confirmed = preference()?.confirmed === true, removed = false) {
    try { nativeStorage().setItem(KEY, JSON.stringify({version: 1, confirmed, enabled: !!on, removed})); forceOff = false; return true; }
    catch { forceOff = true; storageHealthy = false; status = 'Piltide valikut ei saanud salvestada. Pildid on väljas; õppimist saad jätkata.'; return false; }
  }
  function configuredOn() { const saved = preference(); return !disposed && !forceOff && saved?.confirmed === true && saved.enabled === true; }
  function enabled() { return !!cache && configuredOn(); }
  function url(slot) { return slots.includes(slot) && enabled() ? cache.urls[slot] || '' : ''; }
  function wantsDelivery() {
    return !disposed && !busy && !forceOff && loadChecked && storageHealthy && !!store?.saveIfAbsent &&
      !storedPack && !cache && !preview && !manualPending && !removeRequested && neverConfigured();
  }
  function release(value) {
    for (const item of Object.values(value?.urls || {})) {
      try { options.URL.revokeObjectURL(item); } catch { /* Cleanup must never interrupt studying. */ }
    }
  }
  function decode(imageURL) {
    if (options.decode) return Promise.resolve(options.decode(imageURL));
    return new Promise((resolve, reject) => {
      if (!options.Image) { reject(Error('Image preview unavailable')); return; }
      const image = new options.Image();
      image.onload = () => {
        const ok = image.naturalWidth > 0 && image.naturalHeight > 0 && image.naturalWidth * image.naturalHeight <= 4000000;
        image.onload = image.onerror = null;
        if (ok) resolve(true); else reject(Error('Invalid image size'));
      };
      image.onerror = () => { image.onload = image.onerror = null; reject(Error('Invalid image')); };
      image.src = imageURL;
    });
  }
  async function prepare(pack) {
    const value = {pack, urls: {}};
    const present = slots.filter(slot => pack[slot]);
    try {
      for (const slot of present) {
        const imageURL = options.URL.createObjectURL(pack[slot]);
        if (typeof imageURL !== 'string' || !imageURL.startsWith('blob:')) throw Error('Private preview unavailable');
        value.urls[slot] = imageURL;
      }
      const decoded = await Promise.all(present.map(slot => decode(value.urls[slot])));
      if (decoded.some(ok => ok === false)) throw Error('Invalid image');
      return value;
    } catch (error) { release(value); throw error; }
  }
  function hideDisplayedPictures() {
    if (!document?.querySelectorAll) return;
    for (const image of document.querySelectorAll('[data-family-photo-reaction]')) {
      const card = image.closest?.('[data-encouragement-hug]');
      if (card) card.hidden = true;
      else image.hidden = true;
    }
  }
  function settingsHTML() {
    const off = !configuredOn();
    const imagePreview = preview ? '<div class="family-photo-previews">' + slots.filter(slot => preview.urls[slot]).map(slot =>
      '<figure><img src="' + esc(preview.urls[slot]) + '" alt="' + labels[slot] + ' · eelvaade">' +
      '<figcaption>' + labels[slot] + '</figcaption></figure>'
    ).join('') + '</div>' + (preview.urls.italy1 ? '<p>Itaaliapildid on väike meeldetuletus sinu sihist.</p>' : '') +
      '<p>Pildid ei ole veel kasutusel. Kinnita ainult siis, kui soovid neid selles brauseris näha.</p>' +
      '<div class="family-photo-actions"><button type="button" data-family-photo-action="confirm"' + (busy ? ' disabled' : '') + '>Kasutan neid pilte</button>' +
      '<button type="button" data-family-photo-action="cancel"' + (busy ? ' disabled' : '') + '>Loobun eelvaatest</button></div>' : '';
    return '<details class="family-photo-settings" lang="et"><summary>Perepildid · valikuline</summary>' +
      '<p>Need pildid võivad ilmuda väga harva pärast lõpetatud õppesammu, nii õige kui ka vale vastuse järel. Need ei muuda hindeid ega punkte.</p>' +
      '<p>Pildid saabuvad privaatselt ühendatud äppi ja salvestuvad sellesse brauserisse. Need ei kuulu sinu õpivarukoopiasse. Saad need igal ajal välja lülitada või kustutada.</p>' +
      '<div class="family-photo-actions"><button type="button" role="switch" aria-checked="' + !off + '" data-family-photo-action="toggle"' + (!storedPack || preference()?.confirmed !== true ? ' disabled' : '') + '>Perepildid: ' + (off ? 'väljas' : 'sees') + '</button>' +
      (!storedPack ? '<button type="button" data-family-photo-action="off">Perepilte ei soovi</button>' : '') +
      (storedPack || deliveryBusy ? '<button type="button" data-family-photo-action="remove">Kustutan pildid sellest brauserist</button>' : '') +
      '</div><p class="family-photo-note">Väljalülitamine jätab pildid alles, et saaksid need soovi korral uuesti sisse lülitada.</p>' +
      '<details class="family-photo-recovery"' + (preview ? ' open' : '') + '><summary>Taastan pildid failist (valikuline)</summary>' +
      '<label>Valin privaatse pildipaki (.json)<input type="file" accept="application/json,.json" data-family-photo-file' + (busy && !deliveryBusy ? ' disabled' : '') + '></label>' + imagePreview + '</details>' +
      '<p role="status" class="family-photo-status">' + esc(status) + '</p></details>';
  }
  function renderSettings() {
    if (!document?.querySelectorAll || disposed) return;
    for (const mount of document.querySelectorAll('[data-family-photo-preferences]')) {
      const wasOpen = mount.querySelector?.('details')?.open === true;
      const recoveryOpen = mount.querySelector?.('.family-photo-recovery')?.open === true;
      mount.innerHTML = settingsHTML();
      if (wasOpen) { const details = mount.querySelector?.('details'); if (details) details.open = true; }
      if (recoveryOpen) { const details = mount.querySelector?.('.family-photo-recovery'); if (details) details.open = true; }
    }
  }
  async function decodeStored(pack, version = cacheVersion) {
    const token = ++decodeSequence, prefs = preferenceVersion;
    let loaded = null;
    try {
      loaded = await prepare(pack);
      if (disposed || version !== cacheVersion || token !== decodeSequence || prefs !== preferenceVersion || storedPack !== pack || !configuredOn()) { release(loaded); return false; }
      release(cache); cache = loaded;
      renderSettings();
      return !!cache;
    } catch {
      release(loaded);
      if (!disposed && version === cacheVersion && token === decodeSequence) {
        status = 'Perepilte ei saanud selles brauseris avada. Õppimist saad jätkata.';
        renderSettings();
      }
      return false;
    }
  }
  async function load() {
    const version = cacheVersion;
    try {
      if (!store) throw Error('Private storage unavailable');
      const pack = await store.read();
      if (disposed || version !== cacheVersion) return false;
      loadChecked = true;
      storedPack = pack;
      if (pack && configuredOn()) return await decodeStored(pack, version);
      if (pack && neverConfigured() && !forceOff) {
        // Only explicit manual confirmation or authorised delivery commits a pack.
        // Finish an interrupted commit without overriding any recorded preference.
        const prefs = preferenceVersion, choice = sequence;
        const recovered = await prepare(pack);
        if (!disposed && version === cacheVersion && prefs === preferenceVersion && choice === sequence &&
            !forceOff && neverConfigured() && savePreference(true, true)) {
          release(cache); cache = recovered; renderSettings(); return true;
        }
        release(recovered); return false;
      }
      if (!pack && configuredOn()) { savePreference(false, false); status = 'Pildipakki selles brauseris enam pole. Soovi korral vali see uuesti.'; }
      // Disabled/unconfirmed pictures stay undecoded on ordinary study pages.
      renderSettings(); return false;
    } catch {
      if (!disposed && version === cacheVersion) { storageHealthy = false; status = 'Perepilte ei saanud selles brauseris avada. Õppimist saad jätkata.'; renderSettings(); }
      return false;
    }
  }
  async function previewText(text) {
    if ((busy && !deliveryBusy) || disposed) return false;
    const current = ++sequence;
    manualPending++;
    release(preview); preview = null;
    let candidate = null;
    status = 'Kontrollin pildipakki ja avan eelvaate…'; renderSettings();
    try {
      const pack = options.parse(text);
      candidate = await prepare(pack);
      if (disposed || current !== sequence) { release(candidate); return false; }
      preview = candidate; status = 'Vaata pildid üle ja otsusta ise.'; renderSettings(); return true;
    } catch {
      release(candidate);
      if (!disposed && current === sequence) { status = 'Seda pildipakki ei saanud avada. Vali Õpitasku privaatne .json-pildipakk; varasem valik jääb alles.'; renderSettings(); }
      return false;
    } finally { manualPending--; }
  }
  async function previewFile(file) {
    if (!file || (busy && !deliveryBusy) || disposed) return false;
    if (file.size > (options.maxFileBytes || 16 * 1024 * 1024)) { status = 'Pildipakk on liiga suur. Kasuta väiksemat privaatset .json-pildipakki.'; renderSettings(); return false; }
    const current = ++sequence;
    manualPending++;
    release(preview); preview = null;
    try { const text = await file.text(); return !disposed && current === sequence ? await previewText(text) : false; }
    catch { if (!disposed && current === sequence) { status = 'Faili ei saanud avada. Õppimist saad jätkata.'; renderSettings(); } return false; }
    finally { manualPending--; }
  }
  function cancelPreview() {
    if (busy) return;
    ++sequence; release(preview); preview = null; status = ''; renderSettings();
  }
  async function confirmPreview() {
    if (!preview || busy || disposed || !store) return false;
    const candidate = preview, version = ++cacheVersion, prefs = preferenceVersion;
    busy = true; status = 'Salvestan pilte ainult sellesse brauserisse…'; renderSettings();
    try {
      await store.save(candidate.pack);
      if (disposed || version !== cacheVersion) return false;
      release(cache); cache = candidate; storedPack = candidate.pack; preview = null;
      const accepted = prefs === preferenceVersion && savePreference(true, true);
      if (accepted) status = 'Pildid on siin brauseris kasutusel. Saad need igal ajal välja lülitada.';
      else if (prefs !== preferenceVersion && savePreference(false, true)) status = 'Pildid on salvestatud, kuid jäävad välja lülitatuks.';
      if (!configuredOn()) { release(cache); cache = null; }
      return accepted;
    } catch { storageHealthy = false; status = 'Pilte ei saanud salvestada. Varasem valik jääb alles; õppimist saad jätkata.'; return false; }
    finally { busy = false; if (removeRequested) await drainRemoval(); else renderSettings(); }
  }
  async function acceptDelivery(text) {
    if (!wantsDelivery()) return false;
    const version = ++cacheVersion, prefs = preferenceVersion, localChoice = sequence;
    let candidate = null;
    busy = deliveryBusy = true;
    const unchanged = () => !disposed && version === cacheVersion && prefs === preferenceVersion && localChoice === sequence &&
      !forceOff && !removeRequested && !manualPending && !preview && neverConfigured();
    try {
      candidate = await prepare(options.parse(text));
      if (!unchanged()) return false;
      // Atomic absence check also protects a manual import in another tab.
      let saved;
      try { saved = await store.saveIfAbsent(candidate.pack); }
      catch { storageHealthy = false; return false; }
      if (!saved) { loading = load(); await loading; return false; }
      if (disposed || version !== cacheVersion) return false;
      storedPack = candidate.pack;
      if (unchanged() && savePreference(true, true)) {
        release(cache); cache = candidate; candidate = null;
        status = 'Perepildid on privaatselt sellesse brauserisse salvestatud. Saad need igal ajal välja lülitada.';
        return true;
      }
      // An off choice made while saving wins. Preserve that choice for later visits.
      if (prefs !== preferenceVersion && preference()?.enabled === false && !removeRequested) savePreference(false, true);
      return false;
    } catch { return false; }
    finally {
      release(candidate); busy = deliveryBusy = false;
      if (removeRequested) await drainRemoval(); else renderSettings();
    }
  }
  function setEnabled(on) {
    ++preferenceVersion; ++decodeSequence;
    // Turning on requires a previously confirmed, stored pack on this device.
    if (on && (!storedPack || preference()?.confirmed !== true)) return false;
    const saved = savePreference(!!on);
    if (!on || !saved) { hideDisplayedPictures(); release(cache); cache = null; }
    else if (!cache) loading = load();
    if (saved) status = on ? 'Perepildid on sees.' : 'Perepildid on väljas. Õppimist saad tavaliselt jätkata.';
    renderSettings(); return saved;
  }
  function remove() {
    if (disposed) return Promise.resolve(false);
    ++cacheVersion; ++sequence; ++preferenceVersion; ++decodeSequence;
    savePreference(false, false, true); hideDisplayedPictures();
    release(cache); cache = null;
    removeRequested = true;
    const result = new Promise(resolve => removeWaiters.push(resolve));
    if (!busy) void drainRemoval();
    renderSettings(); return result;
  }
  async function drainRemoval() {
    if (busy || !removeRequested) return false;
    busy = true;
    let result = false;
    do {
      removeRequested = false;
      try {
        if (!store) throw Error('Private storage unavailable');
        await store.clear();
        release(cache); release(preview); cache = preview = storedPack = null;
        savePreference(false, false, true);
        status = 'Perepildid on sellest brauserist kustutatud. Õpitöö jäi alles.';
        result = true;
      } catch {
        storageHealthy = false; result = false;
        status = 'Pilte ei saanud kustutada. Need on välja lülitatud; õppimist saad jätkata.';
      }
    } while (removeRequested);
    busy = false;
    for (const resolve of removeWaiters.splice(0)) resolve(result);
    renderSettings(); return result;
  }
  function onClick(event) {
    const button = event.target?.closest?.('[data-family-photo-action]');
    if (!button || button.disabled) return;
    const action = button.getAttribute('data-family-photo-action');
    if (action === 'confirm') void confirmPreview();
    else if (action === 'cancel') cancelPreview();
    else if (action === 'toggle') setEnabled(!configuredOn());
    else if (action === 'off') setEnabled(false);
    else if (action === 'remove') void remove();
  }
  function onChange(event) {
    if (event.target?.hasAttribute?.('data-family-photo-file')) void previewFile(event.target.files?.[0]);
  }
  function onStorage(event) {
    if (event.key !== KEY) return;
    ++preferenceVersion; ++decodeSequence;
    if (deliveryBusy && preference()?.removed === true) removeRequested = true;
    if (preference()?.confirmed !== true) { ++cacheVersion; storedPack = null; }
    if (!configuredOn()) { hideDisplayedPictures(); release(cache); cache = null; }
    else if (!cache) loading = load();
    renderSettings();
  }
  function install() {
    if (installed || !document?.addEventListener) return;
    installed = true; document.addEventListener('click', onClick); document.addEventListener('change', onChange);
    options.events?.addEventListener?.('storage', onStorage);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderSettings, {once: true});
    else renderSettings();
  }
  function dispose() {
    disposed = true; ++sequence; ++cacheVersion; ++decodeSequence;
    release(cache); release(preview); cache = preview = storedPack = null;
    document?.removeEventListener?.('click', onClick); document?.removeEventListener?.('change', onChange);
    options.events?.removeEventListener?.('storage', onStorage);
  }
  let loading = load();
  return {get ready() {return loading;}, url, enabled, wantsDelivery, acceptDelivery, install, previewText, previewFile, confirmPreview, cancelPreview, setEnabled, remove, dispose};
});
