const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/family-photo-store.js');
const Backup = require('../src/backup-model.js');
const bytes = suffix => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, suffix, 0xff, 0xd9]);
const blob = suffix => new Blob([bytes(suffix)], {type: 'image/jpeg'});
const pack = () => ({wrong: blob(1), surprise: blob(2)});
const entry = (id, suffix) => ({id, mime: 'image/jpeg', data: Buffer.from(bytes(suffix)).toString('base64')});
const document = () => ({format: S.FORMAT, version: 1, images: [entry('wrong', 1), entry('surprise', 2)]});
const encoded = value => JSON.stringify(value);
const tick = () => new Promise(resolve => setImmediate(resolve));

// An isolated transactional IDB double. Writes remain staged until commit,
// allowing request success followed by quota/transaction failure to be tested.
function database(initial, {manual = false, abortWrite = false, blocked = false, openError = false} = {}) {
  const records = new Map(initial === undefined ? [] : [[S.RECORD_KEY, initial]]);
  records.set('unrelated-private-key', 'preserve');
  const opened = [], transactions = [];
  let closes = 0;
  const db = {
    objectStoreNames: {contains: name => name === S.STORE_NAME},
    close() { closes++; },
    transaction(name, mode) {
      assert.equal(name, S.STORE_NAME);
      let result, change = null;
      const request = {}, tx = {error: null};
      const store = {
        get(key) { result = records.get(key); return request; },
        getKey(key) { result = records.has(key) ? key : undefined; return request; },
        put(value, key) { change = () => records.set(key, value); result = key; return request; },
        delete(key) { change = () => records.delete(key); result = undefined; return request; }
      };
      tx.objectStore = selected => { assert.equal(selected, S.STORE_NAME); return store; };
      tx.abort = () => { tx.error = Error('Transaction aborted'); tx.onabort?.(); };
      tx.commit = () => { change?.(); tx.oncomplete?.(); };
      transactions.push(tx);
      queueMicrotask(() => {
        request.result = result;
        request.onsuccess?.();
        if (mode === 'readwrite' && abortWrite) {
          tx.error = Error('Quota failure after successful request');
          tx.onabort?.();
        } else if (!manual) tx.commit();
      });
      return tx;
    }
  };
  const api = {open(name, version) {
    opened.push({name, version});
    const opening = {};
    queueMicrotask(() => {
      if (blocked) { opening.onblocked?.(); return; }
      if (openError) { opening.error = Error('Storage unavailable'); opening.onerror?.(); return; }
      opening.result = db; opening.onsuccess?.();
    });
    return opening;
  }};
  return {api, records, opened, transactions, get closes() { return closes; }};
}
const stored = images => ({format: S.FORMAT, version: S.VERSION, images});

test('dedicated two-photo document becomes JPEG blobs without keeping data URLs', async () => {
  const result = S.parse(encoded(document()));
  assert.deepEqual(Object.keys(result).sort(), ['surprise', 'wrong']);
  assert.equal(result.wrong.type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await result.surprise.arrayBuffer()), bytes(2));
  const reversed = document(); reversed.images.reverse();
  assert.deepEqual(new Uint8Array(await S.parse(encoded(reversed)).wrong.arrayBuffer()), bytes(1));
});

test('rejects arbitrary JSON, other versions, missing/duplicate slots and unknown fields', () => {
  const cases = [null, [], {}, {...document(), version: 2}, {...document(), url: 'https://example.test'},
    {...document(), images: [entry('wrong', 1)]},
    {...document(), images: [entry('wrong', 1), entry('wrong', 2)]},
    {...document(), images: [entry('wrong', 1), entry('other', 2)]},
    {...document(), images: [{...entry('wrong', 1), label: 'unknown'}, entry('surprise', 2)]}];
  for (const value of cases) assert.throws(() => S.parse(encoded(value)));
  assert.throws(() => S.parse('not json'));
  assert.throws(() => S.parse(null));
  assert.throws(() => S.parse(encoded(document()).replace('"version":1', '"version":1,"__proto__":{}')));
});

test('rejects remote URLs, SVG, data URLs and non-JPEG bytes even with a JPEG MIME label', () => {
  for (const data of ['https://example.test/photo.jpg', 'data:image/jpeg;base64,' + entry('wrong', 1).data,
    Buffer.from('<svg onload="alert(1)"></svg>').toString('base64'), '%%%%', 'AAAA=', 'AAAA====']) {
    const value = document(); value.images[0].data = data;
    assert.throws(() => S.parse(encoded(value)));
  }
  const value = document(); value.images[0].mime = 'image/svg+xml';
  assert.throws(() => S.parse(encoded(value)));
});

