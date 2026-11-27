'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const create = require('../src/family-photos.js');
const KEY = 'opitasku-family-photos-local-v1';
const pack = (four = false, winter = false) => Object.fromEntries([...(four ? ['wrong', 'surprise', 'italy1', 'italy2'] : ['wrong', 'surprise']), ...(winter ? ['winter'] : [])].map(slot => [slot, new Blob(['synthetic-' + slot], {type: 'image/jpeg'})]));
const deferred = () => {let resolve, reject; const promise = new Promise((a, b) => {resolve = a; reject = b;}); return {promise, resolve, reject};};
const tick = () => new Promise(resolve => setImmediate(resolve));

function domFixture() {
  const listeners = {}, eventListeners = {}, details = {open: false};
  const mount = {innerHTML: '', querySelector: () => details};
  const photoCard = {hidden: false}, emojiCard = {hidden: false};
  const image = {hidden: false, closest: () => photoCard};
  const document = {readyState: 'complete',
    addEventListener(name, fn) {(listeners[name] ||= []).push(fn);},
    removeEventListener(name, fn) {listeners[name] = (listeners[name] || []).filter(x => x !== fn);},
    querySelectorAll(selector) {return selector === '[data-family-photo-preferences]' ? [mount] : selector === '[data-family-photo-reaction]' ? [image] : [];}
  };
  const events = {
    addEventListener(name, fn) {(eventListeners[name] ||= []).push(fn);},
    removeEventListener(name, fn) {eventListeners[name] = (eventListeners[name] || []).filter(x => x !== fn);}
  };
  return {document, events, mount, photoCard, emojiCard, listeners, eventListeners};
}

function fixture(overrides = {}) {
  const dom = domFixture(), values = new Map(), writes = [], created = [], revoked = [], saves = [];
  let stored = overrides.initialPack || null;
  if (overrides.confirmed !== undefined) values.set(KEY, JSON.stringify({version: 1, confirmed: overrides.confirmed, enabled: overrides.on ?? true}));
  const storage = {
    getItem(k) {return values.get(k) ?? null;},
    setItem(k, v) {writes.push(k); values.set(k, v);}
  };
  const store = {async read() {return stored;}, async save(value) {saves.push(value); stored = value;},
    async saveIfAbsent(value) {if (stored !== null) return false; saves.push(value); stored = value; return true;},
    async clear() {stored = null;}};
  const URL = {
    createObjectURL(blob) {const value = 'blob:private-test-' + (created.length + 1); created.push({value, blob}); return value;},
    revokeObjectURL(value) {revoked.push(value);}
  };
  const options = {store, storage, URL, parse: text => {if (!['two', 'three', 'four', 'five'].includes(text)) throw Error('invalid pack'); return pack(['four', 'five'].includes(text), ['three', 'five'].includes(text));}, decode: async () => true, document: dom.document, events: dom.events, ...overrides};
  const api = create(options); api.install();
  return {...dom, api, options, values, writes, storage, store, created, revoked, saves, stored: () => stored};
}

test('preview does not persist or enable pictures; explicit confirmation enables local URLs', async () => {
  const f = fixture(); await f.api.ready;
  assert.equal(f.api.enabled(), false);
  assert.equal(f.api.url('wrong'), '');
  assert.equal(await f.api.previewText('two'), true);
  assert.match(f.mount.innerHTML, /Kasutan neid pilte/);
  assert.match(f.mount.innerHTML, /Pildid ei ole veel kasutusel/);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.saves.length, 0);
  assert.equal(f.writes.length, 0);
  assert.equal(await f.api.confirmPreview(), true);
  assert.equal(f.saves.length, 1);
  assert.equal(f.api.enabled(), true);
  assert.match(f.api.url('wrong'), /^blob:/);
  assert.match(f.api.url('surprise'), /^blob:/);
  assert.equal(f.api.url('italy1'), '');
  assert.equal(f.api.url('https://remote.example'), '');
  assert.deepEqual([...new Set(f.writes)], [KEY]);
});

