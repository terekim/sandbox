// Scenes live on the device in IndexedDB. Nothing leaves the phone.

const DB = 'daycorder', ST = 'scenes';
let dbp = null;

function open() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}

function tx(mode, fn) {
  return open().then(db => new Promise((res, rej) => {
    const t = db.transaction(ST, mode);
    const s = t.objectStore(ST);
    const r = fn(s);
    t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
    t.onerror = () => rej(t.error);
  }));
}

export const all = () => tx('readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => x.at - y.at));
export const put = scene => tx('readwrite', s => s.put(scene));
export const del = id => tx('readwrite', s => s.delete(id));

try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