test('requires JPEG start and end markers, and bounds decoded image size before saving', () => {
  for (const invalid of [[0xff, 0xd8, 0xff, 1, 2], [1, 2, 3, 0xff, 0xd9], []]) {
    const value = document(); value.images[0].data = Buffer.from(invalid).toString('base64');
    assert.throws(() => S.parse(encoded(value)));
  }
  const tooLarge = Buffer.alloc(S.MAX_IMAGE_BYTES + 1);
  tooLarge.set([0xff, 0xd8, 0xff]); tooLarge.set([0xff, 0xd9], tooLarge.length - 2);
  const value = document(); value.images[0].data = tooLarge.toString('base64');
  assert.throws(() => S.parse(encoded(value)), /bounded|encoding/);
  assert.throws(() => S.parse(' '.repeat(S.MAX_TEXT_CHARS + 1)), /too large/);
});

test('absent private photos return null without creating a study record', async () => {
  const db = database(), result = await S.create({indexedDB: db.api}).read();
  assert.equal(result, null); assert.equal(db.records.has(S.RECORD_KEY), false);
  assert.deepEqual(db.opened, [{name: S.DB_NAME, version: S.VERSION}]);
  assert.equal(db.closes, 1);
  assert.equal(Backup.keys.includes(S.DB_NAME), false);
  assert.equal(Backup.keys.includes(S.RECORD_KEY), false);
  assert.throws(() => Backup.parse(encoded(document())), /not a Study Pocket backup/);
});

test('a valid pair saves and reads atomically in the separate private store', async () => {
  const old = stored(pack()), db = database(old), store = S.create({indexedDB: db.api});
  const next = {wrong: blob(3), surprise: blob(4)};
  await store.save(next);
  const result = await store.read();
  assert.deepEqual(new Uint8Array(await result.wrong.arrayBuffer()), bytes(3));
  assert.deepEqual(new Uint8Array(await result.surprise.arrayBuffer()), bytes(4));
  assert.equal(db.records.get('unrelated-private-key'), 'preserve');
  assert.deepEqual(Object.keys(db.records.get(S.RECORD_KEY)), ['format', 'version', 'images']);
});

test('automatic delivery inserts only when absent, in one transaction, and resolves after commit', async () => {
  const db = database(undefined, {manual: true}), store = S.create({indexedDB: db.api});
  let resolved = false;
  const pending = store.saveIfAbsent(pack()).then(value => { resolved = true; return value; });
  await tick();
  assert.equal(db.transactions.length, 1); assert.equal(db.records.has(S.RECORD_KEY), false); assert.equal(resolved, false);
  db.transactions[0].commit(); assert.equal(await pending, true);
  assert.ok(db.records.get(S.RECORD_KEY).images.wrong instanceof Blob);
  assert.equal(db.records.get('unrelated-private-key'), 'preserve');
});

test('automatic delivery preserves every existing local record, including malformed or future records', async () => {
  for (const existing of [stored(pack()), null, {...stored(pack()), version: 2}, 'corrupt', undefined]) {
    const db = database(); db.records.set(S.RECORD_KEY, existing);
    assert.equal(await S.create({indexedDB: db.api}).saveIfAbsent(pack()), false);
    assert.equal(db.transactions.length, 1); assert.equal(db.records.get(S.RECORD_KEY), existing);
    assert.equal(db.records.has(S.RECORD_KEY), true);
  }
});

test('failed or invalid automatic delivery leaves the store absent and unrelated records intact', async () => {
  const db = database(undefined, {abortWrite: true});
  await assert.rejects(S.create({indexedDB: db.api}).saveIfAbsent(pack()), /Quota failure/);
  assert.equal(db.records.has(S.RECORD_KEY), false); assert.equal(db.records.get('unrelated-private-key'), 'preserve');
  const invalid = database();
  await assert.rejects(S.create({indexedDB: invalid.api}).saveIfAbsent({wrong: blob(1)}));
  assert.equal(invalid.opened.length, 0);
});