test('four-photo packs preview and cache all four slots with literal labels', async () => {
  const f = fixture(); await f.api.ready;
  assert.equal(await f.api.previewText('four'), true);
  for (const label of ['Naljapilt 1', 'Naljapilt 2', 'Itaaliapilt 1', 'Itaaliapilt 2']) assert.ok(f.mount.innerHTML.includes(label));
  assert.match(f.mount.innerHTML, /Itaaliapildid on väike meeldetuletus sinu sihist/);
  assert.equal(f.created.length, 4);
  await f.api.confirmPreview();
  for (const slot of ['wrong', 'surprise', 'italy1', 'italy2']) assert.match(f.api.url(slot), /^blob:/);
  assert.equal(Object.keys(f.stored()).length, 4);
});

test('optional winter picture works in three/five-image packs and disappears on replacement with an old two-image pack', async () => {
  for (const name of ['three', 'five']) {
    const f = fixture(); await f.api.ready;
    assert.equal(await f.api.previewText(name), true);
    assert.match(f.mount.innerHTML, /Talvepilt · eelvaade/);
    assert.equal(f.api.url('winter'), '', 'preview alone must not enable the winter image');
    await f.api.confirmPreview();
    assert.match(f.api.url('winter'), /^blob:/);
    assert.equal(Object.keys(f.stored()).length, name === 'three' ? 3 : 5);
    const before = f.created.length;
    await f.api.previewText('two'); await f.api.confirmPreview();
    assert.equal(f.api.url('winter'), '');
    assert.equal(f.revoked.length, before);
    assert.equal(Object.keys(f.stored()).length, 2);
  }
});

test('load requires this browser’s earlier explicit confirmation and honours off', async () => {
  const absent = fixture({initialPack: pack(), confirmed: false}); await absent.api.ready;
  assert.equal(absent.api.enabled(), false);
  assert.equal(absent.api.setEnabled(true), false);
  absent.api.setEnabled(false);
  assert.equal(absent.api.setEnabled(true), false, 'turning off must not manufacture confirmation');
  const confirmed = fixture({initialPack: pack(), confirmed: true}); await confirmed.api.ready;
  assert.equal(confirmed.api.enabled(), true);
  assert.equal(confirmed.api.setEnabled(false), true);
  assert.equal(confirmed.photoCard.hidden, true);
  assert.equal(confirmed.emojiCard.hidden, false);
  assert.equal(confirmed.api.url('wrong'), '');
  assert.equal(confirmed.api.setEnabled(true), true);
  await confirmed.api.ready;
  assert.equal(confirmed.api.enabled(), true);
});

test('invalid packs, decode errors and failed saves preserve the old usable pair', async () => {
  const f = fixture({initialPack: pack(), confirmed: true}); await f.api.ready;
  const old = f.api.url('wrong');
  assert.equal(await f.api.previewText('remote-url'), false);
  assert.equal(f.api.url('wrong'), old);
  f.options.decode = async () => {throw Error('cannot decode');};
  assert.equal(await f.api.previewText('two'), false);
  assert.equal(f.api.url('wrong'), old);
  assert.equal(f.revoked.length, 2);
  f.options.decode = async () => true;
  await f.api.previewText('two');
  f.store.save = async () => {throw Error('IDB failed');};
  assert.equal(await f.api.confirmPreview(), false);
  assert.equal(f.api.url('wrong'), old);
  assert.match(f.mount.innerHTML, /Varasem valik jääb alles/);
});

test('a real browser image decode is required and oversized decoded images are rejected', async () => {
  const images = [];
  class Image {
    constructor() {images.push(this);}
    set src(value) {this.loadedURL = value;}
  }
  const f = fixture({decode: undefined, Image}); await f.api.ready;
  const pending = f.api.previewText('two');
  assert.equal(images.length, 2);
  assert.equal(await f.api.confirmPreview(), false);
  assert.equal(f.saves.length, 0);
  images[0].naturalWidth = 800; images[0].naturalHeight = 600; images[0].onload();
  images[1].naturalWidth = 4000; images[1].naturalHeight = 4000; images[1].onload();
  assert.equal(await pending, false);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.revoked.length, 2);
  const good = f.api.previewText('two');
  for (const image of images.slice(2)) {image.naturalWidth = 600; image.naturalHeight = 800; image.onload();}
  assert.equal(await good, true);
  assert.equal(await f.api.confirmPreview(), true);
});

