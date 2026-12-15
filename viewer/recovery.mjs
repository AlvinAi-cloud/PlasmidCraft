import { uuid as makeUuid } from "./identity.mjs";
// Recovery has its own private store. No native files are opened or overwritten.
const dbName = "plasmidcraft.recovery";
const storeName = "sessions";
const lockPrefix = "pcraft.workspace.";
const maxAge = 14 * 86400000;
const maxSize = 128 * 1024 * 1024;

function openStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
async function access(mode, action) {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = action(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Recovery storage unavailable."));
    });
  } finally {
    db.close();
  }
}

// Read one document set at a time. A few large interrupted sessions should
// not require several copies of every sequence in memory at startup.
const sessionIds = () => access("readonly", s => s.getAllKeys());
export const readSession = id => access("readonly", s => s.get(id));
export const removeSession = id => access("readwrite", s => s.delete(id));
export function storeSession(entry) {
  if (new TextEncoder().encode(JSON.stringify(entry)).length > maxSize)
    throw new Error("Recovery snapshot exceeds 128 MB. Save documents manually.");
  return access("readwrite", s => s.put(entry));
}

export class Recovery {
  constructor({ collect, status, error }) {
    this.collect = collect;
    this.status = status;
    this.error = error;
    this.id = makeUuid();
    this.serial = Promise.resolve();
    this.enabled = true;
    this.stopped = false;
    this.last = "";
    this.existing = false;
    this.timer = 0;
    this.changes = false;
  }
  async previous() {
    // A live second app window may be backing up into the same WebView profile.
    // Exclude its session from both recovery prompts and expiry cleanup.
    const locks = globalThis.navigator?.locks;
    const valid = [];
    for (const id of await sessionIds()) {
      if (id === this.id) continue;
      // Probe only the known lock. Some WebViews lack LockManager.query().
      if (locks?.request) {
        const available = await locks.request(lockPrefix + id, { ifAvailable: true },
          lock => !!lock).catch(() => true);
        if (!available) continue;
      }
      const entry = await readSession(id);
      if (!entry || entry.version !== 1 || !Number.isFinite(entry.time)) continue;
      if (entry.time < Date.now() - maxAge) await removeSession(id);
      else valid.push({id, time:entry.time});
    }
    return valid.sort((a, b) => b.time - a.time);
  }
  start(enabled) {
    this.enabled = enabled;
    const locks = globalThis.navigator?.locks;
    if (locks) {
      const closed = new Promise(resolve => {this.releaseLock = resolve;});
      locks.request(lockPrefix + this.id, () => closed).catch(() => {});
      globalThis.addEventListener("pagehide",event=>{
        if (!event.persisted) this.releaseLock();
      });
    }
    this.interval = setInterval(() => {
      if (!this.stopped && this.enabled && this.changes) this.checkpoint();
    }, 30000);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.changes) this.checkpoint();
    });
  }
  schedule() {
    if (!this.enabled || this.stopped) return;
    this.changes = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.checkpoint(), 3000);
  }
  checkpoint(force = false) {
    clearTimeout(this.timer);
    if (this.stopped || !this.enabled) return Promise.resolve(false);
    this.changes = false;
    this.serial = this.serial.then(async () => {
      if (this.stopped || !this.enabled) return false;
      const payload = this.collect();
      if (!payload) {
        if (this.existing) await removeSession(this.id);
        this.existing = false;
        this.last = "";
        this.status(null);
        return true;
      }
      const { signature, snapshot } = payload;
      if (!force && this.last === signature) return true;
      const time = Date.now();
      await storeSession({ id: this.id, version: 1, time, ...snapshot() });
      this.last = signature;
      this.existing = true;
      this.status(time);
      return true;
    }).catch(err => {
      this.changes = true;
      this.error(err);
      return false;
    });
    return this.serial;
  }
  async clear(stop = false) {
    this.stopped = stop;
    this.changes = false;
    clearTimeout(this.timer);
    await this.serial;
    try {
      if (this.existing) await removeSession(this.id);
      this.existing = false;
      this.last = "";
      this.status(null);
    } catch (err) {
      this.stopped = false;
      this.schedule();
      throw err;
    }
    // Keep the active-session lock until pagehide, even if native close fails.
  }
  resume() {
    this.stopped = false;
    this.schedule();
  }
}

// Only copy primitive form values known to the current version. Editors, workers,
// previews, source paths, user scripts and account settings are deliberately excluded.
export function formState(source) {
  return Object.fromEntries(Object.entries(source).filter(([key, v]) =>
    !/^(sourceId|docId|queryId|report|preview|token|script|credential|apiKey|projectPath|path|password|secret|connection|authorization|__proto__|constructor|prototype)$/i.test(key) &&
    ((typeof v === "string" && v.length <= 100000) || typeof v === "boolean" || Number.isFinite(v))));
}
export function restoreForm(target, saved) {
  if (!saved || typeof saved !== "object") return;
  for (const [key, v] of Object.entries(formState(saved)))
    if (Object.hasOwn(target, key) && typeof v === typeof target[key])
      target[key] = v;
}
