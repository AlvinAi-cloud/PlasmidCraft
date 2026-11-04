import test from "node:test";
import assert from "node:assert/strict";
import { ConversationAttachments, conversationHistory } from "../viewer/ai-conversation.mjs";
import { ConnectedWorkspace } from "../viewer/ai-tools.mjs";
import { syntheticTestRecord } from "./fixtures/synthetic-plasmid.mjs";
const record = (id) => ({ ...syntheticTestRecord(), id, name: id });
test("conversation attachments retain snapshots, omit repeated DNA and remain locally readable", () => {
  const active = record("vector"), donor = record("donor");
  const memory = new ConversationAttachments([donor]);
  const expected = donor.sequence;
  donor.sequence = "AAAA";
  const first = new ConnectedWorkspace(active, { templates: memory.templates(active.id), includeDna: true });
  const initial = memory.context(first, active.id);
  assert.equal(initial.templates[0].sequence, expected);
  assert.equal(initial.document.sequence, active.sequence);
  memory.markSent(initial, first, active.id);
  const next = new ConnectedWorkspace(active, { templates: memory.templates(active.id), includeDna: true });
  const followup = memory.context(next, active.id);
  assert.equal(followup.templates[0].sequence, undefined);
  assert.equal(followup.document.sequence, undefined);
  assert.equal(next.run("read_dna", { source: donor.id, start: 1, end: 10 }).sequence, expected.slice(0, 10));
  assert.throws(() => next.run("read_dna", { source: "unchecked", start: 1, end: 10 }), /retained attached/);
  assert.throws(() => next.run("read_dna", { source: donor.id, start: 0, end: 10 }), /coordinates/);
  const fresh = new ConversationAttachments();
  assert.equal(fresh.templates(active.id).length, 0);
  assert.equal(fresh.context(new ConnectedWorkspace(active), active.id).document.sequence, active.sequence);
});
test("updated plasmids resend their new sequence and attachment limits are transactional", () => {
  const active = record("vector"), memory = new ConversationAttachments();
  let w = new ConnectedWorkspace(active);
  memory.markSent(memory.context(w, active.id), w, active.id);
  active.sequence = (active.sequence[0] === "A" ? "C" : "A") + active.sequence.slice(1);
  w = new ConnectedWorkspace(active);
  assert.equal(memory.context(w, active.id).document.sequence, active.sequence);
  memory.add(Array.from({ length: 8 }, (_, i) => record(`donor${i}`)));
  assert.throws(() => memory.add([record("ninth")]), /retain 8/);
  assert.equal(memory.records.size, 8);
});
test("history budgeting keeps complete messages and valid JSON", () => {
  const messages = [{ role: "user", text: "old ".repeat(1000) }, { role: "assistant", text: "Remember the donor" }, { role: "user", text: "Use it again" }];
  assert.deepEqual(JSON.parse(conversationHistory(messages, 200)), messages.slice(-2));
  assert.deepEqual(JSON.parse(conversationHistory(messages)), messages);
});

