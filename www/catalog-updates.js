// A single record keeps rules and their illustrations from different releases apart.
async function syncMobileCatalog(apply) {
  if (!['android','ios'].includes(globalThis.Capacitor?.getPlatform?.())) return;
  const feed = 'https://martinconstant.com/jeux/catalog-v1.json';
  function decode(raw) {
    const snapshot = JSON.parse(raw);
    if (snapshot.version !== 1 || !Array.isArray(snapshot.games) || !snapshot.games.length) throw Error('Catalogue incompatible');
    const ids = new Set();
    for (const game of snapshot.games) {
      if (typeof game.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game.id) || ids.has(game.id)) throw Error('Identifiant invalide');
      ids.add(game.id);
      for (const name of validateGameData(game)) {
        if (!Object.hasOwn(snapshot.artwork, name)) throw Error('Illustration absente');
      }
    }
    for (const [key, data] of Object.entries(snapshot.artwork)) {
      if (!/^[a-z0-9-]+\.(svg|png|jpg|webp)$/.test(key) || typeof data !== 'string' ||
          !/^data:image\/(svg\+xml|png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(data)) throw Error('Image invalide');
    }
    return snapshot;
  }
  let db, previous;
  try {
    db = await new Promise((resolve,reject) => {
      const open = indexedDB.open('premier-tour-catalog',1);
      open.onupgradeneeded = () => open.result.createObjectStore('snapshots');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const raw = await new Promise((resolve,reject) => {
      const read = db.transaction('snapshots').objectStore('snapshots').get('v1');
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
    if (raw) { apply(decode(raw)); previous = raw; }
  } catch { /* The bundled catalogue also works on the first offline launch. */ }
  let busy = false;
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(feed,{cache:'no-cache',credentials:'omit',signal:controller.signal});
      if (!res.ok) return;
      const raw = await res.text();
      if (raw === previous) return;
      const next = decode(raw);
      if (db) {
        await new Promise((resolve,reject) => {
          const tx = db.transaction('snapshots','readwrite');
          tx.oncomplete = resolve;
          tx.onabort = () => reject(tx.error);
          tx.objectStore('snapshots').put(raw,'v1');
        });
      }
      apply(next);
      previous = raw;
    } catch { /* A failed transfer leaves the last complete catalogue available. */ }
    finally { clearTimeout(timeout); busy=false; }
  }
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('online',refresh);
  await refresh();
}
