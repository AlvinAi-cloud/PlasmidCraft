import { uuid as makeUuid } from "./identity.mjs";
// Conversation data stays separate from document recovery, preferences and credentials.
// Each record carries a native connection scope. Older unscoped chats stay read-only.
const STORE = "chats";
export const OLD_HISTORY = "plasmidcraft.ai.conversation.v2";
export function connectionProfile(connection) {
  if (!connection) return "";
  return connection.provider === "chatgpt" ? connection.accountId : connection.profileId;
}
export function conversationScope(connection) {
  const id = connectionProfile(connection);
  return id ? JSON.stringify([connection.provider, id]) : "";
}
export function savedChatScope(connection) {
  return connection?.provider === "chatgpt" || connection?.remembered === true ? conversationScope(connection) : "";
}
export const newChat = () => ({
  version: 3, id:makeUuid(), name:"New conversation",
  messages:[], operations:[], attachments:[], results:[], time:Date.now()
});
export function legacyConversation() {
  try {
    const value = JSON.parse(localStorage.getItem(OLD_HISTORY));
    if (value?.version === 2 && Array.isArray(value.messages)) {
      return value.messages.filter(m => m && typeof m.text === "string").slice(-200)
        .map(m => (m.role === "user" ? "You" : "AI") + "\n" + m.text.slice(0,40000)).join("\n\n");
    }
  } catch {}
  return "";
}
function openStore() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open("plasmidcraft.conversations",1);
    req.onupgradeneeded = () => {
      const records = req.result.createObjectStore(STORE,{keyPath:["owner","id"]});
      records.createIndex("byAccount","owner");
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}
function transaction(db,mode,job) {
  return new Promise((resolve,reject) => {
      const tx = db.transaction(STORE,mode);
      const result = job(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Cannot open chat storage."));
  });
}

export class ChatArchive {
  queue = Promise.resolve();
  run(job) {
    if (!this.db) this.db = openStore().catch(err => { this.db = null; throw err; });
    // Schedule the transaction on the existing connection immediately. IDB serializes
    // overlapping writes, including a last attachment removal just before unload.
    const result = this.db.then(job);
    this.queue = Promise.allSettled([this.queue, result]).then(()=>{});
    return result;
  }
  read(owner) {
    if (!owner) return Promise.resolve([]);
    return this.run(async db => {
      const entries = await transaction(db,"readonly", s => s.index("byAccount").getAll(owner));
      return entries.filter(item => item?.owner === owner && item?.version === 3 &&
        typeof item.name === "string" && typeof item.id === "string" &&
        Array.isArray(item.messages)).sort((a,b) => b.time - a.time);
    });
  }
  clearDevice() {
    return this.run(db => transaction(db,"readwrite", store => store.clear()));
  }
  write(owner, entry, replacing) {
    if (!owner) return Promise.resolve();
    const snapshot = structuredClone({...entry, owner});
    return this.run(db => transaction(db,"readwrite", store => {
      if (replacing && replacing !== entry.id) store.delete([owner,replacing]);
      return store.put(snapshot);
    }));
  }
}