test('unavailable photo storage and preferences never create enabled pictures or uncaught loads', async () => {
  for (const store of [() => {throw Error('IDB getter');}, {async read() {throw Error('read denied');}}]) {
    const f = fixture({store});
    assert.equal(await f.api.ready, false);
    assert.equal(f.api.enabled(), false);
    assert.match(f.mount.innerHTML, /Õppimist saad jätkata/);
  }
  const f = fixture({storage: () => {throw Error('localStorage denied');}}); await f.api.ready;
  await f.api.previewText('two');
  assert.equal(await f.api.confirmPreview(), false);
  assert.equal(f.saves.length, 1, 'photo transaction did finish');
  assert.equal(f.api.enabled(), false);
  assert.match(f.mount.innerHTML, /Piltide valikut ei saanud salvestada/);
  assert.doesNotMatch(f.mount.innerHTML, /Varasem valik jääb alles/);
});

test('disable during initial load remains off when the late load finishes', async () => {
  const wait = deferred(), f = fixture({confirmed: true, store: {read: () => wait.promise}});
  f.api.setEnabled(false);
  wait.resolve(pack()); await f.api.ready;
  assert.equal(f.api.enabled(), false);
  assert.equal(f.api.url('wrong'), '');
  assert.equal(f.photoCard.hidden, true);
});

test('disable while confirmed import saves prevents re-enable but preserves later choice', async () => {
  const f = fixture(); await f.api.ready; await f.api.previewText('two');
  const wait = deferred(), originalSave = f.store.save; f.store.save = async value => {await wait.promise; return originalSave(value);};
  const confirmation = f.api.confirmPreview();
  f.api.setEnabled(false);
  wait.resolve(); assert.equal(await confirmation, false);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.api.setEnabled(true), true, 'explicit preview was confirmed, so later user toggle is permitted');
  await f.api.ready;
  assert.equal(f.api.enabled(), true);
});

test('late initial read cannot repopulate removed photos or overwrite a confirmed new pack', async () => {
  const wait = deferred(), f = fixture({confirmed: true, store: {read: () => wait.promise, async clear() {}, async save() {}}});
  assert.equal(await f.api.remove(), true);
  wait.resolve(pack()); await f.api.ready;
  assert.equal(f.api.enabled(), false);
  assert.equal(f.created.length, f.revoked.length);
  const otherWait = deferred(), other = fixture({confirmed: true, store: {read: () => otherWait.promise, async save() {}}});
  await other.api.previewText('four'); await other.api.confirmPreview();
  const current = other.api.url('italy1');
  otherWait.resolve(pack()); await other.api.ready;
  assert.equal(other.api.url('italy1'), current);
  assert.equal(other.revoked.length, 0, 'superseded metadata is not decoded');
});

test('removal waits for a save and then deletes only pictures and cleans URLs', async () => {
  const f = fixture(); await f.api.ready; await f.api.previewText('four');
  const wait = deferred(); f.store.save = () => wait.promise;
  const saving = f.api.confirmPreview();
  const removing = f.api.remove();
  wait.resolve(); await saving;
  assert.equal(await removing, true);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.api.url('wrong'), '');
  assert.equal(f.created.length, f.revoked.length);
  assert.equal(f.stored(), null);
  assert.deepEqual([...new Set(f.writes)], [KEY]);
});

test('cancelled, superseded and slow-file previews cannot resurrect, save, or enable', async () => {
  const f = fixture(); await f.api.ready;
  const readA = deferred();
  const first = f.api.previewFile({size: 1, text: () => readA.promise});
  assert.equal(await f.api.previewFile({size: 1, text: async () => 'four'}), true);
  readA.resolve('two'); assert.equal(await first, false);
  assert.match(f.mount.innerHTML, /Itaaliapilt 2/);
  f.api.cancelPreview();
  assert.equal(f.revoked.length, 4);
  assert.equal(await f.api.confirmPreview(), false);
  const decodeWait = deferred(); f.options.decode = () => decodeWait.promise;
  const decoding = f.api.previewText('two');
  f.api.cancelPreview(); decodeWait.resolve(true);
  assert.equal(await decoding, false);
  assert.equal(f.created.length, f.revoked.length);
  assert.equal(f.saves.length, 0);
});

