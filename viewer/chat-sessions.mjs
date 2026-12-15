import { uuid as makeUuid } from "./identity.mjs";
import {ChatArchive, conversationScope, savedChatScope, newChat, OLD_HISTORY, legacyConversation} from "./chat-archive.mjs";
import {ConversationAttachments, documentKey, matchingRevision} from "./ai-conversation.mjs";
import {parseProject, serializeProject} from "./project.mjs";
import {choose} from "./decisions.mjs";

// The UI continues to own a single live request. Switching chats swaps only plain data.
// A completed write is tied to the account and chat that initiated it.
export class ChatSessions {
  archive = new ChatArchive();
  entries = new Map();
  drafts = new Map();
  inMemory = new Map();
  epoch = 0;
  owner = null;
  stored = "";
  constructor(ui) {this.ui = ui;}
  key() {
    const c = this.ui.connection;
    if (c && !c.profileId && c.provider !== "chatgpt") {
      // A bridge without native identity cannot claim saved conversations.
      c.profileId = makeUuid();
      c.temporaryScope = true;
    }
    return conversationScope(c);
  }
  sync() {
    const ui = this.ui, owner = this.key();
    if (this.owner === owner) return;
    const epoch = ++this.epoch;
    this.owner = owner;
    this.stored = ui.connection?.temporaryScope ? "" : savedChatScope(ui.connection);
    this.entries.clear();
    this.drafts.clear();
    this.inMemory.clear();
    ui.historyNotice = "";
    ui.historyLoading = false;
    this.open(newChat());
    if (!this.stored) return;
    ui.historyLoading = true;
    this.archive.read(this.stored).then(saved => {
      if (epoch !== this.epoch || owner !== this.key() || !saved.length) return;
      const fallback = this.current;
      this.entries.clear();
      for (const entry of saved) this.entries.set(entry.id,entry);
      try {this.open(saved[0]);} catch (error) {this.open(fallback);throw error;}
    }).catch(() => {
      if (epoch === this.epoch) ui.historyNotice = "Could not load saved conversations. Your previous data has been left in place.";
    }).finally(() => {
      if (epoch !== this.epoch) return;
      ui.historyLoading = false;
      if (ui.open) ui.renderConnected();
    });
  }
  open(entry) {
    const ui = this.ui;
    const attachments = new ConversationAttachments((entry.attachments || []).map(({id,project}) => {
      const record = parseProject(project);
      if (!record.documentUid || record.documentUid !== id) throw new Error("The saved attachment identity is invalid.");
      return {...record,id};
    }));
    const memory = this.inMemory.get(entry.id);
    if (memory) attachments.sent = new Map(memory.sent);
    ui.historyKey = entry.id;
    this.entries.set(entry.id,entry);
    ui.messages = entry.messages.filter(m => m && ["user","assistant"].includes(m.role) && typeof m.text === "string")
      .slice(-200).map(m => ({role:m.role, text:m.text.slice(0,40000)}));
    ui.operations = (entry.operations || []).filter(o => o && typeof o.detail === "string").slice(-24);
    ui.conversationAttachments = attachments;
    ui.attachedIds = new Set(this.drafts.get(entry.id)?.selection || []);
    ui.goal = this.drafts.get(entry.id)?.goal || "";
    ui.prompt = "";
    ui.context = null;
    ui.error = "";
    ui.operationStatus = ui.operations.length ? "Restored local operation history." : "";
    ui.resultDocuments = memory?.results || [];
    ui.toolOutputs = memory?.outputs || [];
    ui.renderedMessageCount = -1;
  }
  get current() {return this.entries.get(this.ui.historyKey);}
  save(replacing) {
    const ui = this.ui;
    if (!this.current || this.owner !== this.key() || ui.historyLoading) return;
    const current = this.current;
    const entry = {
      version:3,id:ui.historyKey,name:current.name,
      time: Math.max(Date.now(), (this.lastTime || 0)+1),
      messages:ui.messages.slice(-200),
      operations:ui.operations.slice(-24).map(({tool,detail,status}) => ({tool,detail,status})),
      attachments:[...ui.conversationAttachments.records].map(([id,r]) => ({id,project:serializeProject(r)})),
      results:[...(current.results || [])]
    };
    this.lastTime = entry.time;
    if (entry.name === "New conversation" && entry.messages.length)
      entry.name = entry.messages[0].text.replace(/\s+/g," ").trim().slice(0,55) || "Conversation";
    for (const doc of ui.resultDocuments) {
      if (!doc.documentUid) continue;
      if (!entry.results.some(x => x.id === doc.documentUid))
        entry.results.unshift({id:doc.documentUid,name:doc.name});
    }
    entry.results = entry.results.slice(0,50);
    this.entries.set(entry.id, entry);
    if (!this.stored) return;
    const epoch = this.epoch;
    return this.archive.write(this.stored,entry,replacing).catch(() => {
      if (epoch !== this.epoch) return;
      ui.historyNotice = "The latest changes to the conversation could not be saved on this device.";
      const notice = document.querySelector("#ai-history-notice");
      if (notice) notice.textContent = ui.historyNotice;
    });
  }
  switchTo(id) {
    const ui = this.ui;
    if (ui.pending || ui.historyLoading || ui.authBusy || this.owner !== this.key()) return;
    // Pressing + in an already empty chat should not fill the picker with blanks.
    if (!id && this.current?.name === "New conversation" && !ui.goal.trim() &&
      !ui.attachedIds.size && !ui.messages.length && !ui.conversationAttachments.records.size &&
      !ui.operations.length && !this.current.results?.length) return;
    const next = id ? this.entries.get(id) : newChat();
    if (!next) return;
    if (this.current) {
      this.drafts.set(ui.historyKey,{goal:ui.goal,selection:[...ui.attachedIds]});
      this.inMemory.set(ui.historyKey,{sent: ui.conversationAttachments.sent,results:ui.resultDocuments,outputs:ui.toolOutputs});
      this.save();
    }
    this.open(next);
    this.save();
    ui.renderConnected();
  }
  clear() {
    const ui = this.ui, old = ui.historyKey;
    this.entries.delete(old);
    this.drafts.delete(old);
    this.inMemory.delete(old);
    this.open(newChat());
    return this.save(old);
  }
  createHeader(disabled, e) {
    const ui = this.ui;
    const options = [...this.entries.values()].map(item =>
      '<option value="' + e(item.id) + '"' + (ui.historyKey === item.id ? ' selected' : '') + '>' + e(item.name) + '</option>');
    const target = document.querySelector("#ai-chat-controls");
    target.innerHTML = '<select id="ai-chat-picker" aria-label="Conversation" title="' + e(this.current?.name) + '" ' + disabled + '>' +
      options.join("") + '</select><button class="chat-action" title="Rename conversation" aria-label="Rename conversation" data-ai="chat-rename" ' + disabled +
      '><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 15 16 3l5 5L9 20H4zM14 5l5 5"/></svg></button>' +
      '<button class="chat-action" data-ai="chat-create" title="New conversation, keep this one" aria-label="New conversation" ' + disabled + '>+</button>';
  }
  rename() {
    const select = document.querySelector("#ai-chat-picker");
    const input = document.createElement("input");
    const current = this.current;
    if (!select || !current) return;
    input.id = "ai-chat-name";
    input.setAttribute("aria-label","Conversation name");
    input.maxLength = 100;
    input.value = current.name;
    let live = true;
    const finish = (save) => {
      if (!live || !input.isConnected || this.current !== current) return;
      live = false;
      const name = input.value.trim();
      if (save && name) { current.name = name; this.save(); }
      this.ui.renderConnected();
      document.querySelector("#ai-chat-picker")?.focus();
    };
    input.onkeydown = event => {
      event.stopPropagation();
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        finish(event.key === "Enter");
      }
    };
    input.onblur = () => finish(true);
    select.replaceWith(input);
    input.focus();
    input.select();
  }
  attachmentStatus(doc) {
    const copy = this.ui.conversationAttachments.records.get(documentKey(doc));
    if (!copy) return "";
    return matchingRevision(copy,doc) ? " · retained" : " · changed since attached";
  }
  resultList(e) {
    const ui = this.ui, docs = ui.api.documents();
    const links = (this.current?.results || []).filter(x => x && typeof x.id === "string" &&
      !ui.resultDocuments.some(d => d.documentUid === x.id));
    if (!links.length) return "";
    return '<details id="ai-earlier-results"><summary>Earlier results (' + links.length + ')</summary>' +
      links.map(x => {
        const open = docs.find(d => d.documentUid === x.id);
        return '<div class="ai-earlier-link">' + e(open?.name || x.name) + (open ?
          ' <button class="button" data-ai="open-uid-' + e(x.id) + '">Open</button>' : ' · Closed') + '</div>';
      }).join("") + '</details>';
  }
  async clearDevice() {
    const ui = this.ui;
    const blocked = () => ui.pending || ui.restoring || ui.authBusy || ui.historyLoading;
    if (blocked()) throw new Error("Wait for the current request or account change to finish.");
    const choice = await choose({
      title:"Delete local conversations?",
      message:"This permanently removes messages, attachments, drafts and result links for every AI account in this app profile. It includes earlier conversations. Open documents, saved files, sign-ins and the provider’s own records are unaffected.",
      actions:[["delete","Delete all conversations","danger"],["cancel","Cancel","primary"]]
    });
    if (choice !== "delete" || blocked()) return;
    ui.historyLoading = true;
    try {
      await this.archive.queue;
      await this.archive.clearDevice();
      this.epoch++;
      this.entries.clear();
      this.drafts.clear();
      this.inMemory.clear();
      this.open(newChat());
      ui.historyNotice = "";
      localStorage.removeItem(OLD_HISTORY);
      ui.api.toast("Local conversations deleted.");
    } finally {
      ui.historyLoading = false;
      ui.render();
    }
  }
  legacyLink() {
    return legacyConversation() ? '<button class="button" data-ai="legacy-history">Earlier conversation…</button>' : "";
  }
  async legacy() {
    const old = legacyConversation();
    if (!old) return;
    const choice = await choose({title:"Earlier local conversation",message:"This conversation came from a version without account labels. You can keep a text copy. These messages and attachments are excluded from new chats.",
      actions:[["remove","Delete old chat","danger"],["cancel","Keep"],["export","Export text…","primary"]]});
    if (choice === "export") await this.ui.api.platform.saveFile("PlasmidCraft_earlier_conversation.txt",old);
    if (choice === "remove") localStorage.removeItem(OLD_HISTORY);
  }
}
