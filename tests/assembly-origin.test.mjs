import test from "node:test";
import assert from "node:assert/strict";
import { digestForAssembly, fragmentFromRecord, ligateFragments, overlapAssembly } from "../viewer/assembly.mjs";
import { designCloning } from "../viewer/cloning-design.mjs";
import { assemblySourceRecord } from "../viewer/assembly-source.mjs";
import { editDna, extractDna, reverseDna } from "../viewer/sequence-tools.mjs";
import { parseProject, serializeProject } from "../viewer/project.mjs";
import { featureSequence, reverseComplement } from "../viewer/core.mjs";
import { createPrimer } from "../viewer/primers.mjs";
import { cloningDraft, parseCloningDraft } from "../viewer/cloning-draft.mjs";
import { initializeHistory, commitHistory, restoreHistory } from "../viewer/edit-history.mjs";

const record = (name, sequence, topology = "linear") => ({
  name, sequence, topology, features: [], primers: [], comments: [], warnings: [],
});
const sequence = "ATGCGTAC".repeat(10) + "GAATTC" + "CCGTAG".repeat(7) + "GAATTC" + "TGCATGCA".repeat(30);
const source = () => {
  const r = record("Backbone", sequence, "circular");
  r.features = [{ id: "marker", name: "Retained marker", type: "misc_feature", strand: 1,
    segments: [{ start: 170, end: 210 }], qualifiers: {}, color: "#46865b" }];
  r.primers = [createPrimer(r, { id: "primer", name: "Retained primer", annealing: sequence.slice(185, 209) })];
  return r;
};

test("digest labels identify inclusive source bases, length and origin crossing", () => {
  const digest = digestForAssembly(source(), ["EcoRI"]);
  assert.equal(digest.fragments.length, 2);
  const [short, long] = digest.fragments;
  assert.match(short.label, /fragment 1 \(bases 82–129, 48 bp\)/);
  assert.match(long.label, /fragment 2 \(bases 130–81, 326 bp; crosses origin\)/);
  assert.equal(long.forward.record.assemblySource.base1Offset, 245);
  assert.equal(short.forward.record.assemblySource.base1Offset, null);
});

test("religation retains original backbone base 1, features and primers for either part order", () => {
  const r = source(), before = structuredClone(r);
  const fragments = digestForAssembly(r, ["EcoRI"]).fragments;
  for (const order of [fragments, [...fragments].reverse()]) {
    const result = ligateFragments(order.map((f) => f.forward), { preserveOrigin: true });
    assert.equal(result.record.sequence, r.sequence);
    assert.equal(result.origin.sourceBaseOnePreserved, true);
    const marker = result.record.features.find((f) => f.name === "Retained marker");
    assert.deepEqual(marker.segments, [{ start: 170, end: 210 }]);
    assert.equal(featureSequence(result.record, marker), sequence.slice(170, 210));
    const primer = result.record.primers.find((p) => p.name === "Retained primer" && p.sites.length);
    assert.ok(primer.sites.length);
    for (const site of primer.sites) assert.equal(featureSequence(result.record, site), primer.annealingSequence);
  }
  assert.deepEqual(r, before);
});

test("a reversed backbone preserves the corresponding original base 1 without changing its physical strand", () => {
  const [short, long] = digestForAssembly(source(), ["EcoRI"]).fragments;
  const result = ligateFragments([short.forward, long.reverse], { preserveOrigin: true });
  assert.equal(result.record.sequence.slice(0, 21), reverseComplement(sequence.slice(-20) + sequence[0]));
  const marker = result.record.features.find((f) => f.name === "Retained marker");
  assert.equal(marker.strand, -1);
  assert.equal(featureSequence(result.record, marker), sequence.slice(170, 210));
});

test("when original base 1 was removed, the longest retained fragment starts the circle; linear products keep order", () => {
  const backbone = extractDna(assemblySourceRecord(source()), { start: 20, end: 150 }).record;
  const insert = record("Insert", "GCTAGTCAGTACGTACGATC");
  const fragments = [insert, backbone].map((r) => fragmentFromRecord(r).forward);
  const circular = ligateFragments(fragments, { phosphorylate: true, preserveOrigin: true });
  assert.equal(circular.record.sequence, backbone.sequence + insert.sequence);
  assert.equal(circular.origin.sourceBaseOnePreserved, false);
  const linear = ligateFragments(fragments, { circular: false, phosphorylate: true, preserveOrigin: true });
  assert.equal(linear.record.sequence, insert.sequence + backbone.sequence);
});