test('successful put request does not report saved before the transaction commits', async () => {
  const old = stored(pack()), db = database(old, {manual: true});
  let resolved = false;
  const promise = S.create({indexedDB: db.api}).save({wrong: blob(5), surprise: blob(6)}).then(() => { resolved = true; });
  await tick();
  assert.equal(resolved, false); assert.equal(db.records.get(S.RECORD_KEY), old);
  assert.equal(db.transactions.length, 1);
  db.transactions[0].commit(); await promise;
  assert.equal(resolved, true); assert.notEqual(db.records.get(S.RECORD_KEY), old);
  assert.equal(db.closes, 1);
});

test('abort after successful write request preserves both earlier photos', async () => {
  const old = stored(pack()), db = database(old, {abortWrite: true});
  await assert.rejects(S.create({indexedDB: db.api}).save({wrong: blob(7), surprise: blob(8)}), /Quota failure/);
  assert.equal(db.records.get(S.RECORD_KEY), old);
  assert.equal(db.records.get(S.RECORD_KEY).images.wrong, old.images.wrong);
  assert.equal(db.records.get(S.RECORD_KEY).images.surprise, old.images.surprise);
  assert.equal(db.closes, 1);
});

test('invalid replacements never open a write transaction or alter existing photos', async () => {
  for (const invalid of [{wrong: blob(1)}, {...pack(), extra: blob(2)},
    {wrong: new Blob(['not a JPEG'], {type: 'image/jpeg'}), surprise: blob(2)},
    {wrong: new Blob([bytes(1)], {type: 'image/svg+xml'}), surprise: blob(2)}]) {
    const old = stored(pack()), db = database(old);
    await assert.rejects(S.create({indexedDB: db.api}).save(invalid));
    assert.equal(db.opened.length, 0); assert.equal(db.records.get(S.RECORD_KEY), old);
  }
});

test('corrupt and future saved data are reported without deleting or replacing it', async () => {
  for (const bad of [null, {...stored(pack()), version: 2}, stored({wrong: blob(1)}),
    stored({wrong: 'https://example.test', surprise: blob(2)})]) {
    const db = database(bad);
    await assert.rejects(S.create({indexedDB: db.api}).read());
    assert.equal(db.records.get(S.RECORD_KEY), bad);
  }
});

test('unavailable or blocked storage rejects without affecting practice storage', async () => {
  await assert.rejects(S.create({indexedDB: undefined}).read());
  for (const options of [{blocked: true}, {openError: true}]) {
    const old = stored(pack()), db = database(old, options);
    await assert.rejects(S.create({indexedDB: db.api}).save(pack()), /busy|unavailable/);
    assert.equal(db.records.get(S.RECORD_KEY), old);
  }
});

test('clear removes only the private current pair and preserves unrelated data', async () => {
  const db = database(stored(pack())), store = S.create({indexedDB: db.api});
  await store.clear();
  assert.equal(await store.read(), null);
  assert.equal(db.records.get('unrelated-private-key'), 'preserve');
});

test('failed clearing transaction preserves the existing pair', async () => {
  const old = stored(pack()), db = database(old, {abortWrite: true});
  await assert.rejects(S.create({indexedDB: db.api}).clear(), /Quota failure/);
  assert.equal(db.records.get(S.RECORD_KEY), old);
});

test('four-photo pack includes the optional Italy pair and survives store roundtrip', async () => {
  const value = document(); value.images.push(entry('italy1', 3), entry('italy2', 4));
  value.images.reverse();
  const parsed = S.parse(encoded(value)), db = database(), store = S.create({indexedDB: db.api});
  assert.deepEqual(Object.keys(parsed).sort(), ['italy1', 'italy2', 'surprise', 'wrong']);
  assert.equal(S.MAX_IMAGE_BYTES, 2 * 1024 * 1024);
  assert.equal(S.MAX_TOTAL_BYTES, 10 * 1024 * 1024);
  await store.save(parsed);
  const saved = await store.read();
  assert.deepEqual(new Uint8Array(await saved.italy1.arrayBuffer()), bytes(3));
  assert.deepEqual(new Uint8Array(await saved.italy2.arrayBuffer()), bytes(4));
  assert.deepEqual(new Uint8Array(await saved.wrong.arrayBuffer()), bytes(1));
  assert.deepEqual(new Uint8Array(await saved.surprise.arrayBuffer()), bytes(2));
});

