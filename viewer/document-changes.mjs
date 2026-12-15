// A document audit, not a realignment. Positions in the two records are compared as stored.
function sequenceChanges(a, b) {
  const before = a.sequence, after = b.sequence;
  const delta = after.length - before.length;
  if (before === after) return { kind: "same", delta, changed: 0 };
  if (!delta && a.topology === "circular" && b.topology === "circular") {
    const offset = (before + before).indexOf(after);
    if (offset > 0) return { kind: "rotated", delta, offset };
  }
  let start = 0, suffix = 0;
  const shorter = Math.min(before.length, after.length);
  while (start < shorter && before[start] === after[start]) start++;
  while (suffix < shorter - start &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
  let changed = null;
  if (delta === 0) {
    changed = 0;
    for (let i = start; i < after.length - suffix; i++) if (before[i] !== after[i]) changed++;
  }
  return { kind:"modified", delta, start, beforeEnd: before.length - suffix, afterEnd: after.length - suffix, changed };
}

function signature(value) {
  if (Array.isArray(value)) return value.map(signature);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([k,v]) => [k, signature(v)]));
  return value;
}
const equal = (a,b) => JSON.stringify(signature(a)) === JSON.stringify(signature(b));
function itemChanges(before, after, related) {
  const rows = [], counts = { added: 0, removed: 0, modified: 0, moved: 0 };
  const remaining = new Map();
  // Imported IDs such as "feature-0" can recur across unrelated files.
  const key = item => related && item.id ? "id:" + item.id :
    JSON.stringify([item.type || "", item.name || "", item.strand || 0]);
  for (const item of before || []) {
    const k = key(item);
    if (!remaining.has(k)) remaining.set(k, []);
    remaining.get(k).push(item);
  }
  function add(status, old, item, fields = []) {
    counts[status]++;
    rows.push({status, old, item, fields});
  }
  for (const item of after || []) {
    const list = remaining.get(key(item));
    if (!list?.length) {
      add("added", null, item);
      continue;
    }
    const same = list.length === 1 ? 0 : list.findIndex(x => equal(x.segments, item.segments) && x.start === item.start);
    const [old] = list.splice(Math.max(0, same), 1);
    const fields = [...new Set([...Object.keys(old), ...Object.keys(item)])].filter(k =>
      !["id", "annotationId"].includes(k) && !equal(old[k], item[k]));
    if (fields.length)
      add(fields.every(k => ["segments", "start", "end", "originalLocation", "bindingStart", "bindingEnd", "sites"].includes(k))
        ? "moved" : "modified", old, item, fields);
  }
  for (const list of remaining.values()) for (const item of list) add("removed", item, null);
  return { rows, counts };
}
export function compareDocuments(before, after, {related = true} = {}) {
  return {
    sequence: sequenceChanges(before, after),
    features: itemChanges(before.features, after.features, related),
    primers: itemChanges(before.primers, after.primers, related),
    metadata: ["name","topology","description","comments","dnaEnds","assemblySource"]
      .filter(k => !equal(before[k] || (k === "comments" ? [] : ""), after[k] || (k === "comments" ? [] : "")))
  };
}

