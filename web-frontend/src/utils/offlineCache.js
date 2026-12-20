// Simple IndexedDB-based offline cache for conversation messages
// Store: conversations (key -> { key, messages, updatedAt })

const DB_NAME = 'chatCache';
const DB_VERSION = 1;
const STORE_CONVERSATIONS = 'conversations';

let dbPromise;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_CONVERSATIONS)) {
        db.createObjectStore(STORE_CONVERSATIONS, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

export async function initDB() {
  try {
    await openDB();
  } catch (e) {
    // no-op
  }
}

export async function saveConversationMessages(key, messages) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CONVERSATIONS, 'readwrite');
      const store = tx.objectStore(STORE_CONVERSATIONS);
      const req = store.put({ key, messages, updatedAt: Date.now() });
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return false;
  }
}

export async function getConversationMessages(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CONVERSATIONS, 'readonly');
      const store = tx.objectStore(STORE_CONVERSATIONS);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result?.messages || []);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return [];
  }
}

export function makeConversationKey(a, b) {
  // deterministic key regardless of order
  const [x, y] = [String(a), String(b)].sort();
  return `direct:${x}:${y}`;
}