test('cancel, successful replacement and dispose revoke obsolete object URLs exactly once', async () => {
  const f = fixture({initialPack: pack(), confirmed: true}); await f.api.ready;
  await f.api.previewText('two'); f.api.cancelPreview();
  assert.equal(f.revoked.length, 2);
  await f.api.previewText('four'); await f.api.confirmPreview();
  assert.equal(f.revoked.length, 4);
  f.api.dispose();
  assert.equal(f.created.length, f.revoked.length);
  assert.equal(new Set(f.revoked).size, f.revoked.length);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.listeners.click.length, 0);
});

test('cross-tab off hides current photo cards without changing ordinary emoji cards', async () => {
  const f = fixture({initialPack: pack(), confirmed: true}); await f.api.ready;
  f.values.set(KEY, JSON.stringify({version: 1, confirmed: true, enabled: false}));
  for (const fn of f.eventListeners.storage) fn({key: KEY});
  assert.equal(f.photoCard.hidden, true);
  assert.equal(f.emojiCard.hidden, false);
  assert.equal(f.api.enabled(), false);
});

test('off and unconfirmed startup skip all decoding; enabling lazily reads fresh storage', async () => {
  for (const confirmed of [false, true]) {
    const f = fixture({initialPack: pack(true), confirmed, on: false}); await f.api.ready;
    assert.equal(f.created.length, 0);
    assert.equal(f.api.enabled(), false);
    if (confirmed) {
      assert.equal(f.api.setEnabled(true), true);
      assert.equal(f.api.enabled(), false, 'lazy preparation is not yet ready');
      await f.api.ready;
      assert.equal(f.created.length, 4);
      assert.equal(f.api.enabled(), true);
    }
  }
});

test('off and remove win races with lazy decoding, and removed cross-tab pictures cannot reactivate', async () => {
  const wait = deferred(), f = fixture({initialPack: pack(), confirmed: true, on: false}); await f.api.ready;
  f.options.decode = () => wait.promise;
  f.api.setEnabled(true); const pending = f.api.ready; await tick();
  f.api.setEnabled(false); wait.resolve(true); await pending;
  assert.equal(f.api.enabled(), false);
  assert.equal(f.created.length, f.revoked.length);
  f.options.decode = async () => true; f.api.setEnabled(true); await f.api.ready;
  assert.equal(f.api.enabled(), true);
  f.values.set(KEY, JSON.stringify({version: 1, confirmed: false, enabled: false}));
  for (const fn of f.eventListeners.storage) fn({key: KEY});
  assert.equal(f.api.setEnabled(true), false);
  assert.equal(f.api.enabled(), false);
  assert.equal(f.created.length, f.revoked.length);
});

test('enabling rereads storage, so another tab’s removed pair cannot return even if its preference write failed', async () => {
  const f = fixture({initialPack: pack(), confirmed: true}); await f.api.ready;
  f.api.setEnabled(false); await f.store.clear();
  assert.equal(f.api.setEnabled(true), true);
  await f.api.ready;
  assert.equal(f.api.enabled(), false);
  assert.equal(f.api.url('wrong'), '');
  assert.equal(JSON.parse(f.values.get(KEY)).confirmed, false);
});

test('file size bound follows configured pack limit without attempting oversized reads', async () => {
  const f = fixture({maxFileBytes: 128}); await f.api.ready;
  let reads = 0;
  assert.equal(await f.api.previewFile({size: 129, async text() {reads++; return 'four';}}), false);
  assert.equal(reads, 0);
  assert.equal(await f.api.previewFile({size: 128, async text() {reads++; return 'four';}}), true);
  assert.equal(reads, 1);
});