test("overlap assembly numbers from the largest fragment and preserves both shared junctions once", () => {
  const left = "ACGTGCTAGTCAGGATCGTA", right = "GCTATGACCTAGTACGATGC";
  const a = record("Small part", right + "AACCGGTTAACCGGTTAACTGACCA" + left);
  const b = record("Long backbone", left + "CTAGGTCAGTACGATGCTAC".repeat(4) + right);
  const result = overlapAssembly([a, b], { minOverlap: 20, maxOverlap: 20, preserveOrigin: true });
  assert.equal(result.record.sequence, left + "CTAGGTCAGTACGATGCTAC".repeat(4) + right + "AACCGGTTAACCGGTTAACTGACCA");
  assert.equal(result.origin.backboneIndex, 1);
});

test("source base 1 provenance survives saved fragments, reverse orientation and coordinate edits", () => {
  const long = digestForAssembly(source(), ["EcoRI"]).fragments[1].forward.record;
  const saved = parseProject(serializeProject(long));
  assert.deepEqual(saved.assemblySource, long.assemblySource);
  const reversed = reverseDna({ ...saved, dnaEnds: undefined }).record;
  assert.equal(reversed.assemblySource.base1Offset, saved.sequence.length - 1 - 245);
  assert.equal(editDna(saved, { start: 0, end: 0, insert: "AAA" }).record.assemblySource.base1Offset, 248);
  assert.equal(editDna(saved, { start: 245, end: 246 }).record.assemblySource.base1Offset, null);
  assert.equal(editDna(saved, { start: 245, end: 246, insert: "C" }).record.assemblySource.base1Offset, 245);
  assert.throws(() => serializeProject({ ...saved, assemblySource: { ...saved.assemblySource, base1Offset: saved.sequence.length } }), /assembly source/i);
});

test("Gibson and Golden Gate designs keep the retained vector origin even when the insert is listed first", () => {
  const insert = record("New insert", "CAGTTGGCATACCTAGGCTACGTATCGACGCGTATGCTAGCATACGGTACAGTGCTACC");
  for (const method of ["gibson", "golden"]) {
    const start = method === "gibson" ? 129 : 150, end = method === "gibson" ? 81 : 70;
    const plan = designCloning([{ source: insert }, { source: source(), start, end }], { method, optimize: method === "golden" });
    assert.equal(plan.record.sequence, sequence.slice(0, end) + insert.sequence + sequence.slice(start));
    assert.equal(plan.origin.backboneIndex, 1);
    assert.equal(plan.origin.sourceBaseOnePreserved, true);
    const marker = plan.record.features.find((f) => f.name === "Retained marker");
    assert.equal(featureSequence(plan.record, marker), sequence.slice(170, 210));
    for (const primer of plan.record.primers)
      for (const site of primer.sites) assert.equal(featureSequence(plan.record, site), primer.annealingSequence);
    assert.deepEqual(parseProject(serializeProject(plan.record)).sequence, plan.record.sequence);
  }
});

test("saved restriction-backed designs and edit history retain the chosen fragment reference", () => {
  const r = { ...source(), id: "vector" };
  const state = { method: "gibson", name: "Draft", overlap: 30, parts: [{ sourceId: r.id,
    start: 1, end: r.sequence.length, label: "Backbone", preparation: "restriction", fragmentIndex: 1, digestEnzymes: ["EcoRI"] }] };
  const draft = parseCloningDraft(JSON.stringify(cloningDraft(state, [r])));
  assert.equal(draft.parts[0].fragmentIndex, 1);
  assert.deepEqual(draft.parts[0].digestEnzymes, ["EcoRI"]);
  const fragment = digestForAssembly(r, ["EcoRI"]).fragments[1].forward.record;
  initializeHistory(fragment); commitHistory(fragment);
  const original = fragment.historyNodeId;
  Object.assign(fragment, editDna(fragment, { start: 0, end: 0, insert: "AAA" }).record);
  fragment._historyPending = { label: "Insert" }; commitHistory(fragment);
  restoreHistory(fragment, original);
  assert.equal(fragment.assemblySource.base1Offset, 245);
  assert.equal(parseProject(serializeProject(fragment)).assemblySource.base1Offset, 245);
});
