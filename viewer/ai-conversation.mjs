import { parseProject, serializeProject } from "./project.mjs";
import { recordToken } from "./workflow-common.mjs";
import { MAX_AI_TEMPLATES } from "./ai-tools.mjs";

export const documentKey = record => record?.documentUid || record?.id;
const revision = record => JSON.stringify([
  record.name, record.topology, record.sequence,
  record.features?.map(f=>[f.name,f.type,f.strand,f.segments,f.qualifiers || {}]),
  record.primers?.map(p=>[p.name,p.sequence,p.sites]),
]);
export const matchingRevision = (a,b) => !!a && !!b && revision(a) === revision(b);

// Retained attachments are immutable snapshots, independent of open editor tabs.
export class ConversationAttachments {
  constructor(records = []) {
    this.records = new Map();
    this.sent = new Map();
    this.add(records);
  }
  add(records) {
    const next = new Map(this.records);
    for (const record of records) {
      if (!record?.id || record.trace || !record.sequence?.length || record.sequence.length > 40000)
        throw new Error("Attach DNA plasmids of 1–40,000 bases.");
      const id = documentKey(record);
      const copy = parseProject(serializeProject({
        ...record, editHistory:undefined, alignments:undefined, comparisons:undefined,
      }));
      copy.id = id;
      next.set(id, copy);
    }
    if (next.size > MAX_AI_TEMPLATES)
      throw new Error(`This conversation can retain ${MAX_AI_TEMPLATES} attached plasmids. Clear conversation to start with different plasmids.`);
    if (JSON.stringify([...next.values()]).length > 2000000)
      throw new Error("Attached plasmid data exceeds the conversation limit. Use fewer or smaller documents.");
    this.records = next;
  }
  remove(id) {
    this.records.delete(id);
    this.sent.delete(id);
  }
  templates(activeId) {
    return [...this.records.values()].filter((r) => r.id !== activeId);
  }
  context(workspace, activeId) {
    const context = workspace.context({ includeDna: false });
    let sequenceBudget = 160000;
    const addSequence = (document, record, id) => {
      if (!document || !record) return;
      document.sequenceAvailableLocally = true;
      if (this.sent.get(id) !== recordToken({ ...record, id }) && record.sequence.length <= sequenceBudget) {
        document.sequence = record.sequence;
        sequenceBudget -= record.sequence.length;
      }
      else document.sequenceStatus = "Retained locally; use read_dna if the sequence is needed again.";
    };
    addSequence(context.document, workspace.draft, activeId || "working");
    for (const template of context.templates)
      addSequence(template, workspace.templates.get(template.id), template.id);
    return context;
  }
  markSent(context, workspace, activeId) {
    if (context.document?.sequence && workspace.draft)
      this.sent.set(activeId || "working", recordToken({ ...workspace.draft, id: activeId || "working" }));
    for (const template of context.templates)
      if (template.sequence)
        this.sent.set(template.id, recordToken({ ...workspace.templates.get(template.id), id: template.id }));
  }
}

export function conversationHistory(messages, budget = 100000) {
  const selected = [];
  let size = 0;
  for (const message of [...messages].reverse()) {
    const length = JSON.stringify(message).length;
    if (size + length > budget) break;
    selected.unshift(message);
    size += length;
  }
  return JSON.stringify(selected);
}