export function changesView({doc, bases, selected, escape: e}) {
  const num = n => n.toLocaleString();
  const base = bases.find(b => b.key === selected) || bases[0];
  if (!base) return '<p class="analysis-note">No earlier versions to compare yet. Edit this document or open a second document.</p>';
  const a = base.record, b = doc;
  const {sequence: seq, features, primers, metadata} = compareDocuments(a,b,{related: !base.external});
  const numberRange = (start,end) => start < end ? num(start + 1) + (end === start + 1 ? "" : "–" + num(end)) : "—";
  function stat(label, value, detail = "") {
    return '<section><h3>' + e(label) + '</h3><strong>' + e(value) + '</strong><span>' + e(detail) + '</span></section>';
  }
  function counts(title, changes) {
    const c = changes.counts;
    return stat(title, changes.rows.length ? num(changes.rows.length) + " changed" : "Unchanged",
      Object.entries(c).filter(([,v]) => v).map(([k,v]) => num(v) + " " + k).join(" · "));
  }
  const sequenceTitle = seq.kind === "same" ? "Unchanged" : seq.kind === "rotated" ? "Shifted origin" :
    seq.delta ? (seq.delta > 0 ? "+" : "−") + num(Math.abs(seq.delta)) + " bp" :
    num(seq.changed) + (seq.changed === 1 ? " position differs" : " positions differ");
  const parts = ['<div class="changes-view"><div class="changes-controls"><label>Compare with <select id="compare-baseline">' +
    bases.map(x => '<option value="' + e(x.key) + '"' + (x === base ? ' selected' : '') + '>' + e(x.label) + '</option>').join("") +
    '</select></label>' + (base.restore !== undefined && base.restore !== doc.editHistory.head ?
      '<button class="button" data-action="history-restore" data-history-id="' + base.restore + '">Restore this state</button>' : '') +
    '</div><div class="change-stats">' + stat("Sequence",sequenceTitle,num(a.sequence.length) + " → " + num(b.sequence.length) + " bp") +
    counts("Annotations",features) + counts("Primers",primers) +
    stat("Properties",metadata.length ? metadata.length + " changed" : "Unchanged",a.topology === b.topology ? b.topology : a.topology + " → " + b.topology) +
    '</div>'];
  if (seq.kind === "rotated")
    parts.push('<p class="changes-notice">The circular sequences match after rotation. Base 1 now corresponds to base ' +
      num(seq.offset + 1) + ' in the comparison document.</p>');
  if (seq.kind === "modified") {
    parts.push('<div class="changes-notice"><strong>Span of differences</strong> &nbsp; ' +
      numberRange(seq.start,seq.beforeEnd) + ' → ' + numberRange(seq.start,seq.afterEnd) +
      (seq.afterEnd > seq.start ? ' <button class="button" data-action="inspect-change" data-from="' + seq.start +
      '" data-to="' + seq.afterEnd + '">Show in Sequence</button>' : '') +
      '<small>From the first to the last difference in the stored coordinates. The span can include unchanged positions.</small></div>');
  }
  if (metadata.length) {
    const labels = {name:"Name",description:"Description",topology:"Topology",comments:"Notes",dnaEnds:"End metadata",assemblySource:"Source reference"};
    function value(d,k) {
      const x = d[k];
      if (k === "comments") return x?.join("\n") || "—";
      return typeof x === "object" ? (x ? "Recorded" : "—") : x || "—";
    }
    parts.push('<table class="data-table changes-table"><thead><tr><th>Property</th><th>Before</th><th>Now</th></tr></thead><tbody>' +
      metadata.map(k => '<tr><td>' + labels[k] + '</td><td>' + e(value(a,k)) + '</td><td>' + e(value(b,k)) + '</td></tr>').join("") + '</tbody></table>');
  }
  if (base.external) parts.push('<p class="analysis-note">Across open files, entries are paired by name, type and direction. Repeated names may be ambiguous.</p>');
  for (const [title,changes] of [["Annotations",features], ["Primers",primers]]) {
    if (!changes.rows.length) continue;
    const place = x => !x ? "—" : (x.segments || x.sites?.flatMap(site => site.segments) || (Number.isInteger(x.start) ? [x] : []))
      .map(s => numberRange(s.start,s.end)).join(", ") || x.originalLocation || "—";
    parts.push('<h3>' + title + '</h3><table class="data-table changes-table"><thead><tr><th>Change</th><th>Name</th><th>Before</th><th>Now</th></tr></thead><tbody>' +
      changes.rows.slice(0,500).map(({status,old,item,fields}) => {
        const name = old && item && old.name !== item.name ? old.name + " → " + item.name : (item || old).name;
        return '<tr><td><span class="change-type ' + status + '">' + status + '</span></td><td>' + e(name) +
          (fields.length && status !== "moved" ? '<small>' + e(fields.join(", ")) + '</small>' : '') +
          '</td><td>' + e(place(old)) + '</td><td>' + e(place(item)) + '</td></tr>';
      }).join("") + '</tbody></table>' +
      (changes.rows.length > 500 ? '<p>Showing the first 500 of ' + num(changes.rows.length) + ' changes.</p>' : ''));
  }
  if (seq.kind === "same" && !metadata.length && !features.rows.length && !primers.rows.length)
    parts.push('<p class="changes-notice">The sequence, properties, annotations and primers match.</p>');
  return parts.join("") + '</div>';
}
