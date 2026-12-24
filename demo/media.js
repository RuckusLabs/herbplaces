import { prefix } from './state';

// Persist files in this browser only. Blob URLs must be regenerated after a reload.
const ids = new Map();
const urls = new Map();

function files(action) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(prefix + 'media', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('files', 'readwrite');
      const result = action(tx.objectStore('files'));
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(result.result);
      db.close();
    };
  });
}

function objectUrl(id, file) {
  const url = URL.createObjectURL(file);
  ids.set(url, id);
  urls.set(id, url);
  return url;
}

export async function storeUpload(file) {
  const id = 'demo-file:' + crypto.randomUUID();
  await files(store => store.put(file, id));
  return objectUrl(id, file);
}

function mediaFields(profile) {
  return [[profile, 'logo'], [profile, 'banner'], ...profile.products.flatMap(product =>
    [[product, 'video'], ...product.images.map(image => [image, 'url'])])];
}

export function serialize(profile) {
  const stored = structuredClone(profile);
  for (const [item, key] of mediaFields(stored)) item[key] = ids.get(item[key]) || item[key];
  return stored;
}

export async function display(profile) {
  const copy = structuredClone(profile);
  for (const [item, key] of mediaFields(copy)) {
    const id = item[key];
    if (!id?.startsWith('demo-file:')) continue;
    if (!urls.has(id)) {
      const file = await files(store => store.get(id));
      if (file) objectUrl(id, file);
    }
    item[key] = urls.get(id) || '';
  }
  return copy;
}
