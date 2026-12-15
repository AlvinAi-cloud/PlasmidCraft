// The editor owns one view state per open document. The file model never contains UI objects.
const globalKeys = new Set(["active", "documents", "filesOpen", "inspectorOpen", "mobileInspectorOpen"]);
export function documentViews(state) {
  const slots = new Map();
  const capture = () => Object.fromEntries(Object.entries(state).filter(([key]) => !globalKeys.has(key)));
  const defaults = structuredClone(capture());
  return {
    capture,
    seed(id, values, revision) {
      const data = Object.assign(structuredClone(defaults), values);
      slots.set(id, { data, revision, query:data.search });
    },
    save(id, revision, query) {
      if (id) slots.set(id, { data: capture(), revision, query });
    },
    restore(doc) {
      const slot = slots.get(doc?.id);
      const value = slot?.data || { ...structuredClone(defaults), view: doc?.trace ? "trace" : "map" };
      if (slot && slot.revision !== doc.annotationChanges) {
        // An operation in another workspace may have changed this document.
        for (const k of ["selection","editAnchor","orfAnalysis","bulkPreview","sequenceTarget"]) value[k] = null;
        value.bulkSelected.clear();
        value.caret = Math.min(value.caret, doc.sequence.length);
        value.matches = [];
        value.matchIndex = 0;
      }
      Object.assign(state, value);
      return slot?.query || "";
    },
    forget(id) { slots.delete(id); },
    lookup(id) { return slots.get(id)?.data; }
  };
}

export class Navigation {
  back = [];
  forward = [];
  replay = false;
  remember(entry) {
    if (this.replay || !entry?.id) return;
    if (!sameLocation(entry, this.back.at(-1))) {
      this.back.push(entry);
      if (this.back.length > 80) this.back.shift();
    }
    this.forward = [];
  }
  forget(id) {
    this.back = this.back.filter(x => x.id !== id);
    this.forward = this.forward.filter(x => x.id !== id);
  }
  move(direction, current, visit) {
    const from = direction === "back" ? this.back : this.forward;
    const to = direction === "back" ? this.forward : this.back;
    let target;
    do { target = from.pop(); } while (target && sameLocation(target, current));
    if (!target) return;
    if (current?.id) to.push(current);
    this.replay = true;
    try { visit(target); } finally { this.replay = false; }
  }
}
function sameLocation(a, b) {
  return !!a && !!b && a.id === b.id && a.view === b.view && a.tab === b.tab &&
    a.top === b.top && a.left === b.left && a.zoom === b.zoom && a.revision === b.revision &&
    JSON.stringify(a.selection) === JSON.stringify(b.selection);
}

// Only restore whitelisted, bounded display settings from the recovery store.
const choices = {
  view: ["map", "sequence", "features", "primers", "history", "trace", "enzymes", "library", "alignment", "assembly", "translation", "changes"],
  mapStyle: ["tight", "standard"], proteinLetterFormat: ["one", "three"],
  translationMode: ["frames", "features", "orfs"],
  sequenceFrames: ["none", "+1", "+2", "+3", "-1", "-2", "-3", "forward", "reverse", "six"],
  sequenceGroup: [3,10], sequenceFrameCode: [1,2,11]
};
export function portableView(data, length) {
  const result = {};
  for (const [key, values] of Object.entries(choices))
    if (values.includes(data?.[key])) result[key] = data[key];
  for (const key of ["showFeatures","showPrimers","showEnzymes","complement","inlineProteins","mapSelectedEnzymesOnly","uniqueOnly"])
    if (typeof data?.[key] === "boolean") result[key] = data[key];
  if (data?.zoom >= 0.25 && data.zoom <= 5) result.zoom = Number(data.zoom);
  if (Number.isInteger(data?.caret) && data.caret >= 0 && data.caret <= length) result.caret = data.caret;
  for (const key of ["search","filter","enzymeFilter","enzymeVendor","enzymeClass"])
    if (typeof data?.[key] === "string") result[key] = data[key].slice(0, 1024);
  for (const key of ["mapEnzymes","digest","bulkSelected","tightHidden"]) {
    if (data?.[key] instanceof Set || Array.isArray(data?.[key]))
      result[key] = new Set([...data[key]].filter(v => typeof v === "string" && v.length < 250).slice(0,20000));
  }
  if (Number.isSafeInteger(data?.matchIndex) && data.matchIndex>=0)
    result.matchIndex = data.matchIndex;
  if (data?.tableSorting) {
    result.tableSorting = {};
    for (const view of ["features","enzymes"]) {
      const order = data.tableSorting[view];
      if (Number.isInteger(order?.index) && order.index >= (view==="features" ? 1 : 2) && order.index < 6)
        result.tableSorting[view] = {index:order.index,desc:order.desc===true};
    }
  }
  const sel = data?.selection;
  if (sel && Number.isInteger(sel.start) && Number.isInteger(sel.end) &&
      sel.start >= 0 && sel.start < length && sel.end > 0 && sel.end <= length) {
    result.selection = {start:sel.start,end:sel.end};
    for (const key of ["featureId","primerId"]) if (typeof sel[key] === "string") result.selection[key] = sel[key];
    if (Array.isArray(sel.segments) && sel.segments.length && sel.segments.length <= 10000 &&
      sel.segments.every(s => Number.isInteger(s?.start) && Number.isInteger(s.end) &&
        s.start >= 0 && s.start < s.end && s.end <= length))
      result.selection.segments = sel.segments.map(({start,end})=>({start,end}));
    if (sel.strand === 1 || sel.strand === -1) result.selection.strand = sel.strand;
  }
  return result;
}