test('automatic delivery becomes eligible only after a clean read and accepts without any preview or confirmation', async () => {
  const f = fixture();
  assert.equal(f.api.wantsDelivery(), false);
  await f.api.ready;
  assert.equal(f.api.wantsDelivery(), true);
  assert.equal(await f.api.acceptDelivery('five'), true);
  assert.equal(f.api.enabled(), true);
  assert.equal(f.api.wantsDelivery(), false);
  assert.equal(Object.keys(f.stored()).length, 5);
  assert.match(f.api.url('winter'), /^blob:/);
  assert.doesNotMatch(f.mount.innerHTML, /Kasutan neid pilte|Pildid ei ole veel kasutusel/);
  assert.match(f.mount.innerHTML, /Taastan pildid failist \(valikuline\)/);
  assert.deepEqual([...new Set(f.writes)], [KEY]);
});

test('automatic delivery cannot override any explicit, malformed, unavailable or existing local state', async () => {
  for (const value of ['{broken', '', JSON.stringify({version: 1, confirmed: false, enabled: false}), JSON.stringify({version: 1, confirmed: false, enabled: false, removed: true})]) {
    const f = fixture(); await f.api.ready; f.values.set(KEY, value);
    assert.equal(f.api.wantsDelivery(), false);
    assert.equal(await f.api.acceptDelivery('five'), false);
    assert.equal(f.saves.length, 0);
  }
  const failed = fixture({store: {async read() {throw Error('corrupt');}, async saveIfAbsent() {throw Error('must not save');}}});
  await failed.api.ready; assert.equal(failed.api.wantsDelivery(), false);
  const local = fixture({initialPack: pack(), confirmed: true}); await local.api.ready;
  assert.equal(await local.api.acceptDelivery('five'), false);
  assert.equal(Object.keys(local.stored()).length, 2);
});

test('off during automatic decode or save wins, and never causes a later download', async () => {
  const f = fixture(); await f.api.ready;
  const decodeWait = deferred(); f.options.decode = () => decodeWait.promise;
  const first = f.api.acceptDelivery('five'); f.api.setEnabled(false); decodeWait.resolve(true);
  assert.equal(await first, false); assert.equal(f.saves.length, 0); assert.equal(f.api.wantsDelivery(), false);
  const other = fixture(); await other.api.ready;
  const saveWait = deferred(), original = other.store.saveIfAbsent;
  other.store.saveIfAbsent = async value => {await saveWait.promise; return original(value);};
  const second = other.api.acceptDelivery('five'); await tick(); other.api.setEnabled(false); saveWait.resolve(true);
  assert.equal(await second, false);
  assert.equal(other.api.enabled(), false); assert.equal(other.api.wantsDelivery(), false);
  assert.equal(Object.keys(other.stored()).length, 5);
  assert.equal(other.api.setEnabled(true), true); await other.api.ready; assert.equal(other.api.enabled(), true);
});

test('explicit removal during automatic save clears the committed pack afterwards', async () => {
  const f = fixture(); await f.api.ready;
  const wait = deferred(), original = f.store.saveIfAbsent;
  f.store.saveIfAbsent = async value => {await wait.promise; return original(value);};
  const delivery = f.api.acceptDelivery('five'); await tick();
  const removing = f.api.remove(); wait.resolve(true);
  assert.equal(await delivery, false); assert.equal(await removing, true);
  assert.equal(f.stored(), null); assert.equal(f.api.enabled(), false); assert.equal(f.api.wantsDelivery(), false);
  assert.equal(f.created.length, f.revoked.length);
  assert.equal(JSON.parse(f.values.get(KEY)).removed, true);
});

test('manual preview/import wins races with automatic delivery without being overwritten', async () => {
  const f = fixture(); await f.api.ready;
  const decodeWait = deferred(); let decoding = 0;
  f.options.decode = () => ++decoding <= 5 ? decodeWait.promise : Promise.resolve(true);
  const delivery = f.api.acceptDelivery('five');
  assert.equal(await f.api.previewText('two'), true);
  decodeWait.resolve(true); assert.equal(await delivery, false);
  assert.equal(f.saves.length, 0);
  assert.match(f.mount.innerHTML, /Kasutan neid pilte/);
  assert.equal(await f.api.confirmPreview(), true);
  assert.equal(Object.keys(f.stored()).length, 2);
  const other = fixture(); await other.api.ready;
  const original = other.store.saveIfAbsent, manual = pack();
  other.store.saveIfAbsent = async value => {await other.store.save(manual); return original(value);};
  assert.equal(await other.api.acceptDelivery('five'), false);
  assert.equal(other.stored(), manual);
  assert.equal(Object.keys(other.stored()).length, 2);
});