test('Italy photos must appear together and cannot replace either required reaction slot', async () => {
  for (const entries of [
    [entry('wrong', 1), entry('surprise', 2), entry('italy1', 3)],
    [entry('wrong', 1), entry('italy1', 3)],
    [entry('italy1', 3), entry('italy2', 4)],
    [entry('wrong', 1), entry('surprise', 2), entry('italy1', 3), entry('italy1', 4)],
    [entry('wrong', 1), entry('surprise', 2), entry('italy1', 3), entry('other', 4)]
  ]) assert.throws(() => S.parse(encoded({...document(), images: entries})));
  for (const invalid of [
    {...pack(), italy1: blob(3)}, {wrong: blob(1), italy1: blob(3)},
    {italy1: blob(3), italy2: blob(4)}, {...pack(), italy1: blob(3), italy2: blob(4), other: blob(5)}
  ]) {
    const old = stored(pack()), db = database(old);
    await assert.rejects(S.create({indexedDB: db.api}).save(invalid));
    assert.equal(db.opened.length, 0); assert.equal(db.records.get(S.RECORD_KEY), old);
  }
});

test('four-photo replacement is atomic and a later two-photo pack remains compatible', async () => {
  const old = stored(pack()), four = {...pack(), italy1: blob(3), italy2: blob(4)};
  const failed = database(old, {abortWrite: true});
  await assert.rejects(S.create({indexedDB: failed.api}).save(four), /Quota failure/);
  assert.equal(failed.records.get(S.RECORD_KEY), old);
  const db = database(old, {manual: true});
  const store = S.create({indexedDB: db.api}), pending = store.save(four);
  await tick(); assert.equal(db.records.get(S.RECORD_KEY), old);
  db.transactions[0].commit(); await pending;
  assert.deepEqual(Object.keys(db.records.get(S.RECORD_KEY).images), ['wrong', 'surprise', 'italy1', 'italy2']);
  const replacement = store.save(pack()); await tick();
  assert.ok(db.records.get(S.RECORD_KEY).images.italy1);
  db.transactions[1].commit(); await replacement;
  assert.deepEqual(Object.keys(db.records.get(S.RECORD_KEY).images), ['wrong', 'surprise']);
  assert.equal(db.records.get('unrelated-private-key'), 'preserve');
});

test('winter is independently optional in three- and five-photo packs', async () => {
  for (const includeItaly of [false, true]) {
    const value = document();
    if (includeItaly) value.images.push(entry('italy1', 3), entry('italy2', 4));
    value.images.push(entry('winter', 5));
    const parsed = S.parse(encoded(value)), db = database(), store = S.create({indexedDB: db.api});
    assert.equal(Object.keys(parsed).length, includeItaly ? 5 : 3);
    await store.save(parsed);
    const saved = await store.read();
    assert.deepEqual(new Uint8Array(await saved.winter.arrayBuffer()), bytes(5));
    assert.equal(Object.prototype.hasOwnProperty.call(saved, 'italy1'), includeItaly);
    assert.equal(Object.prototype.hasOwnProperty.call(saved, 'italy2'), includeItaly);
    assert.equal(db.records.get('unrelated-private-key'), 'preserve');
  }
});

test('winter cannot replace required slots, duplicate itself or waive the Italy pair rule', async () => {
  for (const entries of [
    [entry('wrong', 1), entry('winter', 5)],
    [entry('wrong', 1), entry('surprise', 2), entry('winter', 5), entry('winter', 6)],
    [entry('wrong', 1), entry('surprise', 2), entry('italy1', 3), entry('winter', 5)],
    [entry('wrong', 1), entry('surprise', 2), entry('italy1', 3), entry('italy2', 4), entry('winter2', 5)]
  ]) assert.throws(() => S.parse(encoded({...document(), images: entries})));
  for (const invalid of [
    {wrong: blob(1), winter: blob(5)}, {...pack(), italy1: blob(3), winter: blob(5)},
    {...pack(), winter2: blob(5)}
  ]) {
    const old = stored(pack()), db = database(old);
    await assert.rejects(S.create({indexedDB: db.api}).save(invalid));
    assert.equal(db.opened.length, 0); assert.equal(db.records.get(S.RECORD_KEY), old);
  }
});

test('failed five-photo write retains the entire earlier pack including its Italy pair', async () => {
  const old = stored({...pack(), italy1: blob(3), italy2: blob(4)}), db = database(old, {abortWrite: true});
  await assert.rejects(S.create({indexedDB: db.api}).save({...old.images, winter: blob(5)}), /Quota failure/);
  assert.equal(db.records.get(S.RECORD_KEY), old);
  assert.equal(db.records.get(S.RECORD_KEY).images.winter, undefined);
});