test('automatic failures preserve study-independent state and never enable partial photos', async () => {
  const f = fixture(); await f.api.ready;
  assert.equal(await f.api.acceptDelivery('remote-url'), false); assert.equal(f.saves.length, 0);
  f.options.decode = async () => {throw Error('bad JPEG');};
  assert.equal(await f.api.acceptDelivery('five'), false); assert.equal(f.saves.length, 0);
  f.options.decode = async () => true;
  f.store.saveIfAbsent = async () => {throw Error('IDB write failed');};
  assert.equal(await f.api.acceptDelivery('five'), false);
  assert.equal(f.api.enabled(), false); assert.equal(f.api.wantsDelivery(), false);
  const other = fixture(); await other.api.ready;
  other.storage.setItem = () => {throw Error('preference write failed');};
  assert.equal(await other.api.acceptDelivery('five'), false);
  assert.equal(other.api.enabled(), false); assert.equal(other.api.wantsDelivery(), false);
  assert.equal(other.created.length, other.revoked.length);
});

test('restart after committed pack but before preference completes authorised setup; explicit off never recovers', async () => {
  const f = fixture({initialPack: pack(true, true)}); await f.api.ready;
  assert.equal(f.api.enabled(), true); assert.equal(f.api.wantsDelivery(), false);
  assert.match(f.api.url('winter'), /^blob:/);
  const off = fixture({initialPack: pack(true, true), confirmed: false, on: false}); await off.api.ready;
  assert.equal(off.api.enabled(), false); assert.equal(off.created.length, 0);
  assert.equal(off.api.wantsDelivery(), false);
});

test('explicit opt-out during interrupted-commit recovery decode wins without a second delivery', async () => {
  const wait = deferred(), f = fixture({initialPack: pack(true, true), decode: () => wait.promise});
  await tick(); f.api.setEnabled(false); wait.resolve(true); await f.api.ready;
  assert.equal(f.api.enabled(), false); assert.equal(f.api.wantsDelivery(), false);
  assert.equal(f.created.length, f.revoked.length);
  assert.equal(JSON.parse(f.values.get(KEY)).enabled, false);
});

test('cross-tab removal during an automatic transaction still clears the eventual commit', async () => {
  const f = fixture(); await f.api.ready;
  const wait = deferred(), original = f.store.saveIfAbsent;
  f.store.saveIfAbsent = async value => {await wait.promise; return original(value);};
  const delivery = f.api.acceptDelivery('five'); await tick();
  f.values.set(KEY, JSON.stringify({version: 1, confirmed: false, enabled: false, removed: true}));
  for (const fn of f.eventListeners.storage) fn({key: KEY});
  wait.resolve(true); assert.equal(await delivery, false);
  assert.equal(f.stored(), null); assert.equal(f.api.enabled(), false); assert.equal(f.api.wantsDelivery(), false);
  assert.equal(f.created.length, f.revoked.length);
});

test('source contains no network/canonical writes or photos; only progress has import controls', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/family-photos.js'), 'utf8');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|StudySync|BackupStore|https?:|data:image|\.focus\(/);
  for (const page of ['imat', 'quant', 'ielts', 'videos', 'progress']) {
    const html = fs.readFileSync(path.join(__dirname, '../src', page + '.html'), 'utf8');
    assert.ok(html.includes('href="./family-photos.css"'));
    assert.ok(html.indexOf('src="./family-photo-store.js"') < html.indexOf('src="./family-photos.js"'));
    assert.ok(html.indexOf('src="./family-photos.js"') < html.indexOf('src="./encouragement.js"'));
    assert.equal(html.includes('data-family-photo-preferences'), page === 'progress');
  }
  const css = fs.readFileSync(path.join(__dirname, '../src/family-photos.css'), 'utf8');
  assert.match(css, /max-height: 260px/);
  assert.doesNotMatch(css, /position:\s*(fixed|absolute)|animation:|transition:/);
});
