import { uuid as makeUuid } from "./identity.mjs";
import { deduplicateFeatureAnnotations } from "./annotation-matches.mjs";
import { AnnotationReviewUI } from "./annotation-review-ui.mjs";
import { annotationPreviewRecord } from "./pending-annotations.mjs";
import { OrfReviewUI } from "./orf-review-ui.mjs";
import { mountToolMenus } from "./tool-menus.mjs";
import { HelpUI } from "./help-ui.mjs";
import { documentNotes, readableNote } from "./document-notes.mjs";
import {
  containsBase,
  selectResidues,
  selectedDna,
  selectedProteins,
} from "./sequence-selection.mjs";
import {
  COMMON_ENZYME_NAMES,
  commonEnzymeRank,
  mapEnzymeSites,
} from "./map-enzymes.mjs";
import { cleanFigure, exportFigure } from "./figure-export.mjs";
import { circularLabels, connectMapLabels, displayedColor, linearMap, shortLabel } from "./map-layout.mjs";
import { compactCircularSvg, mappedFeatures } from "./compact-map.mjs";
import { tightMapView, tightControls, tightPanel, mountTightChoices } from "./tight-features.mjs";
import { showFloatingDialog } from "./floating-dialog.mjs";
import {
  FRAME_SETS,
  sequencePrimerTracks,
  readingFrameTracks,
  sequenceDisplayOffsets,
  packSequenceLanes,
  renderSequencePrimers,
  renderSequenceProteins,
} from "./sequence-display.mjs";
import { intervalIndex, paintCaret, paintHighlight } from "./sequence-paint.mjs";
import { SelectedPrimerUI } from "./selected-primer-ui.mjs";
import { MutagenesisUI } from "./mutagenesis-ui.mjs";
import {
  mountSequenceScroll,
  sequenceLineLength,
  virtualRows,
} from "./sequence-scroll.mjs";
import { ProteinToolsUI } from "./protein-tools-ui.mjs";
import {
  parseFile,
  normalizeSequence,
  stats,
  complement,
  reverseComplement,
  featureLength,
  featureSequence,
  rangeSequence,
  displayLocation,
  featureColor,
  findMatches,
  findPrimerSites,
  restrictionSites,
  digestFragments,
  sixFrames,
  exportFasta,
  exportGenbank,
  ENZYMES,
  MAX_FILE_BYTES,
} from "./core.mjs";
import { defaultExampleRecord } from "./default-example.mjs";
import { choose, askToSave, deciding } from "./decisions.mjs";
import { createPlatform, fingerprint } from "./platform.mjs";
import { parseProject, projectSnapshot, serializeProject } from "./project.mjs";
import {
  editDna,
  extractDna,
  reverseDna,
  rotateDna,
} from "./sequence-tools.mjs";
import {
  GENETIC_CODES,
  findOrfs,
  matchingOrfCds,
  translateCds,
  orfFeature,
  proteinFasta,
} from "./protein.mjs";
import { Recovery, readSession, removeSession } from "./recovery.mjs";
import { packTool, unpackTool, toolViews, toolDependencies } from "./tool-sessions.mjs";
import { documentViews, Navigation, portableView } from "./workspaces.mjs";
import { createWorkbench } from "./workbench-ui.mjs";
import { workflowDemoRecords } from "./workflow-demo.mjs";
import {
  historyRecord,
  initializeHistory,
  commitHistory,
  restoreHistory,
  historyLayout,
} from "./edit-history.mjs";
import {
  bulkEditFeatures,
  codingTracks,
  createCodingTrackReader,
  aminoAcidLabel,
} from "./sequence-editing.mjs";
import { showWorkspaceSearch } from "./workspace-search.mjs";
import { displayPreferences, previewUpdates } from "./preferences.mjs";
import { enhanceTable, inspectorSections } from "./workspace-layout.mjs";
import { changesView } from "./document-changes.mjs";
import { CodonUI } from "./codon-ui.mjs";
import { isProteinInput, serializeProteinDocument, parseProteinFile } from "./protein-documents.mjs";
import { snapgeneExport } from "./snapgene-export.mjs";
import { AiUI } from "./ai-ui.mjs";
import { COMMON_FEATURE_LIBRARY } from "./unified-library.mjs";

const platform = createPlatform();
document.body.dataset.runtime = platform.desktop ? "desktop" : "browser";

const $ = (selector) => document.querySelector(selector);
const e = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const number = (value) => Number(value).toLocaleString();
const safeColor = (color) =>
  /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(color || "") ? color : "#79a995";
const iconPaths = {
  folder: '<path d="M3 7V5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v12H3Z"/>',
  "folder-open": '<path d="M3 10V5h6l3 3h8v3M3 10h19l-4 10H3Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  flask:
    '<path d="M9 3h6M10 3v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 0 1 4.6 1c0 2-2.3 2-2.3 4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  dna: '<path d="M7 3c0 8 10 10 10 18M17 3c0 8-10 10-10 18M7 5h10M8 9h8M8 15h8M7 19h10"/>',
  file: '<path d="M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6M9 16h6"/>',
  undo: '<path d="m9 5-5 5 5 5M4 10h10a6 6 0 0 1 0 12"/>',
  redo: '<path d="m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  chevron: '<path d="m7 9 5 5 5-5"/>',
  circle:
    '<circle cx="12" cy="12" r="8"/><path d="M12 4v3M20 12h-3M12 20v-3M4 12h3"/>',
  sequence: '<path d="M4 5h16M4 10h16M4 15h16M4 20h10"/>',
  tag: '<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="7.5" cy="7.5" r="1"/>',
  primer: '<path d="M3 9h15m-4-4 4 4-4 4M21 17H6m4-4-4 4 4 4"/>',
  tools:
    '<path d="M14 4a6 6 0 0 0-7 7L3 16a3 3 0 0 0 5 5l5-5a6 6 0 0 0 7-7l-5 4-4-4Z"/>',
  scissors:
    '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.5 7.5 13 13M8.5 16.5 21 3"/>',
  protein: '<path d="M3 8c4-10 6 12 10 4s6-5 8-1M3 16c3 6 5-6 8-8s7 10 10 2"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  up: '<path d="m7 14 5-5 5 5"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  contract: '<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  minus: '<path d="M5 12h14"/>',
  activity: '<path d="M2 12h4l3-9 6 18 3-9h4"/>',
  "ai-chat":
    '<path d="M12 4H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h1v4l5-4h6a3 3 0 0 0 3-3v-3"/><path d="m18 2 1.4 3.6L23 7l-3.6 1.4L18 12l-1.4-3.6L13 7l3.6-1.4Z"/><path d="M7 10h4M7 14h9"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  edit: '<path d="m15 3 6 6-12 12H3v-6ZM12 6l6 6"/>',
  save: '<path d="M4 3h13l4 4v14H3V3ZM7 3v6h10V3M7 21v-8h10v8M14 4v3"/>',
  panel:
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M15 4v16M18 8h1M18 11h1"/>',
  linear: '<path d="M2 12h20M4 8v8M8 10v4M12 8v8M16 10v4M20 8v8"/>',
  "tag-plus":
    '<path d="M3 3h8l8 8-8 8-8-8Z"/><circle cx="7" cy="7" r="1"/><path d="M18 15v7M14.5 18.5h7"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.file}</svg>`;
function hydrateIcons(root = document) {
  for (const element of root.querySelectorAll("[data-icon]")) {
    if (element.firstElementChild && element.dataset.drawnIcon === element.dataset.icon) continue;
    element.innerHTML = icon(element.dataset.icon);
    element.dataset.drawnIcon = element.dataset.icon;
  }
}
const state = {
  documents: [],
  active: null,
  view: "map",
  compareWith: "",
  reviewReturn: "map",
  tableSorting: {},
  mapStyle: "standard",
  tightHidden: new Set(),
  tightOpen: false,
  tightQuery: "",
  mapSelectedEnzymesOnly: false,
  mapEnzymes: new Set(),
  zoom: 1,
  showFeatures: true,
  showPrimers: true,
  showEnzymes: true,
  filesOpen: false,
  inspectorOpen: true,
  mobileInspectorOpen: false,
  complement: true,
  selection: null,
  sequenceTarget: null,
  search: "",
  matches: [],
  matchIndex: 0,
  filter: "",
  enzymeFilter: "",
  enzymeVendor: "",
  enzymeClass: "",
  uniqueOnly: false,
  digest: new Set(),
  traceStart: 0,
  translationMode: "frames",
  orfOptions: {
    minAa: 80,
    code: 1,
    startMode: "atg",
    strands: "both",
    nested: false,
  },
  orfAnalysis: null,
  orfError: "",
  editBases: false,
  caret: 0,
  editAnchor: null,
  inlineProteins: true,
  proteinLetterFormat: "one",
  sequenceFrames: "none",
  sequenceFrameCode: 1,
  sequenceGroup: 10,
  bulkSelected: new Set(),
  bulkPreview: null,
};
const active = () => state.documents.find((d) => d.id === state.active);
platform.trackProjects(() => state.documents);
const toolPages = new Map(), hiddenTools = new Map();
const views = documentViews(state), navigation = new Navigation();
const workspaces = new Map();
const scrollMemory = new Map();
let recovery;
// Map preferences belong to a project, outside its sequence edit history.
// Browsing an imported file stays read-only until its first project save.
const savedMaps = new WeakMap();
function projectMap(doc) {
  const view = doc === active() ? state : views.lookup(doc.id);
  const settings = {};
  if (view?.mapStyle === "tight") settings.mapStyle = "tight";
  if (view?.tightHidden?.size) {
    const ids = doc.features.filter(f => view.tightHidden.has(f.id)).map(f => f.id).sort();
    if (ids.length) settings.tightHidden = ids;
  }
  return settings;
}
const isDirty = (doc) => !!doc && (doc.annotationChanges !== doc.savedRevision ||
  (savedMaps.has(doc) && savedMaps.get(doc) !== JSON.stringify(projectMap(doc))));
let nextId = 1,
  toastTimer,
  searchTimer,
  dragStart = null,
  dragEnd = null;
let proteinDrag = null;
let sequenceToolContext = null;
let annotationContext = null;
const workbenchApi = {
  isCurrent: (instance) => instance === workbench,
  openComparison(id) {
    if (state.active !== id) activate(id);
    workbench.alignmentMode = "plasmids";
    setView("alignment");
  },
  active,
  resetToolScroll: (view) => {
    const page = currentTool(view);
    if (page) page.scrollTop = 0;
    $("#main-panel").scrollTop = 0;
  },
  reviewAnnotationMatches: () => {
    setView("map");
    annotationReview.open();
  },
  documents: () => state.documents,
  activate,
  showFeature: selectFeature,
  showSequence: (start, end) => {
    state.selection = { start, end };
    state.sequenceTarget = start;
    state.view = "sequence";
    render();
  },
  platform,
  toast,
  snapshot,
  editSelectedPrimer: (primer) => selectedPrimerUI.edit(primer),
  mutagenesis: () => mutagenesisUI,
  refresh: () => render(),
  previewChanged: () => renderAnnotationPreview(),
  setView,
  addRecords,
  selection: () =>
    state.selection
      ? {
          ...state.selection,
          feature: selectedFeature(),
          sequence: selectionSequence(),
        }
      : null,
  showTrace: (read, index, key, sourceId) => {
    let doc = state.documents.find(
      (d) =>
        (d.id === sourceId || d.alignmentEvidenceKey === key) &&
        d.sequence === read.sequence &&
        d.trace,
    );
    if (!doc) {
      addRecords([
        {
          name: read.name,
          description: "Read evidence retained in a Sanger alignment report.",
          sequence: read.sequence,
          topology: "linear",
          features: [],
          primers: [],
          warnings: [],
          comments: [],
          trace: structuredClone(read.trace),
          sourceFormat: "AB1",
          alignmentEvidenceKey: key,
        },
      ]);
      doc = active();
    } else activate(doc.id);
    state.view = "trace";
    state.traceStart = Math.max(0, index - 25);
    state.selection = { start: index, end: index + 1 };
    render();
  },
};
const sharedBench = createWorkbench(workbenchApi);
let workbench = sharedBench;

const aiUI = new AiUI({
  active,
  documents: () => state.documents,
  libraries: () => [COMMON_FEATURE_LIBRARY, ...workbench.libraries],
  activate,
  compare(record) {
    if (!state.documents.includes(record)) return toast("The result document is closed. Reopen its project to view the saved history.");
    if (record !== active()) activate(record.id);
    state.compareWith = "source";
    setView("changes");
  },
  saveRecord: async (record) => {
    if (state.documents.some((d) => d.id === record.id)) {
      activate(record.id);
      await saveProject();
    } else
      await platform.saveFile(
        `${record.name}.pcraft`,
        serializeProject({...record, documentUid:makeUuid()}),
      );
  },
  platform,
  toast,
  modal,
  addRecords,
  runCommand,
  selection: () => state.selection,
});
const codonUI = new CodonUI({
  analyzeProtein: (source) => proteinTools.showAnalysis(source),
  blastProtein: (source) =>
    proteinTools.showBlast([{ ...source, kind: "protein" }]),
  active,
  documents: () => state.documents,
  platform,
  toast,
  modal,
  addRecords,
  apply: (doc, result) => {
    snapshot(doc, "Optimize CDS codons");
    for (const key of [
      "sequence",
      "features",
      "primers",
      "warnings",
      "comments",
    ])
      doc[key] = structuredClone(result.record[key]);
    doc.dnaEnds = undefined;
    state.selection = null;
    resetSequenceAnalysis(doc);
    render();
  },
});
function toast(message, error = false, details = []) {
  clearTimeout(toastTimer);
  const element = $("#toast");
  element.textContent = message;
  if (details.length) {
    const button = document.createElement("button");
    button.textContent = "Details";
    button.onclick = () => {
      element.hidden = true;
      choose({title: "File details", message, items: details, actions: [["ok", "Done", "primary"]]});
    };
    element.append(button);
  }
  element.classList.toggle("error", error);
  element.hidden = false;
  toastTimer = setTimeout(
    () => {
      element.hidden = true;
    },
    error || details.length ? 12000 : 4200,
  );
}
const openingFiles = new WeakMap();
const sources = new WeakMap(), lastSaved = new WeakMap();
function addRecords(records, { activateFirst = true, comparisonSource = null } = {}) {
  const source = comparisonSource?.sequence ? historyRecord(comparisonSource) : null;
  for (const entry of records) {
    entry.id = `document-${nextId++}`;
    const origin = openingFiles.get(entry);
    openingFiles.delete(entry);
    delete entry.projectPath;
    delete entry.projectKey;
    delete entry.baseline;
    if (origin) Object.assign(entry, origin);
    if (!entry.documentUid || state.documents.some(d => d.documentUid === entry.documentUid))
      entry.documentUid = makeUuid();
    entry.undo = [];
    entry.redo = [];
    entry.annotationChanges = 0;
    entry.savedRevision = 0;
    entry.revisionCounter = 0;
    // Older 0.35 files stored the user's choice separately from topology.
    // Consume it once, then all views and tools use the editable record status.
    const savedTopology = entry.viewSettings?.mapLayout;
    const {mapStyle = "standard", tightHidden = []} = entry.viewSettings || {};
    if (mapStyle === "tight" || tightHidden.length) {
      views.seed(entry.id, {
        view: entry.trace ? "trace" : "map", mapStyle,
        tightHidden: new Set(tightHidden), showEnzymes: mapStyle !== "tight",
      }, entry.annotationChanges);
    }
    if (entry.sourceFormat === "PlasmidCraft")
      savedMaps.set(entry, JSON.stringify(projectMap(entry)));
    delete entry.viewSettings;
    initializeHistory(entry);
    if (source) sources.set(entry, source);
    if (origin) lastSaved.set(entry, historyRecord(entry));
    if (["Pasted DNA", "Derived DNA"].includes(entry.sourceFormat)) {
      entry.annotationChanges = 1;
      entry.revisionCounter = 1;
    }
    if (["circular", "linear"].includes(savedTopology))
      updateDocumentTopology(entry, savedTopology);
    state.documents.push(entry);
    for (const b of allBenches()) if (b.closedSources.size) b.reconnect(entry);
  }
  if (records.length && activateFirst) activate(records[0].id);
  return records;
}
function updateDocumentTopology(doc, topology) {
  if (!doc || !["circular", "linear"].includes(topology) || doc.topology === topology)
    return false;
  snapshot(doc, `Set ${topology} DNA`);
  doc.topology = topology;
  // Circular molecules have no free DNA ends. Undo retains the linear ends.
  if (topology === "circular") delete doc.dnaEnds;
  return true;
}
function setDocumentTopology(topology) {
  const doc = active();
  if (!doc) return;
  const changed = updateDocumentTopology(doc, topology);
  state.zoom = 1;
  state.view = "map";
  if (changed) {
    state.selection = null;
    resetSequenceAnalysis(doc);
  }
  render();
}
function locationNow() {
  const panel = $("#main-panel");
  const scroller = $("#sequence-editor") || $(".map-canvas") || panel;
  return {
    id: state.active, view: state.view, revision: active()?.annotationChanges,
    selection: structuredClone(state.selection), tab: panel.dataset.tool || "",
    top: scroller.scrollTop, left: scroller.scrollLeft, zoom: state.zoom,
  };
}
function rememberLocation() {
  navigation.remember(locationNow());
  syncNavigation();
}
function syncNavigation() {
  $("#navigate-back").disabled = !navigation.back.length;
  $("#navigate-forward").disabled = !navigation.forward.length;
}
function visit(direction) {
  navigation.move(direction, locationNow(), target => {
    if (target.id !== state.active) activate(target.id, false);
    if (target.tab && (toolPages.has(target.tab) || hiddenTools.has(target.tab))) returnToToolPage(target.tab);
    else state.view = target.view;
    if (active()?.annotationChanges === target.revision) {
      state.selection = target.selection;
      state.zoom = target.zoom;
      state.sequenceTarget = null;
    }
    render();
    const scroller = $("#sequence-editor") || $(".map-canvas") || $("#main-panel");
    scroller.scrollTop = target.top;
    scroller.scrollLeft = target.left;
  });
  syncNavigation();
}
function workspaceFor(id) {
  if (!workspaces.has(id)) {
    const primary = createWorkbench(workbenchApi, sharedBench);
    workspaces.set(id, { primary, benches: [primary], byView: new Map(), current: primary,
      mutagenesis: new MutagenesisUI(mutationApi) });
  }
  return workspaces.get(id);
}
function allBenches() {
  return [...workspaces.values()].flatMap(w => w.benches);
}
function bindBench(instance) {
  if (workbench !== instance && workbench.pending) {
    workbench.pending.worker.terminate();
    workbench.pending.reject(new Error("Tool switched. Run the preview again."));
  }
  workbench = instance;
  if (state.active) workspaceFor(state.active).current = instance;
}
function activate(id, remember = true) {
  if (state.active === id || (id && !state.documents.some(d => d.id === id))) return;
  clearTimeout(searchTimer);
  if (active()) {
    if (remember) rememberLocation();
    views.save(state.active, active().annotationChanges, $("#sequence-search").value);
    const w = workspaceFor(state.active);
    w.inspectorTop = $("#inspector").scrollTop;
    w.inspectorList = $(".annotation-list")?.scrollTop;
  }
  dragStart = dragEnd = proteinDrag = null;
  state.active = id;
  const doc = active(), w = doc && workspaceFor(id);
  bindBench(w?.current || sharedBench);
  mutagenesisUI = w?.mutagenesis || new MutagenesisUI(mutationApi);
  const query = views.restore(doc);
  $("#sequence-search").value = query;
  if (query && (query.trim() !== state.search || !state.matches.length)) {
    const index = query.trim() === state.search ? state.matchIndex : 0;
    updateSearch(false);
    state.matchIndex = Math.max(0, Math.min(index,state.matches.length - 1));
  }
  render();
  $("#inspector").scrollTop = w?.inspectorTop || 0;
  if ($(".annotation-list")) $(".annotation-list").scrollTop = w?.inspectorList || 0;
  $("#document-tabs .active")?.scrollIntoView({block:"nearest",inline:"nearest"});
  syncNavigation();
}
async function confirmClose(doc = null) {
  const quit = !doc;
  const documents = quit ? state.documents : [doc];
  if (documents.some(d => savingProjects.has(d)) || deciding()) {
    toast("Wait for the current save or dialog to finish.", true);
    return false;
  }
  const toSave = documents.filter(isDirty);
  const designs = (quit ? allBenches() : workspaces.get(doc.id)?.benches || []).filter(b => b.dirtyDesign);
  const proteins = quit ? codonUI.documents.filter(p => p.unsaved) : [];
  const items = [
    ...toSave.map(d => d.sourceFile || d.name),
    ...proteins.map(d => d.name + " (protein)"),
    ...designs.map(b => b.cloning.name + " (design)"),
  ];
  if (quit && sharedBench.librariesUnsaved) items.push("Feature libraries");
  if (!items.length) return true;
  const answer = await askToSave(items, quit);
  if (answer !== "save") return answer === "discard";
  for (const d of toSave) if (!await saveProject(false, d) || isDirty(d)) return false;
  for (const d of proteins) {
    const saved = await platform.saveFile(d.name.replace(/[^\w.-]/g, "_") + ".pcprotein", serializeProteinDocument(d));
    if (!saved.saved) return false;
    d.unsaved = false;
  }
  for (const b of designs) if (!await b.saveDesign() || b.dirtyDesign) return false;
  if (quit && sharedBench.librariesUnsaved) {
    sharedBench.persistLibraries();
    if (sharedBench.librariesUnsaved) {
      toast("Storage is full. Back up your feature libraries before quitting.", true);
      return false;
    }
  }
  return !documents.some(isDirty);
}
async function closeDocument(id) {
  const doc = state.documents.find((d) => d.id === id);
  if (!doc) return;
  try {
    if (!await confirmClose(doc)) return;
    for (const bench of allBenches()) bench.preserveSource(doc);
    const index = state.documents.indexOf(doc);
    if (index < 0) return;
    state.documents.splice(index, 1);
    for (const list of [toolPages,hiddenTools]) for (const [key, page] of list) if (page.documentId === id) list.delete(key);
    navigation.forget(id);
    views.forget(id);
    workspaces.delete(id);
    for (const key of scrollMemory.keys()) if (key.startsWith(id + ":")) scrollMemory.delete(key);
    if (state.active === id) activate(state.documents[Math.min(index, state.documents.length - 1)]?.id ?? null);
    else render();
    syncNavigation();
    recovery?.checkpoint();
  } catch (error) {
    toast(error.message || String(error), true);
  }
}
function render() {
  recovery?.schedule();
  renderDocuments();
  renderHeader();
  renderMain();
  renderInspector();
  updateSearchStatus();
  hydrateIcons();
  orfReview.refresh();
}
function renderDocuments() {
  for (const doc of state.documents) commitHistory(doc);
  const doc = active();
  $("#doc-count").textContent = state.documents.length;
  $("#documents").innerHTML = state.documents
    .map(
      (d) =>
        `<button class="doc-link ${d.id === state.active ? "active" : ""}" data-document="${d.id}" title="${e(d.projectPath || d.sourceFile || d.name)}">${icon(d.trace ? "activity" : "file")}<span class="doc-label">${e(d.name)}</span>${isDirty(d) ? '<span class="example-dot" title="Unsaved changes"></span>' : ""}</button>`,
    )
    .join("");
  $("#document-tabs").innerHTML = state.documents
    .map(
      (d) =>
        `<button class="file-tab ${d.id === state.active ? "active" : ""}" data-document="${d.id}" role="tab" title="${e(d.projectPath || d.sourceFile || d.name)}" aria-selected="${d.id === state.active}">${icon(d.trace ? "activity" : "file")}<span class="name">${e(d.sourceFile || d.name)}</span>${isDirty(d) ? '<span class="unsaved-dot" role="img" aria-label="Unsaved changes"></span>' : ""}<span class="close-tab" role="button" tabindex="0" aria-label="Close ${e(d.name)}" data-close-document="${d.id}">×</span></button>`,
    )
    .join("");
  document.title = doc ? `${doc.name} — PlasmidCraft` : "PlasmidCraft";
  platform
    .setTitle(document.title)
    .catch((error) => toast(error.message, true));
}
const summaries = new WeakMap();
function documentStats(doc) {
  const saved = summaries.get(doc);
  if (saved?.sequence === doc.sequence) return saved.summary;
  const summary = stats(doc.sequence);
  summaries.set(doc,{sequence:doc.sequence,summary});
  return summary;
}
function renderHeader() {
  const doc = active();
  $("#breadcrumb-name").textContent = doc?.name || "Open a sequence";
  $("#document-name").textContent = doc?.name || "Your sequence workspace";
  $("#document-format").textContent = doc?.sourceFormat || "Local";
  $("#dirty-indicator").hidden = !isDirty(doc);
  $("#undo-button").disabled = !doc?.undo.length;
  $("#redo-button").disabled = !doc?.redo.length;
  $("#export-button").disabled = !doc;
  $("#save-project-button").disabled = !doc;
  $("#document-summary").innerHTML = doc
    ? `${doc.topology === "circular" ? "Circular" : "Linear"} DNA <span>·</span> ${number(doc.sequence.length)} bp <span>·</span> ${documentStats(doc).gc.toFixed(1)}% GC${doc.isDefaultExample ? "<span>·</span> Example plasmid" : ""}`
    : "Open a file to browse maps, sequences, and annotations.";
  $("#feature-count").textContent =
    doc?.features.filter((f) => f.type !== "source").length || 0;
  $("#primer-count").textContent = doc?.primers.length || 0;
  $("#trace-tab").hidden = !doc?.trace;
  $("#alignment-tab").hidden =
    !doc?.alignments?.length &&
    !doc?.comparisons?.length &&
    state.view !== "alignment";
  $("#alignment-count").textContent =
    (doc?.alignments?.length || 0) + (doc?.comparisons?.length || 0) || "";
  $("#sequence-edit-status").textContent = doc?.trace
    ? "Trace calls: read-only"
    : "Edit DNA…";
  $("#status-source").textContent = doc ? doc.sourceFile || doc.name : "No file open";
  $("#status-source").title = doc?.projectPath || doc?.sourceFile || "";
  $("#selection-status").textContent = state.selection
    ? `${state.selection.proteinTrack ? `${number(state.selection.proteinTo - state.selection.proteinFrom + 1)} aa · ` : ""}${number(selectionSequence().length)} bp selected · ${number(state.selection.start + 1)}–${number(state.selection.end)}`
    : "No bases selected";
  for (const button of document.querySelectorAll("[data-view]")) {
    button.classList.toggle("active", button.dataset.view === state.view);
    if (button.closest("#view-tabs"))
      button.setAttribute(
        "aria-current",
        button.dataset.view === state.view ? "page" : "false",
      );
  }
  $("#analyze-button").classList.toggle(
    "tool-active",
    ["enzymes", "translation", "alignment"].includes(state.view),
  );
  syncPanels();
}
function syncPanels() {
  const narrow = window.matchMedia("(max-width: 800px)").matches;
  const inspectorOpen = narrow
    ? state.mobileInspectorOpen
    : state.inspectorOpen;
  $("#file-sidebar").hidden = !state.filesOpen;
  $("#toggle-files").setAttribute("aria-expanded", String(state.filesOpen));
  $("#focus-editor").disabled = !active();
  if (!active() && document.body.classList.contains("editor-focus")) focusEditor(false);
  document.body.classList.toggle("inspector-hidden", !state.inspectorOpen);
  document.body.classList.toggle(
    "mobile-inspector-open",
    state.mobileInspectorOpen,
  );
  const toggles = {
    "focus-editor": document.body.classList.contains("editor-focus"),
    "toggle-files": state.filesOpen,
    "toggle-inspector": inspectorOpen,
    "toggle-features": state.showFeatures,
    "toggle-primers": state.showPrimers,
    "toggle-enzymes": state.showEnzymes,
    "toggle-complement": state.complement,
    "layout-circular": active()?.topology === "circular",
    "layout-linear": active()?.topology === "linear",
  };
  for (const [command, checked] of Object.entries(toggles)) {
    for (const button of document.querySelectorAll(
      `[data-command="${command}"]`,
    )) {
      if (button.getAttribute("role") === "menuitemcheckbox")
        button.setAttribute("aria-checked", String(checked));
      else if (button.hasAttribute("aria-pressed"))
        button.setAttribute("aria-pressed", String(checked));
    }
  }
}
function setView(view) {
  if (!active()) return;
  if (state.view !== view) rememberLocation();
  if (["changes","history"].includes(view) && !["changes","history"].includes(state.view))
    state.reviewReturn = state.view;
  const w = workspaceFor(state.active);
  if (["library","assembly","primers","alignment"].includes(view)) {
    bindBench(w.byView.get(view) || w.primary);
  }
  state.view = view;
  renderHeader();
  renderMain();
  renderInspector();
  hydrateIcons();
}

function currentTool(view = state.view) {
  return [...toolPages.values()].find(p => p.view === view &&
    p.documentId === state.active && p.bench === workbench);
}
function openWorkflow(command) {
  if (!active()) return toast("Open a document first.");
  const view = command === "library" ? "library" :
    ["design-gibson","design-golden","assembly"].includes(command) ? "assembly" :
    ["compare-plasmids","read-consensus","alignment"].includes(command) ? "alignment" : "primers";
  const w = workspaceFor(state.active);
  const instance = w.byView.get(view) || w.primary;
  bindBench(instance);
  instance.open(command);
}
function newToolInstance(page) {
  if (!page) return;
  if (state.active !== page.documentId) activate(page.documentId);
  const w = workspaceFor(state.active);
  const fresh = createWorkbench(workbenchApi, sharedBench);
  w.benches.push(fresh);
  w.byView.set(page.view, fresh);
  bindBench(fresh);
  const b = page.bench;
  if (page.view === "assembly") fresh.open(b.assemblyMode === "design" ? "design-" + b.cloning.method : "assembly");
  if (page.view === "alignment") fresh.open(b.alignmentMode === "plasmids" ? "compare-plasmids" :
      b.alignmentMode === "consensus" ? "read-consensus" : "alignment");
}
function renderToolPages() {
  const doc = active(), view = state.view;
  let label = null;
  if (view === "assembly") label = workbench.assemblyMode === "design"
    ? (workbench.cloning.method === "gibson" ? "Gibson / HiFi design" : "Golden Gate design")
    : "Cloning / assembly";
  if (view === "library") label = "Feature libraries";
  if (view === "primers" && workbench.primerMode !== "list") label = workbench.primerMode === "pcr"
    ? "PCR simulation" : workbench.primerPurpose === "mutagenesis" ? "Mutagenic primer design" : "Primer design";
  if (view === "alignment") label = workbench.alignmentMode === "plasmids"
    ? "Whole-plasmid alignment" : workbench.alignmentMode === "consensus" ? "Read consensus" : "Sanger / read alignment";
  if (view === "translation") label = state.translationMode === "orfs" ? "Find ORFs" : "Protein translation";
  let selected;
  if (doc && label) {
    const w = workspaceFor(doc.id);
    w.byView.set(view, workbench);
    const page = currentTool(view) || [...hiddenTools.values()].find(p =>
      p.view === view && p.documentId === doc.id && p.bench === workbench);
    if (page) hiddenTools.delete(page.key);
    const key = page?.key || (!toolPages.has(view) && !hiddenTools.has(view) ? view : view + "-" + makeUuid());
    selected = { ...page, key, view, label, documentId: doc.id, bench: workbench };
    toolPages.set(key, selected);
  }
  $("#main-panel").dataset.tool = selected?.key || "";
  const bar = $("#tool-page-tabs");
  bar.hidden = !toolPages.size;
  bar.innerHTML = '<span class="tool-pages-label">Open tools</span>' + [...toolPages.values()].map(page => {
    const source = state.documents.find(d => d.id === page.documentId);
    if (!source) return "";
    const activeTool = selected === page;
    const b = page.bench;
    let detail = source.name;
    if (page.view === "assembly" && b.assemblyMode === "design" && b.cloning.name !== "Cloning design")
      detail = b.cloning.name;
    if (page.view === "alignment" && b.alignmentMode === "plasmids") {
      const query = state.documents.find(d => d.id === b.whole.queryId);
      if (query) detail += " vs " + query.name;
    }
    const slot = workspaceFor(source.id).benches.indexOf(b);
    if (slot > 0) detail += " (" + (slot + 1) + ")";
    const title = e(page.label + " · " + detail);
    return `<span class="tool-page-tab${activeTool ? " active" : ""}"><button data-tool-page="${page.key}" aria-current="${activeTool ? "page" : "false"}" title="${title}">${e(page.label)} <span>· ${e(detail)}</span></button><button data-close-tool-page="${page.key}" aria-label="Close ${title} tab" title="Hide shortcut and keep draft">×</button></span>`;
  }).join("") + (selected && ["assembly","alignment"].includes(view)
    ? `<button class="new-tool-tab" data-new-tool="${selected.key}" title="Open a second independent tool for this document" aria-label="New ${e(selected.label)} tab">＋</button>` : "");
  if (selected) bar.querySelector(".active")?.scrollIntoView({block:"nearest",inline:"nearest"});
}
function returnToToolPage(key) {
  const page = toolPages.get(key) || hiddenTools.get(key);
  if (!page) return;
  hiddenTools.delete(key);
  toolPages.set(key,page);
  if (state.active !== page.documentId) activate(page.documentId);
  const w = workspaceFor(page.documentId);
  w.byView.set(page.view, page.bench);
  bindBench(page.bench);
  setView(page.view);
}
const selectedPrimerUI = new SelectedPrimerUI({
  active,
  platform,
  modal,
  toast,
  snapshot,
  selectPrimer,
});
const proteinTools = new ProteinToolsUI({ platform, modal, toast });
const annotationReview = new AnnotationReviewUI({
  active,
  preview: () => workbench.libraryPreview,
  changed: () => renderAnnotationPreview(),
  confirm: () =>
    workbench
      .action("library-apply", { dataset: {} })
      .catch((error) => toast(error.message, true)),
  focus(index) {
    const match = workbench.libraryPreview?.result.matches[index];
    if (match)
      selectFeature(`pending-library-${workbench.libraryPreview.id}-${index}`);
  },
});
const orfReview = new OrfReviewUI({
  active,
  snapshot,
  toast,
  refresh: () => render(),
  previewChanged: () => renderAnnotationPreview(),
  show(orf) {
    selectRange(orf.segments[0].start, orf.segments.at(-1).end);
  },
});
const mutationApi = {
  active,
  snapshot,
  refresh: () => render(),
  documents: () => state.documents,
  platform,
  modal,
  toast,
  addRecords,
};
let mutagenesisUI = new MutagenesisUI(mutationApi);
function cdsProteinSource(feature = selectedFeature()) {
  if (feature?.type !== "CDS") return null;
  const result = translateCds(active(), feature);
  return {
    name: `${feature.name} · ${active().name}`,
    sequence: result.protein,
    warnings: result.warnings,
    kind: "protein",
  };
}
function blastSources() {
  const sources = [];
  const proteinField =
    $("#protein-sequence") || $("#protein-analysis-sequence");
  if (proteinField) {
    const source = $("#protein-sequence")
      ? codonUI.protein
      : proteinTools.current;
    if (source) {
      const start = proteinField.selectionStart,
        end = proteinField.selectionEnd;
      sources.push({
        ...source,
        kind: "protein",
        sequence:
          end > start ? source.sequence.slice(start, end) : source.sequence,
        name:
          source.name + (end > start ? ` · residues ${start + 1}–${end}` : ""),
      });
    }
  }
  const dna = selectionSequence();
  if (dna) sources.push({ name: "Selected DNA", sequence: dna, kind: "dna" });
  try {
    const cds = cdsProteinSource();
    if (cds)
      sources.push({ ...cds, name: "Selected CDS protein · " + cds.name });
  } catch (error) {
    toast(error.message, true);
  }
  if (codonUI.protein)
    sources.push({
      ...codonUI.protein,
      name: "Protein document · " + codonUI.protein.name,
      kind: "protein",
    });
  return sources;
}
function displayRecord(doc = active()) {
  if (!doc) return doc;
  return annotationPreviewRecord(doc, [
    ...workbench.pendingAnnotations(doc),
    ...orfReview.pendingAnnotations(doc),
  ]);
}
function renderAnnotationPreview() {
  renderMain();
  renderInspector();
}
function selectedFeature() {
  return active()?.features.find((f) => f.id === state.selection?.featureId);
}
function selectedPrimer() {
  return active()?.primers.find((p) => p.id === state.selection?.primerId);
}
function selectionSequence() {
  const doc = active();
  if (!doc || !state.selection) return "";
  if (state.selection.segments) return selectedDna(doc, state.selection);
  const feature = selectedFeature();
  if (feature) return featureSequence(doc, feature);
  const primer = selectedPrimer();
  if (primer?.sequence) return primer.sequence;
  try {
    return rangeSequence(
      doc.sequence,
      state.selection.start,
      state.selection.end,
      doc.topology === "circular",
    );
  } catch {
    return "";
  }
}
function selectFeature(id, { toggle = false } = {}) {
  const doc = active();
  if (!doc) return;
  if (toggle && (state.selection?.featureId === id || state.selection?.pendingFeatureId === id)) {
    state.selection = null;
    state.sequenceTarget = null;
    renderHeader();
    renderMain();
    renderInspector();
    hydrateIcons();
    return;
  }
  const feature =
    doc.features.find((f) => f.id === id) ||
    displayRecord(doc).features.find((f) => f.id === id && f.pendingAnnotation);
  if (!feature) return;
  if (!feature.segments.length) {
    toast(
      "This annotation has a location preserved as text and cannot be mapped.",
    );
    return;
  }
  rememberLocation();
  state.selection = {
    start: feature.segments[0].start,
    end: feature.segments.at(-1).end,
    ...(feature.pendingAnnotation
      ? { pendingFeatureId: id, segments: feature.segments }
      : { featureId: id }),
    strand: feature.strand,
  };
  state.sequenceTarget = state.selection.start;
  renderHeader();
  renderMain();
  renderInspector();
  hydrateIcons();
}
function selectPrimer(id) {
  const primer = active().primers.find((p) => p.id === id);
  if (!primer) {
    const pending = displayRecord().primers.find(
      (p) => p.id === id && p.pendingAnnotation,
    );
    if (pending) selectFeature(pending.annotationId);
    return;
  }
  const site = primer.sites[0];
  rememberLocation();
  state.selection = {
    start: site?.segments[0].start ?? 0,
    end:
      site?.segments.at(-1).end ??
      Math.min(primer.sequence.length, active().sequence.length),
    primerId: id,
    strand: site?.strand ?? 1,
  };
  state.sequenceTarget = state.selection.start;
  renderHeader();
  renderMain();
  renderInspector();
  hydrateIcons();
}
function selectRange(start, end, { view = false } = {}) {
  rememberLocation();
  const doc = active();
  try {
    rangeSequence(doc.sequence, start, end, doc.topology === "circular");
  } catch (error) {
    toast(error.message || String(error), true);
    return;
  }
  state.selection = { start, end };
  state.sequenceTarget = start;
  if (view) state.view = doc.trace ? "trace" : "sequence";
  state.traceStart = Math.max(0, start - 10);
  renderHeader();
  renderMain();
  renderInspector();
  hydrateIcons();
}
function isSelected(position) {
  if (!state.selection) return false;
  const feature = selectedFeature();
  if (feature)
    return feature.segments.some(
      (s) => position >= s.start && position < s.end,
    );
  return containsBase(state.selection, position, active().sequence.length);
}
function mainTitle(title, subtitle, actions = "") {
  return `<div class="view-title"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div><div class="view-actions">${actions}</div></div>`;
}
const sequenceScrollPositions = new WeakMap();
const sequenceScrollLayouts = new WeakMap();
let sequenceScroller = null,
  sequenceScrollerDoc = null,
  sequenceModel = null;
let sequenceReflow = false;
function fittedSequenceLineLength() {
  const panel = $("#main-panel"),
    style = getComputedStyle(panel);
  return sequenceLineLength(
    panel.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight),
    { group: state.sequenceGroup },
  );
}
// Preserve the editor, its scrollbar and the DOM of unchanged rows. Presentation
// state can change at pointer frequency without invalidating the row data.
function sequenceLayoutKey(width) {
  return JSON.stringify([width, state.sequenceGroup, state.showFeatures, state.showPrimers,
    state.showEnzymes, state.mapSelectedEnzymesOnly, [...state.mapEnzymes], state.complement,
    state.editBases, state.inlineProteins, state.proteinLetterFormat,
    state.sequenceFrames, state.sequenceFrameCode]);
}

function refreshSequence() {
  const doc = active(), editor = $("#sequence-editor"), model = sequenceModel;
  if (!doc || doc !== sequenceScrollerDoc || !editor || !model?.original ||
      sequenceReflow || displayRecord(doc) !== doc ||
      model.layout !== sequenceLayoutKey(fittedSequenceLineLength())) return false;
  const dataChanged = doc.annotationChanges !== model.revision || doc.sequence !== model.sequence ||
    model.features !== doc.features || model.primers !== doc.primers ||
    model.updating !== pendingSites(doc);
  if (dataChanged && (!state.editBases || !model.virtual || !virtualRows(doc.sequence.length, true)))
    return false;
  const selectionChanged = state.selection !== model.selection;
  const matchesChanged = state.matches !== model.matches;
  const caretChanged = state.editBases && model.caret !== state.caret;
  if (dataChanged) {
    const anchor = sequenceScroller.anchor();
    const before = model.offsets[Math.floor(anchor/model.rowBases)];
    const scroll = editor.scrollTop;
    renderSequence(doc,true);
    sequenceScroller.rebind(sequenceModel);
    const after = sequenceModel.offsets[Math.floor(anchor/model.rowBases)];
    if (sequenceModel.offsets.at(-1) <= 7_999_976 && Number.isFinite(after))
      editor.scrollTop = scroll + after - before;
    $("#main-panel .view-title p").textContent = sequenceSubtitle(doc);
  } else {
    if (matchesChanged) {
      model.matches = state.matches;
      model.hit = intervalIndex(model.matches,doc.sequence.length);
    }
    if (matchesChanged || selectionChanged || caretChanged)
      sequenceScroller.invalidateDetached();
    model.selection = state.selection;
    model.caret = state.caret;
  }
  if (dataChanged || selectionChanged) {
    $("#main-panel .selection-overview").outerHTML = sequenceOverview(doc);
    $('#main-panel [data-command="create-selection-primer"]').disabled = !state.selection;
    for (const track of editor.querySelectorAll(".sequence-primer-track"))
      track.classList.toggle("selected-primer-track",track.dataset.primer===state.selection?.primerId);
  }
  if (dataChanged) $(".sequence-legend").hidden = !sequenceModel.hasPrimerTracks;
  if (dataChanged || selectionChanged || matchesChanged) {
    const ranges = selectedFeature()?.segments || state.selection?.segments ||
      (state.selection ? [state.selection] : []);
    paintHighlight(editor, dataChanged || selectionChanged ? intervalIndex(ranges,doc.sequence.length) : null,
      dataChanged || matchesChanged ? sequenceModel.hit : null);
  }
  if (dataChanged || caretChanged) paintCaret(editor, state.caret, doc.sequence.length);
  sequenceScroller.focusPosition(state.sequenceTarget,state.selection?.featureId ? "center" : "nearest");
  state.sequenceTarget = null;
  if (dataChanged) renderToolPages();
  annotationReview.sync(state.view);
  return true;
}


function renderMain() {
  if (siteUpdate && (!active() || !pendingSites(active()) || state.view !== "sequence" ||
    !state.showEnzymes || !state.editBases)) cancelSiteUpdate();
  if (sequenceScroller && state.view === "sequence" && refreshSequence()) return;
  if (sequenceScroller) {
    sequenceScrollLayouts.set(sequenceScrollerDoc, {
      rowBases: sequenceModel.rowBases,
      anchor: sequenceScroller.anchor(),
    });
    sequenceScrollPositions.set(
      sequenceScrollerDoc,
      sequenceScroller.destroy(),
    );
    sequenceScroller = null;
    sequenceModel = null;
    sequenceScrollerDoc = null;
  }
  const panel = $("#main-panel"),
    doc = active();
  const oldId = panel.dataset.documentId;
  const prior = panel.dataset.view;
  const canvas = panel.querySelector(".map-canvas");
  if (oldId && workspaces.has(oldId)) scrollMemory.set(oldId + ":" + prior, {
    top: panel.scrollTop, left: panel.scrollLeft, x: canvas?.scrollLeft, y: canvas?.scrollTop,
    tableTop: panel.querySelector(".data-card, .wf-scroll")?.scrollTop,
  });
  const previousPage = toolPages.get(panel.dataset.tool);
  if (previousPage && previousPage.documentId === panel.dataset.documentId)
    previousPage.scrollTop = panel.scrollTop;
  renderToolPages();
  panel.dataset.view = state.view;
  panel.dataset.documentId = doc?.id || "";
  if (!doc) {
    annotationReview.sync(state.view);
    panel.innerHTML = `<div class="welcome-card">${icon("dna")}<h2>A clearer view of your sequences</h2><p>Open a GenBank, FASTA, SnapGene DNA, or AB1 file.<br>Or explore the supplied pET-21b(+) example plasmid.</p><button class="button primary" data-action="open">${icon("folder-open")}Open sequence file</button><br><button class="text-button" data-action="example" style="margin:auto">Load example plasmid</button></div>`;
    return;
  }
  switch (state.view) {
    case "map": {
      const record = displayRecord(doc);
      const tight = state.mapStyle==="tight" && doc.topology==="circular"
        ? tightMapView(record,state) : null;
      panel.innerHTML = renderMap(record,tight);
      connectMapLabels(panel.querySelector("#plasmid-map"),state.selection);
      if (tight) mountTightChoices(panel,tight,state,redrawTightMap);
      break;
    }
    case "sequence":
      panel.innerHTML = renderSequence(displayRecord(doc));
      break;
    case "features":
      panel.innerHTML = renderFeatures(doc);
      break;
    case "primers":
      panel.innerHTML = workbench.render("primers", doc);
      break;
    case "library":
    case "alignment":
    case "assembly":
      panel.innerHTML = workbench.render(state.view, doc);
      break;
    case "enzymes":
      panel.innerHTML = renderEnzymes(doc);
      break;
    case "translation":
      panel.innerHTML = renderTranslation(doc);
      break;
    case "trace":
      panel.innerHTML = renderTrace(doc);
      break;
    case "changes":
      panel.innerHTML = renderChanges(doc);
      break;
    case "history":
      panel.innerHTML = renderEditHistory(doc);
      break;
  }
  if (state.view === "sequence") {
    const previous = sequenceScrollLayouts.get(doc);
    if (
      previous &&
      previous.rowBases !== sequenceModel.rowBases &&
      state.sequenceTarget === null
    ) {
      state.sequenceTarget = previous.anchor;
      sequenceReflow = true;
    }
    sequenceScrollerDoc = doc;
    sequenceScroller = mountSequenceScroll($("#sequence-editor"), {
      ...sequenceModel,
      scrollTop: sequenceReflow ? 0 : sequenceScrollPositions.get(doc) || 0,
      target: state.sequenceTarget,
      targetAlign: sequenceReflow
        ? "start"
        : state.selection?.featureId
          ? "center"
          : "nearest",
    });
    state.sequenceTarget = null;
    sequenceReflow = false;
  }
  if (["map", "sequence"].includes(state.view)) {
    const pending = displayRecord(doc).features.filter(
      (f) => f.pendingAnnotation,
    );
    if (pending.length)
      panel.insertAdjacentHTML(
        "afterbegin",
        `<p class="annotation-preview-notice" id="annotation-preview-notice" role="status">Temporary preview: ${pending.length} selected annotation(s). Confirm in the review panel to keep them.</p>`,
      );
    const pendingIds = new Set([
      ...pending.map((f) => f.id),
      ...displayRecord(doc)
        .primers.filter((p) => p.pendingAnnotation)
        .map((p) => p.id),
    ]);
    for (const element of panel.querySelectorAll(
      "[data-feature],[data-primer]",
    ))
      if (pendingIds.has(element.dataset.feature || element.dataset.primer))
        element.dataset.annotationPreview = "true";
  }
  annotationReview.sync(state.view);
  if (state.view === "primers") mutagenesisUI.mount();
  if (["features","enzymes"].includes(state.view))
    enhanceTable(panel.querySelector(".data-card .data-table"),state.view,state.tableSorting);
  const toolPage = toolPages.get(panel.dataset.tool);
  const stored = scrollMemory.get(doc.id + ":" + state.view);
  panel.scrollTop = (toolPage ? toolPage.scrollTop : stored?.top) || 0;
  panel.scrollLeft = stored?.left || 0;
  const nextCanvas = panel.querySelector(".map-canvas");
  if (nextCanvas && stored) {
    nextCanvas.scrollLeft = stored.x ?? (nextCanvas.scrollWidth-nextCanvas.clientWidth)/2;
    nextCanvas.scrollTop = stored.y ?? (nextCanvas.scrollHeight-nextCanvas.clientHeight)/2;
  }
  const table = panel.querySelector(".data-card, .wf-scroll");
  if (stored?.tableTop && table) table.scrollTop = stored.tableTop;
  hydrateIcons(panel);
}

const point = (cx, cy, r, angle) => [
  cx + r * Math.cos(angle),
  cy + r * Math.sin(angle),
];
const xy = (point) => point.map((v) => v.toFixed(2)).join(" ");
function ringPath(cx, cy, r, width, start, end, strand = 0) {
  let span = end - start;
  if (span < 0.001) span = 0.001;
  if (span > Math.PI * 2 - 0.005) end = start + Math.PI * 2 - 0.005;
  const arrow = Math.min(0.08, (end - start) * 0.4),
    inner = r - width / 2,
    outer = r + width / 2;
  const a = start + (strand === -1 ? arrow : 0),
    b = end - (strand === 1 ? arrow : 0),
    large = b - a > Math.PI ? 1 : 0;
  return `M ${xy(point(cx, cy, outer, a))} A ${outer} ${outer} 0 ${large} 1 ${xy(point(cx, cy, outer, b))}${strand === 1 ? ` L ${xy(point(cx, cy, r, end))}` : ""} L ${xy(point(cx, cy, inner, b))} A ${inner} ${inner} 0 ${large} 0 ${xy(point(cx, cy, inner, a))}${strand === -1 ? ` L ${xy(point(cx, cy, r, start))}` : ""} Z`;
}
function circularSvg(doc, {exporting=false, features=state.showFeatures, primers=state.showPrimers,
  enzymes=state.showEnzymes, showLengths=true, tight=state.mapStyle==="tight", layout=null,
  outlineLabels=exporting} = {}) {
  const sites = enzymes ? currentMapEnzymes(doc,undefined,true).sites : [];
  const selection = exporting ? null : state.selection;
  if (tight)
    return compactCircularSvg(doc, {
      showFeatures: features,
      outlineLabels,
      hiddenFeatures: state.tightHidden,
      layout: features ? layout : null,
      showPrimers: primers,
      showEnzymes: enzymes,
      enzymes: sites.map(({ enzyme, site }) => ({
        ...enzyme,
        sites: [site],
      })),
      zoom: 1,
      selectedFeatureId: selection?.featureId || selection?.pendingFeatureId,
      selectionSegments: exporting || !features || state.tightHidden.has(selection?.featureId)
        ? [] : selectedFeature()?.segments || [],
    });
  const len = doc.sequence.length,
    cx = 375,
    cy = 235,
    r = 145,
    tau = Math.PI * 2,
    angle = (pos) => (pos / len) * tau - Math.PI / 2;
  let svg = `<svg id="plasmid-map" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 470" role="img" aria-label="Circular map of ${e(doc.name)}"><rect width="750" height="470" fill="white"/><g transform="translate(${cx} ${cy}) scale(1) translate(${-cx} ${-cy})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#536271" stroke-width="1.2"/><circle cx="${cx}" cy="${cy}" r="${r - 9}" fill="none" stroke="#f0f3f3" stroke-width="1"/>`;
  const step =
    [
      10, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000, 500000,
    ].find((v) => len / v <= 11) || 500000;
  for (let position = 0; position < len; position += step / 5) {
    const major = position % step === 0,
      outer = point(cx, cy, r - 15, angle(position)),
      inner = point(cx, cy, r - (major ? 22 : 19), angle(position));
    svg += `<path d="M ${xy(outer)} L ${xy(inner)}" fill="none" stroke="#bac5c8" stroke-width="${major ? 1 : 0.65}"/>`;
    if (major) {
      const text = point(cx, cy, r - 34, angle(position));
      svg += `<text x="${text[0]}" y="${text[1] + 3}" text-anchor="middle" font-size="9" fill="#58697a" font-family="Arial,sans-serif">${position === 0 ? "1" : number(position)}</text>`;
    }
  }
  if (selection) {
    const segments =
      selectedFeature()?.segments ||
      [{ start: selection.start, end: selection.end }].flatMap(
        (s) =>
          s.start < s.end
            ? [s]
            : [
                { start: s.start, end: len },
                { start: 0, end: s.end },
              ],
      );
    for (const segment of segments)
      svg += `<path d="${ringPath(cx, cy, r, 29, angle(segment.start), angle(segment.end))}" fill="#e0eee5"/>`;
  }
  const visible = mappedFeatures(doc);
  if (features)
    for (const feature of visible) {
      for (const segment of feature.segments) {
        const selected = selection?.featureId === feature.id;
        svg += `<path class="feature-arc" data-feature="${e(feature.id)}" d="${ringPath(cx, cy, r, selected ? 21 : 17, angle(segment.start), angle(segment.end), feature.strand)}" fill="${displayedColor(feature)}" stroke="${selected ? "#204b75" : "#455463"}" stroke-width="${selected ? 1.4 : 0.6}"><title>${e(feature.name)} · ${e(displayLocation(feature))} · ${number(featureLength(feature))} bp</title></path>`;
      }
    }
  if (primers)
    for (const primer of doc.primers)
      for (const site of primer.sites)
        for (const segment of site.segments)
          svg += `<path class="feature-arc" data-primer="${e(primer.id)}" d="${ringPath(cx, cy, r + 17, 5, angle(segment.start), angle(segment.end), site.strand)}" fill="#4d9987"><title>${e(primer.name)}</title></path>`;
  const rails = circularLabels(doc, features ? visible : [], sites, {cx,cy,r,showLengths});
  if (rails.extended > 0) {
    const height = 470 + 2*rails.extended;
    svg = svg.replace('viewBox="0 0 750 470"', 'viewBox="0 ' + (-rails.extended) + ' 750 ' + height + '"')
      .replace('<rect width="750" height="470"', '<rect y="' + (-rails.extended) + '" width="750" height="' + height + '"');
  }
  svg += rails.svg;
  svg += `<rect data-rename-plasmid="true" role="button" tabindex="0" aria-label="Rename plasmid" x="${cx - 145}" y="${cy - 31}" width="290" height="32" fill="transparent"/><text data-rename-plasmid="true" role="button" tabindex="0" aria-label="Rename plasmid" x="${cx}" y="${cy - 10}" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="600" fill="#213e36">${e(shortLabel(doc.name,174,18))}</text><text x="${cx}" y="${cy + 13}" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" fill="#365a51">${number(len)} bp</text><text x="${cx}" y="${cy + 32}" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" letter-spacing=".7" fill="#58746d">${doc.topology.toUpperCase()} DNA</text></g></svg>`;
  return svg;
}
function linearSvg(doc, {exporting=false,features=state.showFeatures,primers=state.showPrimers,
  enzymes=state.showEnzymes,showLengths=true} = {}) {
  const sites = enzymes ? currentMapEnzymes(doc,undefined,true).sites : [];
  return linearMap(doc,{features,primers,sites,selected:exporting ? null : state.selection?.featureId,showLengths});
}
// Keep common cloning enzymes visible when the full catalog has many single cutters.
function mapEnzymeOrder(a, b) {
  return (
    Number(state.mapEnzymes.has(b.name)) -
      Number(state.mapEnzymes.has(a.name)) ||
    commonEnzymeRank(a.name) - commonEnzymeRank(b.name) ||
    a.name.localeCompare(b.name)
  );
}
let enzymeCache;
function documentEnzymeSites(doc) {
  if (enzymeCache?.sequence !== doc.sequence || enzymeCache.topology !== doc.topology)
    enzymeCache = { sequence: doc.sequence, topology: doc.topology, results: restrictionSites(doc) };
  return enzymeCache.results;
}
function currentMapEnzymes(doc, siteLimit, visible = state.showEnzymes) {
  if (!visible) return { sites: [], total: 0, omitted: 0 };
  return mapEnzymeSites(documentEnzymeSites(doc).slice().sort(mapEnzymeOrder), {
    visible,
    selectedOnly: state.mapSelectedEnzymesOnly,
    selected: state.mapEnzymes,
    siteLimit,
  });
}
function redrawTightMap(focus) {
  const center = mapCenter($(".map-canvas"));
  const top = $(".tight-rows")?.scrollTop || 0;
  renderDocuments();
  renderHeader();
  renderMain();
  restoreMapCenter($(".map-canvas"),center);
  const rows = $(".tight-rows");
  if (rows) rows.scrollTop = top;
  if (focus) $(focus)?.focus({preventScroll:true});
}
function renderMap(doc,tight) {
  const legend = tight ? (state.showFeatures ? tight.visible : []) : doc.features;
  const featureTypes = [
    ...new Set(
      legend
        .filter(
          (f) => f.type !== "source" && !f.qualifiers?.alignment_operation,
        )
        .map((f) => f.type),
    ),
  ].slice(0, 4);
  const legendMarkers = type => {
    const colors = [...new Set(legend.filter(f => f.type === type).map(displayedColor))];
    return colors.slice(0,3).map(color => '<i style="background:'+color+'"></i>').join("");
  };
  const differenceLegend = [
    ...new Map(
      legend
        .filter((f) => f.qualifiers?.alignment_operation)
        .map((f) => [f.qualifiers.alignment_operation[0], f]),
    ).values(),
  ]
    .map(
      (f) =>
        `<span><i style="background:${safeColor(f.color)}"></i>${e({ X: "Substitution", I: "Insertion", D: "Deletion junction", N: "Uncertain DNA" }[f.qualifiers.alignment_operation[0]] || "Alignment difference")}</span>`,
    )
    .join("");
  const enzymeMap = currentMapEnzymes(doc);
  const enzymeNotice =
    state.showEnzymes && state.mapSelectedEnzymesOnly
      ? enzymeMap.omitted
        ? `Showing ${enzymeMap.sites.length} of ${enzymeMap.total} selected cut sites. Select fewer enzymes for a clearer map.`
        : enzymeMap.total
          ? `${enzymeMap.total} selected cut site${enzymeMap.total === 1 ? "" : "s"} shown.`
          : "No selected cut sites. Use the Map checkboxes in the Enzymes tab."
      : "";
  return `<div class="map-card"><div class="map-toolbar"><div class="segmented"><button data-layout="circular" class="${doc.topology === "circular" ? "active" : ""}">Circular</button><button data-layout="linear" class="${doc.topology === "linear" ? "active" : ""}">Linear</button></div><label class="check-label map-tight-control" title="Show a single ring and choose which features appear on the map and in its exports."><input type="checkbox" id="map-tight" ${state.mapStyle === "tight" ? "checked" : ""} ${doc.topology === "circular" ? "" : "disabled"}>Tight map</label>${tight ? tightControls(tight,state,icon) : ""}<div class="map-visibility">${[
    ["showFeatures", "Features"],
    ["showPrimers", "Primers"],
    ["showEnzymes", "Enzymes"],
  ]
    .map(
      ([key, label]) =>
        `<label class="check-label"><input type="checkbox" data-layer="${key}" ${state[key] ? "checked" : ""}>${label}</label>`,
    )
    .join(
      "",
    )}</div><label class="check-label map-selected-enzyme-control" title="Show only enzymes checked in the Map column of the Enzymes table; enables enzyme visibility."><input type="checkbox" id="map-selected-enzymes" ${state.mapSelectedEnzymesOnly ? "checked" : ""}>Selected enzymes only (${state.mapEnzymes.size})</label></div>${enzymeNotice ? `<p class="map-enzyme-notice" role="status">${e(enzymeNotice)}</p>` : ""}${tight ? '<div class="tight-frame">'+tightPanel(tight,state,icon,e) : ""}<div class="map-canvas${state.zoom > 1 ? " magnified" : ""}" style="--map-zoom:${state.zoom}">${doc.topology === "circular" ? circularSvg(doc,{layout:tight?.layout}) : linearSvg(doc)}</div>${tight ? "</div>" : ""}<div class="map-bottom"><div class="map-legend">${featureTypes.map((type) => `<span>${legendMarkers(type)}${e({ CDS: "Coding sequence", rep_origin: "Origin", promoter: "Promoter", terminator: "Terminator" }[type] || type)}</span>`).join("")}${differenceLegend}</div><div class="zoom-controls"><button data-action="zoom-out" aria-label="Zoom out">${icon("minus")}</button><span>${Math.round(state.zoom * 100)}%</span><button data-action="zoom-in" aria-label="Zoom in">${icon("plus")}</button><button data-action="zoom-reset" aria-label="Reset zoom">${icon("target")}</button></div></div></div><div class="canvas-hint">${icon("info")}Select an annotation to inspect its sequence and details.</div>${sequenceOverview(doc)}`;
}
function sequenceOverview(doc) {
  const lanes = packSequenceLanes(
    doc.features.filter((f) => f.type !== "source"),
    0,
    doc.sequence.length,
  );
  const selected = doc.features.find(
    (f) =>
      f.id ===
      (state.selection?.featureId || state.selection?.pendingFeatureId),
  );
  const ranges =
    state.selection?.segments ||
    selected?.segments ||
    (state.selection
      ? state.selection.start < state.selection.end
        ? [{ start: state.selection.start, end: state.selection.end }]
        : [
            { start: state.selection.start, end: doc.sequence.length },
            { start: 0, end: state.selection.end },
          ]
      : []);
  return `<section class="selection-overview" aria-label="Sequence overview"><div class="selection-overview-header"><span>SEQUENCE OVERVIEW${selected ? ` · ${e(selected.name)}` : ""}</span><span>${number(doc.sequence.length)} bp</span></div><div class="overview-scroll"><div class="mini-track" role="group" aria-label="Annotated regions" style="height:${Math.max(18, lanes.length * 12)}px">${ranges.map((r) => `<span class="mini-selected-range" style="left:${(r.start / doc.sequence.length) * 100}%;width:${((r.end - r.start) / doc.sequence.length) * 100}%"></span>`).join("")}${lanes.flatMap((lane, index) => lane.flatMap(({ track, pieces }) => pieces.map((s) => `<button class="mini-feature${selected?.id === track.id ? " selected" : ""}" data-feature="${e(track.id)}" aria-label="Overview annotation ${e(track.name)} · ${e(displayLocation(track))}" aria-pressed="${selected?.id === track.id}" title="${e(track.name)} · ${e(displayLocation(track))}" style="left:min(${(s.start / doc.sequence.length) * 100}%,calc(100% - 4px));width:${((s.end - s.start) / doc.sequence.length) * 100}%;top:${index * 12 + 2}px;background:${displayedColor(track)}"></button>`))).join("")}</div></div><div class="mini-ticks">${Array.from({ length: 6 }, (_, i) => `<span>${i ? number(Math.round((doc.sequence.length * i) / 5)) : "1"}</span>`).join("")}</div></section>`;
}
function sequenceAnnotations(tracks, offset, length, group = 10) {
  const rowEnd = offset + length;
  const pieces = tracks
    .flatMap((track) =>
      track.segments
        .filter((segment) => segment.start < rowEnd && segment.end > offset)
        .map((segment) => ({
          track,
          segment,
          start: Math.max(segment.start, offset) - offset,
          end: Math.min(segment.end, rowEnd) - offset,
        })),
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const lanes = [];
  const html = pieces
    .map(({ track, segment, start, end }) => {
      let lane = lanes.findIndex((stop) => stop <= start);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = end;
      const arrow =
        track.strand === 1 && segment.end <= rowEnd
          ? "forward"
          : track.strand === -1 && segment.start >= offset
            ? "reverse"
            : "continuation";
      let color = displayedColor(track).slice(1);
      if (color.length === 3) color = [...color].map((c) => c + c).join("");
      return `<span class="sequence-annotation ${arrow}" data-${track.primer ? "primer" : "feature"}="${e(track.id)}" role="button" tabindex="0" aria-label="${e(track.name)} · ${track.primer ? "primer" : "feature"} · ${e(displayLocation(track))}" title="${e(track.name)} · ${e(displayLocation(track))}" style="--start:${start};--length:${end - start};--start-groups:${Math.floor(start / group)};--groups:${Math.floor((end - 1) / group) - Math.floor(start / group)};--lane:${lane};--track-color:#${color};background:#${color}38">${e(track.name)}</span>`;
    })
    .join("");
  return html
    ? `<div class="sequence-annotations" style="--lanes:${lanes.length}">${html}</div>`
    : "";
}
// During continuous typing, discard outdated decoration immediately and update
// once the user pauses. Map and table requests always read current results.
let siteUpdate = null;
const pendingSites = doc => siteUpdate?.doc === doc && siteUpdate.sequence === doc.sequence &&
  siteUpdate.topology === doc.topology;
function cancelSiteUpdate() {
  if (!siteUpdate) return;
  clearTimeout(siteUpdate.timer);
  siteUpdate.worker?.terminate();
  siteUpdate = null;
}
function refreshSitesAfterEdit(doc) {
  cancelSiteUpdate();
  if (!state.showEnzymes || state.view !== "sequence") return;
  const {sequence,topology} = doc;
  const job = siteUpdate = {doc,sequence,topology};
  function finish(results) {
    if (job !== siteUpdate) return;
    cancelSiteUpdate();
    if (active() !== doc || sequence !== doc.sequence || topology !== doc.topology ||
        state.view !== "sequence" || !state.showEnzymes) return;
    if (results) enzymeCache = {sequence,topology,results};
    // The normal synchronous path is the fallback if the webview blocks workers.
    renderMain();
  }
  job.timer = setTimeout(() => {
    if (siteUpdate !== job) return;
    try {
      const worker = job.worker = new Worker(new URL("./site-display-worker.mjs", import.meta.url), {type:"module"});
      worker.onmessage = event => finish(event.data.results);
      worker.onmessageerror = () => finish();
      worker.onerror = event => {event.preventDefault();finish();};
      worker.postMessage({sequence,topology});
    } catch {finish();}
  }, 300);
}
function sequenceSubtitle(doc) {
  return number(doc.sequence.length) + " bases" +
    (state.editBases ? " · Editing" : "") +
    (pendingSites(doc) ? " · Refreshing enzyme labels…" : "");
}


function renderSequence(doc, rebind=false) {
  const features = doc.features.filter((f) => f.type !== "source");
  const tracks = state.showFeatures
    ? features.filter((f) => f.type !== "primer_bind")
    : [];
  const primers = state.showPrimers ? sequencePrimerTracks(doc) : [];
  const frames = FRAME_SETS[state.sequenceFrames] || [];
  const group = state.sequenceGroup;
  const rowBases = fittedSequenceLineLength();
  const enzymeRows = new Map();
  const updating = pendingSites(doc);
  for (const { enzyme, site } of updating ? [] : currentMapEnzymes(doc, Infinity).sites) {
    const position = Math.min(doc.sequence.length - 1, site.cut);
    const row = Math.floor(position / rowBases);
    if (!enzymeRows.has(row)) enzymeRows.set(row, new Map());
    const cuts = enzymeRows.get(row);
    if (!cuts.has(position)) cuts.set(position, []);
    cuts.get(position).push({ name: enzyme.name, cut: site.cut });
  }

  const options = {
    group,
    format: state.proteinLetterFormat,
    get selected() {return state.selection?.primerId;},
    isSelected,
  };
  const inlineWarnings = new Set();
  const readCodingTracks = createCodingTrackReader(doc);
  const offsets = sequenceDisplayOffsets(doc.sequence.length, {
    features: tracks,
    primers,
    cds: state.inlineProteins ? features.filter((f) => f.type === "CDS") : [],
    frames,
    complement: state.complement,
    editing: state.editBases,
    enzymeRows,
    rowBases,
  });
  const model = {
    length:doc.sequence.length, offsets, rowBases, sequence:doc.sequence,
    virtual:virtualRows(doc.sequence.length,state.editBases), updating,
    hasPrimerTracks: primers.length > 0,
    layout:sequenceLayoutKey(rowBases), original:doc === active(), revision:doc.annotationChanges,
    features:doc.features, primers:doc.primers, selection:state.selection, caret:state.caret,
    matches:state.matches, hit:intervalIndex(state.matches,doc.sequence.length),
  };
  const renderRows = (start, end, separate=false) => {
    const inline = state.inlineProteins
      ? readCodingTracks(
          Math.max(0, start - 2),
          Math.min(doc.sequence.length, end + 2),
        )
      : { tracks: [], warnings: [] };
    for (const warning of inline.warnings) inlineWarnings.add(warning);
    const notice = $("#sequence-inline-warnings");
    if (notice) notice.textContent = [...inlineWarnings].join(" · ");
    const frameTracks = readingFrameTracks(
      doc,
      frames,
      start,
      end,
      state.sequenceFrameCode,
    );
    const rows = [];
    for (let offset = start; offset < end; offset += rowBases) {
      const sequence = doc.sequence.slice(
        offset,
        Math.min(offset + rowBases, end),
      );
      const annotations = features.filter((f) =>
        f.segments.some(
          (s) => s.start < offset + sequence.length && s.end > offset,
        ),
      );
      const protein = (negative) =>
        renderSequenceProteins(
          inline.tracks.filter((t) => (t.strand === -1) === negative),
          offset,
          sequence.length,
          options,
        );
      const reading = (negative) =>
        renderSequenceProteins(
          frameTracks.filter((t) => (t.strand === -1) === negative),
          offset,
          sequence.length,
          { ...options, frames: true },
        );
      const primer = (negative) =>
        renderSequencePrimers(
          primers.filter((t) => (t.strand === -1) === negative),
          offset,
          sequence.length,
          options,
        );
      const annotation = (negative) =>
        sequenceAnnotations(
          tracks.filter((t) => (t.strand === -1) === negative),
          offset,
          sequence.length,
          group,
        );
      const cuts = enzymeRows.get(offset / rowBases);
      const enzymeLabels = new Map();
      for (const [position, sites] of cuts || []) {
        const bin = Math.floor((position - offset) / 10) * 10;
        if (!enzymeLabels.has(bin)) enzymeLabels.set(bin, []);
        enzymeLabels.get(bin).push(...sites);
      }
      const enzymeTrack = cuts ? `<div class="sequence-ruler sequence-enzyme-track" aria-label="Restriction sites">${[...enzymeLabels].map(([position, sites]) =>
        `<span style="--pos:${position};--groups:${Math.floor(position / group)}" title="${e(sites.map(({ name, cut }) => name + " at bond " + cut).join(", "))}">${e(sites[0].name)}${sites.length > 1 ? " +" + (sites.length - 1) : ""}</span>`).join("")}</div>` : "";
      const dna = [...sequence]
        .map((base, i) => {
          const pos = offset + i,
            feature = annotations.find((f) =>
              f.segments.some((s) => pos >= s.start && pos < s.end),
            );
          const hit = model.hit(pos);
          return `<span data-position="${pos}" data-base="${base}" class="base ${cuts?.has(pos) ? "restriction-cut" : ""} ${state.editBases && state.caret === pos ? "sequence-caret" : ""} ${isSelected(pos) ? "selected" : ""} ${hit ? "search-hit" : ""} ${feature && (feature.type === "primer_bind" ? state.showPrimers : state.showFeatures) ? "annotated" : ""} ${/[ACGT]/.test(base) ? "" : "ambiguous"}" style="--feature-color:${feature ? displayedColor(feature) : safeColor()}" title="Base ${number(pos + 1)}${feature ? " · " + e(feature.name) : ""}${cuts?.has(pos) ? " · " + e(cuts.get(pos).map(({ name, cut }) => name + " at bond " + cut).join(", ")) : ""}">${base}</span>`;
        })
        .join("");
      const ruler = Array.from(
        { length: Math.ceil(sequence.length / group) },
        (_, i) => {
          const pos = i * group;
          return `<span style="--pos:${pos};--groups:${i}">${number(offset + pos + 1)}</span>`;
        },
      ).join("");
      rows.push(`<div class="sequence-row" data-sequence-row="${offset / rowBases}" data-group="${group}" style="height:${offsets[offset / rowBases + 1] - offsets[offset / rowBases]}px;--row-groups:${rowBases / group - 1};--row-bases:${rowBases}">${enzymeTrack}${annotation(false)}${protein(false)}${reading(false)}${primer(false)}<div class="sequence-track reference-track"><span class="row-coordinate">${number(offset + 1)} <small>5′</small></span><div class="bases">${dna}</div><span class="strand-end">3′</span></div><div class="sequence-ruler">${ruler}</div>${state.complement ? `<div class="sequence-track complement-track"><span class="row-coordinate">3′</span><div class="bases">${[...complement(sequence)].map((base, i) => `<span data-complement-position="${offset + i}" class="base ${isSelected(offset + i) ? "selected" : ""}">${base}</span>`).join("")}</div><span class="strand-end">5′</span></div>` : ""}${primer(true)}${reading(true)}${protein(true)}${annotation(true)}${state.editBases && offset + sequence.length === doc.sequence.length ? `<span class="sequence-end-caret" aria-label="Cursor at sequence end">${state.caret === doc.sequence.length ? "│" : ""}</span>` : ""}</div>`);
    }
    return separate ? rows : rows.join("");
  };
  const {virtual} = model;
  model.renderRows = renderRows;
  sequenceModel = model;
  if (rebind) return;
  const frameOptions = [
    ["none", "Off"],
    ["+1", "+1"],
    ["+2", "+2"],
    ["+3", "+3"],
    ["forward", "Forward 3 frames"],
    ["-1", "−1"],
    ["-2", "−2"],
    ["-3", "−3"],
    ["reverse", "Reverse 3 frames"],
    ["six", "All 6 frames"],
  ];
  return (
    mainTitle(
      "Sequence",
      sequenceSubtitle(doc),
      `<label class="check-label direct-edit-toggle"><input type="checkbox" id="direct-base-edit" ${state.editBases ? "checked" : ""} ${doc.trace ? "disabled" : ""}>Edit bases</label><button class="button" data-command="create-selection-primer" ${state.selection ? "" : "disabled"}>Create primer from selection…</button><button class="button" data-command="design-primers">Primer design…</button><button class="button" data-action="annotate">${icon("plus")}Add annotation</button>`,
    ) +
    `<div class="sequence-controls"><label class="check-label"><input type="checkbox" data-layer="showFeatures" ${state.showFeatures ? "checked" : ""}>Features</label><label class="check-label"><input type="checkbox" data-layer="showPrimers" ${state.showPrimers ? "checked" : ""}>Primers</label><label class="check-label"><input type="checkbox" data-layer="showEnzymes" ${state.showEnzymes ? "checked" : ""}>Enzymes</label><label class="check-label"><input type="checkbox" data-layer="complement" ${state.complement ? "checked" : ""}>Complement</label><label class="check-label"><input type="checkbox" id="inline-proteins" ${state.inlineProteins ? "checked" : ""}>CDS proteins</label><label>Reading frames<select id="sequence-frames">${frameOptions.map(([value, label]) => `<option value="${value}" ${state.sequenceFrames === value ? "selected" : ""}>${label}</option>`).join("")}</select></label><label ${frames.length ? "" : "hidden"}>Frame genetic code<select id="sequence-frame-code" ${frames.length ? "" : "disabled"}>${[
      [1, "Standard (1)"],
      [2, "Vertebrate mitochondrial (2)"],
      [11, "Bacterial / plastid (11)"],
    ]
      .map(
        ([v, l]) =>
          `<option value="${v}" ${state.sequenceFrameCode === v ? "selected" : ""}>${l}</option>`,
      )
      .join(
        "",
      )}</select></label><label ${state.inlineProteins || frames.length ? "" : "hidden"}>Protein notation<select id="protein-letter-format" ${state.inlineProteins || frames.length ? "" : "disabled"}><option value="one" ${state.proteinLetterFormat === "one" ? "selected" : ""}>1-letter</option><option value="three" ${state.proteinLetterFormat === "three" ? "selected" : ""}>3-letter</option></select></label><label>Group bases<select id="sequence-group"><option value="10" ${group === 10 ? "selected" : ""}>10</option><option value="3" ${group === 3 ? "selected" : ""}>3</option></select></label></div><div class="sequence-legend" ${primers.length ? "" : "hidden"}><span><i class="primer-match-key"></i>Primer bases match template</span><span><i class="primer-mismatch-key"></i>Mismatch</span><span><i class="primer-ambiguous-key"></i>Mixed base</span><span>5′ tails are shown separately · arrows point toward primer 3′ ends</span></div><div class="sequence-card" id="sequence-editor" data-bases-per-line="${rowBases}" data-virtual="${virtual}" tabindex="0" role="textbox" aria-label="DNA sequence editor" aria-readonly="${!state.editBases}">${virtual ? "" : renderRows(0, doc.sequence.length)}</div><p class="notice" id="sequence-inline-warnings">${[...inlineWarnings].map(e).join(" · ")}</p>${sequenceOverview(doc)}`
  );
}
function returnButton() {
  return '<button class="button" data-action="return-editor">' + icon("back") + 'Back to editor</button>';
}
function renderChanges(doc) {
  commitHistory(doc);
  const graph = doc.editHistory, bases = [], prior = graph.nodes.find(x => x.id === graph.head)?.parent;
  const source = sources.get(doc);
  if (source) bases.push({key:"source", label:"Source · " + source.name, record:source});
  const saved = lastSaved.get(doc);
  const savedBaseline = saved && {key:"saved", label:"Last saved · " + saved.name, record:saved};
  if (saved && isDirty(doc)) bases.push(savedBaseline);
  graph.nodes.forEach((n,i) => {
    const prefix = i === 0 ? (graph.truncated ? "Earliest retained" : "Original") :
      n.id === prior ? "Previous" : n.id === graph.head ? "Current" : "State " + n.id;
    bases.push({key:"history-" + n.id, label:prefix + " · " + n.label, record:n.record, restore:n.id});
  });
  if (saved && !isDirty(doc)) bases.push(savedBaseline);
  for (const other of state.documents) if (other !== doc)
    bases.push({key:other.id, label:"Open document · " + other.name, record:other, external:true});
  return mainTitle("What Changed?", "Reviewing " + e(doc.name),
    returnButton() + '<button class="button" data-command="view-history">Edit history</button>') +
    changesView({doc, bases, selected:state.compareWith, escape:e});
}
function renderEditHistory(doc) {
  const graph = doc.editHistory,
    nodes = historyLayout(graph),
    width = Math.max(220, ...nodes.map((n) => n.x + 20)),
    height = Math.max(55, nodes.length * 34 + 12);
  const edges = nodes
    .map((n) => {
      const p = nodes.find((v) => v.id === n.parent);
      return p
        ? `<path d="M ${p.x} ${p.y} C ${n.x} ${p.y}, ${n.x} ${n.y}, ${n.x} ${n.y}" fill="none" stroke="#8ca99b" stroke-width="2"/>`
        : "";
    })
    .join("");
  const dots = nodes
    .map(
      (n) =>
        `<g><circle cx="${n.x}" cy="${n.y}" r="${n.id === graph.head ? 7 : 4}" fill="${n.id === graph.head ? "#187d66" : "#79968a"}"/><text x="${width + 12}" y="${n.y + 4}" font-size="12" fill="#344d43">${e(n.label)} · ${n.record.sequence.length} bp${n.id === graph.head ? " · current" : ""}</text></g>`,
    )
    .join("");
  return (
    mainTitle(
      "Persistent edit history",
      "Review saved states and return to an earlier branch.",
      returnButton() + '<button class="button primary" data-command="view-changes">What Changed?</button>',
    ) +
    `<p class="analysis-note">Projects retain up to 100 states or 20 MB. Restoring a state keeps trace and alignment evidence. Reports may need refreshing after the reference changes.</p>${graph.truncated ? '<div class="notice">History was trimmed to its size limit. Oversized individual states cannot be retained.</div>' : ""}<div class="data-card wf-scroll"><svg class="history-graph" width="${width + 600}" height="${height}" role="img" aria-label="DNA edit history graph">${edges}${dots}</svg></div><div class="data-card wf-scroll"><table class="data-table" id="edit-history"><thead><tr><th>State</th><th>Operation</th><th>DNA</th><th>Annotations</th><th>Action</th></tr></thead><tbody>${nodes.map((n) => `<tr><td>${n.id}${n.id === graph.head ? " · current" : ""}</td><td>${e(n.label)}<br><small>${e(new Date(n.time).toLocaleString())}</small></td><td>${n.record.sequence.length} bp</td><td>${n.record.features.length}</td><td><button class="button" data-action="compare-state" data-history-id="${n.id}">Compare</button> <button class="button" data-action="history-restore" data-history-id="${n.id}" ${n.id === graph.head ? "disabled" : ""}>Restore state</button></td></tr>`).join("")}</tbody></table></div>`
  );
}
function mergeDuplicateAnnotations() {
  const doc = active();
  if (!doc) return;
  const result = deduplicateFeatureAnnotations(doc);
  if (!result.removed.length) {
    toast("No overlapping same-name duplicates found.");
    return;
  }
  snapshot(doc, "Merge duplicate annotations");
  doc.features = result.features;
  doc.primers = result.primers;
  const replacement = result.replacements[state.selection?.featureId];
  if (replacement) {
    const kept = doc.features.find((f) => f.id === replacement);
    state.selection = {
      featureId: kept.id,
      start: kept.segments[0].start,
      end: kept.segments.at(-1).end,
      strand: kept.strand,
    };
  }
  render();
  toast(
    `Merged ${result.removed.length} duplicate annotation(s), keeping the longest same-name regions. Undo restores the originals.`,
  );
}
function renderFeatures(doc) {
  state.bulkSelected = new Set(
    [...state.bulkSelected].filter((id) =>
      doc.features.some((f) => f.id === id),
    ),
  );
  const features = doc.features.filter(
    (f) =>
      f.type !== "source" &&
      `${f.name} ${f.type}`.toLowerCase().includes(state.filter.toLowerCase()),
  );
  const duplicates = deduplicateFeatureAnnotations(doc).removed.length;
  return (
    mainTitle(
      "Features",
      `${number(features.length)} annotations on this sequence`,
      `<button class="button" data-action="annotate">${icon("plus")}Add annotation</button><button class="button" data-command="auto-annotation">Auto annotation…</button><button class="button" data-command="deduplicate-features" title="Merge overlapping same-name annotations across this document, keeping the longest. Names ignore capitalization. Undo restores the originals." ${duplicates ? "" : "disabled"}>Merge duplicate annotations (${duplicates})</button>`,
    ) +
    `<div class="wf-actions"><button class="button" data-action="bulk-select-visible">Select listed annotations</button><button class="button" data-action="bulk-clear">Clear selection</button><button class="button" data-action="bulk-remove" id="bulk-remove-button" ${state.bulkSelected.size ? "" : "disabled"}>Remove selected features</button><button class="button" data-action="bulk-open" id="bulk-open-button" ${state.bulkSelected.size ? "" : "disabled"}>Bulk edit selected</button><span id="bulk-selected-count">${state.bulkSelected.size} selected</span></div><div class="table-filter"><input class="inline-input" id="table-filter" placeholder="Filter annotations…" value="${e(state.filter)}" aria-label="Filter annotations"></div><div class="data-card">${features.length ? `<table class="data-table"><thead><tr><th>Select</th><th>Name</th><th>Type</th><th>Location</th><th>Length</th><th>Strand</th></tr></thead><tbody>${features.map((f) => `<tr data-feature="${e(f.id)}" tabindex="0" class="${state.selection?.featureId === f.id ? "selected" : ""}"><td><input type="checkbox" data-bulk-feature="${e(f.id)}" aria-label="Select annotation ${e(f.name)}" ${state.bulkSelected.has(f.id) ? "checked" : ""}></td><td><span class="feature-name"><i style="background:${displayedColor(f)}"></i>${e(f.name)}</span></td><td><span class="type-pill">${e(f.type)}</span></td><td>${e(displayLocation(f))}</td><td>${number(featureLength(f))} bp</td><td>${f.strand === -1 ? "← Reverse" : f.strand === 0 ? "—" : "→ Forward"}</td></tr>`).join("")}</tbody></table>` : '<div class="empty-message">No matching annotations. Add one or open an annotated GenBank file.</div>'}</div>`
  );
}
function renderEnzymes(doc) {
  const results = documentEnzymeSites(doc),
    shown = results.filter(
      (r) =>
        [r.name, ...r.aliases, r.recognition]
          .join(" ")
          .toLowerCase()
          .includes(state.enzymeFilter.toLowerCase()) &&
        (!state.enzymeVendor || r.vendors.includes(state.enzymeVendor)) &&
        (!state.enzymeClass ||
          (state.enzymeClass === "common"
            ? COMMON_ENZYME_NAMES.includes(r.name)
            : state.enzymeClass === "golden"
              ? r.goldenGate
              : state.enzymeClass === "iis"
                ? r.typeIIS
                : !r.digestible)) &&
        (!state.uniqueOnly || r.sites.length === 1),
    ),
    chosen = results.filter((r) => r.digestible && state.digest.has(r.name));
  if (state.enzymeClass === "common")
    shown.sort((a, b) => commonEnzymeRank(a.name) - commonEnzymeRank(b.name));
  const fragments = digestFragments(doc, chosen).sort(
    (a, b) => b.length - a.length,
  );
  return (
    mainTitle(
      "Restriction sites",
      `${ENZYMES.length} enzymes · NEB and Thermo Fisher · offline catalog`,
      "",
    ) +
    `<div class="table-filter"><input id="enzyme-filter" class="inline-input" aria-label="Filter enzymes" placeholder="Name, HF/FastDigest product, or recognition site…" value="${e(state.enzymeFilter)}"><label>Vendor<select id="enzyme-vendor" aria-label="Enzyme vendor">${["", "NEB", "Thermo Fisher"].map((v) => `<option value="${v}" ${state.enzymeVendor === v ? "selected" : ""}>${v || "All vendors"}</option>`).join("")}</select></label><label>Enzyme group<select id="enzyme-class" aria-label="Enzyme group">${[
      ["", "All enzymes"],
      ["common", "Common enzymes"],
      ["iis", "Type IIS"],
      ["golden", "Golden Gate design"],
      ["special", "Recognition only"],
    ]
      .map(
        ([v, label]) =>
          `<option value="${v}" ${state.enzymeClass === v ? "selected" : ""}>${label}</option>`,
      )
      .join(
        "",
      )}</select></label><label class="pill-toggle"><input type="checkbox" id="unique-only" ${state.uniqueOnly ? "checked" : ""}>Single cutters only</label></div><div class="wf-actions"><button class="button" data-action="map-common-enzymes">Select common for map</button><button class="button" data-action="map-select-table" ${shown.some((row) => row.digestible) ? "" : "disabled"}>Select all in the table</button><button class="button" data-action="map-clear-enzymes">Clear map selection</button><span class="analysis-note">${state.mapEnzymes.size} enzymes selected for map display</span></div>${state.enzymeClass === "common" ? `<p class="analysis-note" id="common-enzyme-note">${COMMON_ENZYME_NAMES.length} common cloning enzymes, in the same priority order used by the default map. Vendor, search and single-cutter filters also apply.</p>` : ""}<div class="data-card"><table class="data-table"><thead><tr><th>Map</th><th>Digest</th><th>Enzyme</th><th>Recognition site</th><th>Sites</th><th>Cut positions</th></tr></thead><tbody>${shown.map((r) => `<tr><td><input type="checkbox" data-map-enzyme="${r.name}" aria-label="Show ${r.name} on map" ${state.mapEnzymes.has(r.name) ? "checked" : ""} ${r.digestible ? "" : "disabled"}></td><td><input type="checkbox" data-digest="${r.name}" aria-label="Include ${r.name} in digest" ${state.digest.has(r.name) ? "checked" : ""} ${r.digestible ? "" : "disabled"}></td><td>${e(r.name)}${r.goldenGate ? ' <span class="type-pill">Golden Gate</span>' : ""}<small class="muted" style="display:block">${e(r.vendors.join(" · "))}</small>${r.aliases.length ? `<small class="muted" style="display:block">${e(r.aliases.join(", "))}</small>` : ""}</td><td class="mono">${r.recognition}</td><td>${r.sites.length}</td><td>${r.digestible ? r.sites.map((s, i) => `<button class="text-button" data-cut-enzyme="${r.name}" data-cut-index="${i}" style="display:inline-flex">${number(s.cut)}${s.strand === -1 ? " ←" : ""}</button>`).join("") || '<span class="muted">—</span>' : `<span class="muted">${e(r.limitation)}</span>`}</td></tr>`).join("")}</tbody></table></div><p class="analysis-note">Map checkboxes choose a custom set; none are selected initially. The default map shows up to 10 single cutters automatically. Digest checkboxes choose a separate combined-digest prediction. Group, vendor, search and single-cutter filters do not change either selection.</p><div class="digest-card"><h3>${chosen.length ? `Predicted digest · ${chosen.map((r) => r.name).join(" + ")}` : "Select enzymes to predict fragment sizes"}</h3><div class="fragment-chips">${fragments.map((f) => `<span class="fragment-chip">${number(f.length)} bp${f.uncut ? " · uncut" : ""}</span>`).join("")}</div></div><p class="analysis-note">Golden Gate identifies supported 3/4-base 5′ Type IIS end designs, not a universal reaction protocol; AarI/PaqCI require activator. Special enzymes show potential recognition matches only. Catalog: vendor tables checked 17 October 2026. Ideal complete digest; methylation, enzyme efficiency, and star activity are not modeled. Coordinates identify the bond after the numbered base (0 is before base 1). Sites that depend on resolving an ambiguous base are excluded. Fragment sizes use reference-strand cut positions.</p>`
  );
}
function renderTranslation(doc) {
  const modes = `<nav class="analysis-tabs" aria-label="Protein analysis"><button data-protein-mode="frames" aria-pressed="${state.translationMode === "frames"}">Six frames</button><button data-protein-mode="features" aria-pressed="${state.translationMode === "features"}">Coding features</button><button data-protein-mode="orfs" aria-pressed="${state.translationMode === "orfs"}">Find ORFs</button></nav>`;
  if (state.translationMode === "orfs") return modes + renderOrfs(doc);
  if (state.translationMode === "features")
    return modes + renderCodingProteins(doc);
  const sequence = selectionSequence() || doc.sequence,
    frames = sixFrames(sequence),
    limit = 1800;
  return (
    modes +
    mainTitle(
      "Translate DNA",
      `${state.selection ? "Selected region" : "Whole sequence"} · ${number(sequence.length)} nt · standard genetic code`,
      '<span class="type-pill">NEW TOOL</span>',
    ) +
    `<p class="analysis-note">Frames are relative to the input: selected features use their biological strand, and ordinary ranges use the reference strand. Negative frames use the reverse complement of that input. * marks a stop; X marks an ambiguous codon. This view translates linearly using NCBI code 1.</p>${frames.map(({ frame, protein }) => `<div class="translation-block"><div class="translation-heading"><span>Frame ${frame > 0 ? "+" : ""}${frame}</span><span class="muted">${number(protein.length)} aa <button class="icon-button" data-copy-frame="${frame}" aria-label="Copy frame ${frame}">${icon("copy")}</button></span></div><div class="protein-sequence">${e(protein.slice(0, limit)).replace(/\*/g, '<span class="stop-codon">*</span>')}${protein.length > limit ? '<span class="muted">…</span>' : ""}</div></div>`).join("")}<p class="analysis-note">${frames.some((f) => f.protein.length > limit) ? `Display limited to ${number(limit)} aa per frame; Copy includes the entire translation.` : ""}</p>`
  );
}
function renderCodingProteins(doc) {
  const features = doc.features.filter((feature) => feature.type === "CDS");
  const cards = features
    .map((feature) => {
      let result;
      try {
        result = translateCds(doc, feature);
      } catch (error) {
        return `<article class="coding-protein-card"><h3>${e(feature.name)}</h3><p class="notice">${e(error.message)}</p></article>`;
      }
      return `<article class="coding-protein-card" data-cds-card="${e(feature.id)}"><div class="protein-card-heading"><div><h3>${e(feature.name)}</h3><p>${e(displayLocation(feature))} · ${number(result.protein.length)} aa · NCBI ${result.code} (${e(result.codeName)}) · codon_start ${result.phase}</p></div><div class="protein-card-actions"><button class="button" data-feature="${e(feature.id)}">Select CDS</button><button class="button" data-protein-copy="${e(feature.id)}">Copy protein</button><button class="button" data-protein-export="${e(feature.id)}">Export .faa</button></div></div><div class="protein-sequence">${e(result.protein.slice(0, 1800))}${result.protein.length > 1800 ? "…" : ""}</div>${result.warnings.map((warning) => `<p class="operation-warning">${e(warning)}</p>`).join("")}</article>`;
    })
    .join("");
  return (
    mainTitle(
      "Coding feature proteins",
      `${features.length} CDS annotation(s) · recomputed from DNA`,
    ) +
    `<p class="analysis-note">Uses each CDS strand, joined segments, codon_start and transl_table (supported codes: 1, 2, 11). Recognized initiation codons become M only for codon_start=1. A terminal stop is omitted from the protein; internal stops remain *. Sequence exceptions and uncertain locations require manual review. Full proteins are copied/exported; display is limited to 1,800 residues per CDS.</p>${cards || '<div class="empty-message">No CDS annotations yet. Find ORFs to review and annotate a candidate, or add a CDS manually.</div>'}`
  );
}
function currentOrfAnalysis() {
  const doc = active(),
    analysis = state.orfAnalysis;
  return analysis &&
    doc &&
    analysis.id === doc.id &&
    analysis.sequence === doc.sequence &&
    analysis.topology === doc.topology
    ? analysis
    : null;
}
function matchingCds(doc, orf) {
  return matchingOrfCds(doc, orf);
}
function renderOrfs(doc) {
  const options = state.orfOptions,
    analysis = currentOrfAnalysis();
  const selectOptions = (items, value) =>
    items
      .map(
        ([id, label]) =>
          `<option value="${id}" ${String(value) === String(id) ? "selected" : ""}>${e(label)}</option>`,
      )
      .join("");
  const controls = `<form id="orf-form" class="orf-controls"><label>Minimum length (aa)<input id="orf-min-aa" type="number" min="1" max="1000000" value="${options.minAa}" required></label><label>Genetic code<select id="orf-code">${selectOptions(
    GENETIC_CODES.map((code) => [code.id, `${code.id} · ${code.name}`]),
    options.code,
  )}</select></label><label>Start codons<select id="orf-starts">${selectOptions(
    [
      ["atg", "ATG only"],
      ["code", "All initiators in selected code"],
    ],
    options.startMode,
  )}</select></label><label>Strands<select id="orf-strands">${selectOptions(
    [
      ["both", "Both strands"],
      ["forward", "Forward"],
      ["reverse", "Reverse"],
    ],
    options.strands,
  )}</select></label><label class="orf-check"><input id="orf-nested" type="checkbox" ${options.nested ? "checked" : ""}>Include nested starts</label><button class="button primary" type="submit">Find ORFs</button></form>`;
  let results =
    '<div class="empty-message">Choose settings and click Find ORFs to scan the whole document.</div>';
  if (analysis) {
    const { orfs, truncated, maxResults } = analysis.result;
    results = `<div class="wf-actions"><button class="button primary" data-orf-action="review">Review / add unannotated ORFs…</button></div><p id="orf-result-summary">${number(orfs.length)} complete ORF candidate(s)${truncated ? ` · Result limit ${maxResults} reached; increase the minimum length or restrict strands to narrow the search. The retained subset is not guaranteed to contain the globally longest ORFs.` : ""}</p><div class="data-card orf-table-scroll"><table class="data-table" id="orf-results"><thead><tr><th>Candidate</th><th>Location</th><th>Frame</th><th>Length</th><th>Codons</th><th>Actions</th></tr></thead><tbody>${orfs.map((orf, index) => `<tr><td>ORF ${index + 1}${orf.wraps ? '<small class="orf-origin">Crosses origin</small>' : ""}</td><td class="mono">${e(displayLocation(orf))}</td><td>${orf.frame > 0 ? "+" : ""}${orf.frame}</td><td>${number(orf.aaLength)} aa</td><td class="mono">${orf.startCodon}–${orf.stopCodon}</td><td><div class="orf-row-actions"><button class="button" data-orf-action="show" data-orf-index="${index}">Show DNA</button><button class="button" data-orf-action="annotate" data-orf-index="${index}" ${matchingCds(doc, orf) ? "disabled" : ""}>${matchingCds(doc, orf) ? "CDS exists" : "Add CDS"}</button><button class="button" data-orf-action="copy" data-orf-index="${index}">Copy protein</button><button class="button" data-orf-action="export" data-orf-index="${index}">Export .faa</button></div></td></tr>`).join("")}</tbody></table></div>`;
  }
  return (
    mainTitle(
      "Find open reading frames",
      `${doc.topology === "circular" ? "Circular" : "Linear"} DNA · whole document · ${number(doc.sequence.length)} bp`,
    ) +
    controls +
    `<p class="analysis-note">Complete start-to-first-stop candidates only, not gene predictions. Minimum length excludes the stop codon. Ambiguous codons break a candidate. Circular candidates may cross the origin but span at most one molecule; frame labels refer to the oriented start position. Without nested starts, the longest eligible start per stop/strand is retained. Use Review / add unannotated ORFs to select a batch in a movable window while inspecting Map or Sequence. No DNA or annotation changes occur until you confirm Add CDS.</p><div id="orf-output">${state.orfError ? `<p class="notice" role="alert">${e(state.orfError)}</p>` : ""}${results}</div>`
  );
}
function invalidateOrfAnalysis() {
  readOrfOptions();
  state.orfAnalysis = null;
  state.orfError = "";
  $("#orf-output").innerHTML =
    '<div class="empty-message">Settings changed. Click Find ORFs to update the results.</div>';
}
function readOrfOptions() {
  state.orfOptions = {
    minAa: Number($("#orf-min-aa").value),
    code: Number($("#orf-code").value),
    startMode: $("#orf-starts").value,
    strands: $("#orf-strands").value,
    nested: $("#orf-nested").checked,
  };
}
function runOrfAnalysis() {
  const doc = active();
  if (!doc) return;
  try {
    readOrfOptions();
    const result = findOrfs(doc, state.orfOptions);
    state.orfAnalysis = {
      id: doc.id,
      sequence: doc.sequence,
      topology: doc.topology,
      result,
    };
    state.orfError = "";
  } catch (error) {
    state.orfAnalysis = null;
    state.orfError = error.message;
  }
  renderMain();
}
async function exportProtein(name, protein, description) {
  try {
    if (
      (
        await platform.saveFile(
          `${name.replace(/[^\w.-]/g, "_")}.faa`,
          proteinFasta(name, protein, description),
          { type: "text/plain", extensions: ["faa", "fasta"] },
        )
      ).saved
    )
      toast(
        "Exported protein FASTA. Save the .pcraft document to preserve annotations.",
      );
  } catch (error) {
    toast(error.message, true);
  }
}
function orfAction(action, index) {
  const doc = active(),
    analysis = currentOrfAnalysis(),
    orf = analysis?.result.orfs[index];
  if (action === "review") {
    orfReview.open(analysis);
    return;
  }
  if (!orf) {
    toast("The DNA changed. Run Find ORFs again.", true);
    return;
  }
  const feature = orfFeature(orf, {
    id: `predicted-cds-${Date.now()}-${doc.revisionCounter}`,
    name: `ORF ${index + 1}`,
  });
  if (action === "show")
    selectRange(orf.segments[0].start, orf.segments.at(-1).end, { view: true });
  else if (action === "annotate") {
    if (matchingCds(doc, orf)) return;
    snapshot(doc);
    doc.features.push(feature);
    render();
    toast("Added a predicted CDS annotation. Undo removes it; Save keeps it.");
  } else {
    const protein = translateCds(doc, feature).protein;
    if (action === "copy") copy(protein);
    else
      exportProtein(
        `${doc.name}_ORF_${index + 1}`,
        protein,
        `NCBI transl_table=${orf.code}; predicted ORF`,
      );
  }
}
function renderTrace(doc) {
  if (!doc.trace)
    return '<div class="empty-message">Open an AB1 file to view a Sanger chromatogram.</div>';
  const { peaks, channels, qualities } = doc.trace,
    start = Math.min(state.traceStart, Math.max(0, doc.sequence.length - 1)),
    end = Math.min(start + 65, doc.sequence.length);
  let svg = "";
  if (peaks.length && Object.keys(channels).length === 4) {
    const left = Math.max(0, (peaks[start] || 0) - 8),
      right = (peaks[end - 1] || left + 100) + 10,
      x = (v) => 25 + ((v - left) / (right - left)) * 850,
      max = Math.max(
        1,
        ...Object.values(channels).flatMap((c) => c.slice(left, right)),
      ),
      height = 230;
    svg = `<svg viewBox="0 0 900 340" role="img" aria-label="Sanger chromatogram for bases ${start + 1} through ${end}"><path d="M25 282H875" stroke="#e4ebe6"/>`;
    const colors = { A: "#539466", C: "#4b83b2", G: "#424b50", T: "#ba6974" };
    for (const [base, values] of Object.entries(channels)) {
      let path = "";
      for (let i = left; i < Math.min(right, values.length); i++)
        path += `${i === left ? "M" : "L"}${x(i).toFixed(1)} ${(280 - (values[i] / max) * height).toFixed(1)} `;
      svg += `<path d="${path}" fill="none" stroke="${colors[base] || "#999"}" stroke-width="1.1"/>`;
    }
    for (let i = start; i < end; i++)
      svg += `<g class="trace-base" data-trace-base="${i}"><rect x="${x(peaks[i]) - 5}" y="10" width="11" height="300" fill="${isSelected(i) ? "#e0eee6" : "transparent"}"/><text x="${x(peaks[i])}" y="20" text-anchor="middle" font-family="monospace" font-size="10" fill="${colors[doc.sequence[i]] || "#999"}">${doc.sequence[i]}</text><text x="${x(peaks[i])}" y="301" text-anchor="middle" font-family="Arial,sans-serif" font-size="6.5" fill="#9ea9a2">${i + 1}</text>${qualities[i] !== undefined ? `<text x="${x(peaks[i])}" y="320" text-anchor="middle" font-family="Arial,sans-serif" font-size="6" fill="#a9b8ad">${qualities[i]}</text>` : ""}</g>`;
    svg += "</svg>";
  } else
    svg =
      '<div class="empty-message">This file contains base calls but no complete analyzed traces. View its Sequence tab to inspect the calls.</div>';
  return (
    mainTitle(
      "Sanger trace",
      `Bases ${number(start + 1)}–${number(end)} · ${number(doc.sequence.length)} base calls`,
    ) +
    `<div class="trace-card">${svg}<div class="trace-legend"><span style="color:#539466">A</span><span style="color:#4b83b2">C</span><span style="color:#424b50">G</span><span style="color:#ba6974">T</span></div></div><div class="pagination"><span>Base positions above Phred quality values</span><div><button class="button" data-action="trace-prev" ${start === 0 ? "disabled" : ""}>Previous</button><button class="button" data-action="trace-next" ${end === doc.sequence.length ? "disabled" : ""}>Next</button></div></div><p class="analysis-note">Select a reference DNA document and use Tools → Align Sanger / DNA Reads to compare this read with it. Alignment differences retain links to these original trace calls.</p>`
  );
}

function renderInspector() {
  aiUI.refreshContext();
  const panel = $("#inspector"),
    doc = active();
  if (!doc) {
    panel.innerHTML =
      '<div class="panel-heading">INSPECTOR</div><p class="inspector-note">Select a file to see its sequence details.</p>';
    return;
  }
  const feature = selectedFeature(),
    primer = selectedPrimer(),
    sequence = selectionSequence(),
    summary = documentStats(doc);
  let html =
    '<div class="panel-heading">INSPECTOR<span class="muted">' +
    icon("info") +
    "</span></div>";
  if (feature) {
    html += `<h3 class="inspector-name"><i class="color-dot" style="background:${displayedColor(feature)}"></i>${e(feature.name)}</h3><span class="type-pill">${e(feature.type)}</span><div class="info-row"><span>Location</span><span>${e(displayLocation(feature))}</span></div><div class="info-row"><span>Length</span><span>${number(featureLength(feature))} bp</span></div><div class="info-row"><span>Direction</span><span>${feature.strand === -1 ? "← Reverse" : feature.strand === 0 ? "Unstranded" : "→ Forward"}</span></div><div class="eyebrow">${feature.strand === -1 ? "REVERSE-COMPLEMENT" : "FEATURE"} SEQUENCE</div><div class="sequence-snippet">${e(sequence)}</div><button class="button full-width" data-action="copy-selection">${icon("copy")}Copy feature sequence</button><button class="button full-width" data-action="show-sequence">${icon("sequence")}Show in sequence</button><div style="display:flex;gap:6px"><button class="button full-width" data-action="edit-annotation">${icon("edit")}Edit</button><button class="button full-width" data-action="delete-annotation">${icon("trash")}Remove</button></div>${Object.entries(
      feature.qualifiers || {},
    )
      .filter(
        ([key]) => !["label", "ApEinfo_fwdcolor", "translation"].includes(key),
      )
      .map(
        ([key, values]) =>
          `<div class="annotation-qualifier"><strong>${e(key)}</strong><br>${values.map((value) => e(readableNote(value))).join("<br>")}</div>`,
      )
      .join("")}`;
  } else if (primer) {
    html += `<h3 class="inspector-name">${e(primer.name)}</h3><span class="type-pill">Primer</span><div class="eyebrow">SEQUENCE · 5′ → 3′</div><div class="sequence-snippet">${e(primer.sequence || "Not stored in file")}</div><div class="info-row"><span>Length</span><span>${number(primer.sequence.length)} nt</span></div><div class="info-row"><span>Binding sites</span><span>${primer.sites.length}</span></div>${primer.sites.map((site) => `<div class="info-row"><span>${site.strand === -1 ? "← Reverse" : "→ Forward"}</span><span>${e(displayLocation(site))}</span></div>`).join("")}<button class="button full-width" data-action="copy-selection">${icon("copy")}Copy primer sequence</button><button class="button full-width" data-command="edit-selected-primer">Edit primer…</button><p class="inspector-note">${e(readableNote(primer.description))}</p>`;
  } else if (state.selection) {
    const pending = displayRecord(doc).features.find(
      (f) => f.id === state.selection.pendingFeatureId,
    );
    html += `${pending ? `<p class="annotation-preview-notice">Temporary annotation: ${e(pending.name)}. Confirm in the review panel to keep it.</p>` : ""}<h3 class="inspector-name">Selected bases</h3><div class="info-row"><span>Range</span><span>${number(state.selection.start + 1)}–${number(state.selection.end)}</span></div><div class="info-row"><span>Length</span><span>${number(sequence.length)} bp</span></div><div class="sequence-snippet">${e(sequence)}</div><button class="button full-width" data-action="copy-selection">${icon("copy")}Copy sequence</button><button class="button full-width" data-action="copy-reverse">${icon("primer")}Copy reverse complement</button><button class="button full-width" data-action="annotate">${icon("plus")}Annotate selection</button><button class="button full-width" data-command="create-selection-primer">Create primer from selection…</button><button class="text-button" data-action="clear-selection">Clear selection</button>`;
  } else {
    html += `<h3 class="inspector-name">${e(doc.name)}</h3><span class="type-pill">${doc.topology === "circular" ? "Circular" : "Linear"} DNA</span><div class="info-row"><span>Length</span><span>${number(summary.length)} bp</span></div><div class="info-row"><span>GC content</span><span>${summary.gc.toFixed(1)}%</span></div><div class="info-row"><span>Features</span><span>${doc.features.filter((f) => f.type !== "source").length}</span></div><div class="info-row"><span>Primers</span><span>${doc.primers.length}</span></div>${summary.ambiguous ? `<div class="info-row"><span>Ambiguous bases</span><span>${number(summary.ambiguous)} · preserved</span></div>` : ""}${doc.dnaEnds ? `<div class="eyebrow">DNA ENDS</div><div class="info-row"><span>Left</span><span>${e(workbench.endLabel(doc.dnaEnds.left))}</span></div><div class="info-row"><span>Right</span><span>${e(workbench.endLabel(doc.dnaEnds.right))}</span></div>` : ""}${doc.alignments?.length ? `<button class="button full-width" data-command="align-reads">View ${doc.alignments.length} saved alignment report(s)</button>` : ""}<p class="inspector-note">${e(documentNotes(doc).description)}</p>${
      documentNotes(doc).provenance.length
        ? `<details class="inspector-provenance"><summary>Provenance and edit notes (${documentNotes(doc).provenance.length})</summary><ul>${documentNotes(
            doc,
          )
            .provenance.map((note) => `<li>${e(note)}</li>`)
            .join("")}</ul></details>`
        : ""
    }${summary.ambiguous ? '<p class="inspector-note">GC percentage uses A, C, G, and T only.</p>' : ""}`;
  }
  html += `<div class="inspector-section"><div class="panel-heading">ANNOTATIONS <small>${doc.features.filter((f) => f.type !== "source").length}</small></div><div class="annotation-list">${
    doc.features
      .filter((f) => f.type !== "source")
      .map(
        (f) =>
          `<button class="annotation-row ${state.selection?.featureId === f.id ? "active" : ""}" data-feature="${e(f.id)}"><i class="color-dot" style="background:${displayedColor(f)}"></i><span class="annotation-label">${e(f.name)}</span><span class="annotation-length">${number(featureLength(f))} bp</span></button>`,
      )
      .join("") || '<p class="inspector-note">No annotations yet.</p>'
  }</div><button class="button full-width" data-action="annotate">${icon("plus")}Add annotation</button></div>${doc.warnings.length ? `<div class="notice">${doc.warnings.map(e).join("<br>")}</div>` : ""}`;
  const prior = panel.querySelector(".annotation-list")?.scrollTop || 0;
  panel.innerHTML = html;
  inspectorSections(panel,workspaceFor(doc.id),state.selection);
  const list = panel.querySelector(".annotation-list");
  if (list) list.scrollTop = prior;
  hydrateIcons(panel);
}

function updateSearch(jump = true) {
  const doc = active();
  state.search = $("#sequence-search").value.trim();
  state.matchIndex = 0;
  state.matches = [];
  if (doc && state.search) {
    const query = state.search.toUpperCase().replace(/\s/g, "");
    if (/^[ACGTRYSWKMBDHVN]+$/.test(query)) {
      state.matches = findMatches(doc.sequence, query, {
        circular: doc.topology === "circular",
        limit: 1000,
      }).map((m) => ({ ...m, strand: 1 }));
      const reverse = reverseComplement(query);
      if (reverse !== query)
        state.matches.push(
          ...findMatches(doc.sequence, reverse, {
            circular: doc.topology === "circular",
            limit: 1000,
          }).map((m) => ({ ...m, strand: -1 })),
        );
      state.matches.sort((a, b) => a.start - b.start);
    } else {
      state.matches = doc.features
        .filter(
          (f) =>
            f.name.toLowerCase().includes(state.search.toLowerCase()) &&
            f.segments.length,
        )
        .map((f) => ({
          start: f.segments[0].start,
          end: f.segments.at(-1).end,
          featureId: f.id,
          strand: f.strand,
        }));
    }
    if (!jump) return;
    if (state.matches.length) jumpMatch(0);
    else {
      updateSearchStatus();
      renderMain();
    }
  } else {
    updateSearchStatus();
    renderMain();
  }
}
function updateSearchStatus() {
  const count = state.matches.length;
  $("#search-status").textContent = !state.search
    ? ""
    : count
      ? `${state.matchIndex + 1} of ${count}${count >= 1000 ? "+" : ""} matches`
      : "No matches";
  $("#next-match").disabled = !count;
  $("#previous-match").disabled = !count;
}
function jumpMatch(delta) {
  if (!state.matches.length) return;
  rememberLocation();
  state.matchIndex =
    (state.matchIndex + delta + state.matches.length) % state.matches.length;
  const match = state.matches[state.matchIndex];
  state.selection = { ...match };
  state.sequenceTarget = match.start;
  state.traceStart = Math.max(0, match.start - 10);
  renderHeader();
  renderMain();
  renderInspector();
  updateSearchStatus();
  hydrateIcons();
}
let openQueue = Promise.resolve();
function openFiles(files, asCopy = false) {
  const batch = Array.from(files);
  const run = openQueue.then(() => importFiles(batch, asCopy));
  openQueue = run.catch((error) => toast(error.message || String(error), true));
  return openQueue;
}
async function importFiles(files, asCopy) {
  const records = [], failed = [], duplicates = [];
  let proteins = 0;
  for (const file of files) {
    try {
      const project = /\.pcraft$/i.test(file.name);
      const path = project && !asCopy ? file.sourcePath : "";
      // An open tab remains authoritative even if the disk copy has changed
      // or is temporarily unreadable. Saving still checks its original hash.
      let key;
      if (path) {
        const samePath = state.documents.find(d => d.projectPath === path);
        if (samePath) { duplicates.push(samePath); continue; }
        if (!file.error) {
          key = await platform.projectKey(path);
          const owner = state.documents.find(d => d.projectKey === key)
            || records.find(d => openingFiles.get(d)?.projectKey === key);
          if (owner) { duplicates.push(owner); continue; }
        }
      }
      if (file.error) throw new Error(file.error);
      if (file.size > MAX_FILE_BYTES)
        throw new Error("The maximum file size is 50 MB.");
      const data = await file.arrayBuffer();
      const proteinCandidate = /\.(faa|pep|pcprotein|fa|fasta)$/i.test(
        file.name,
      );
      if (proteinCandidate) {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
        if (isProteinInput(text, file.name)) {
          codonUI.importText(text, file.name);
          proteins++;
          continue;
        }
      }

      const entries = project
        ? [
            parseProject(
              new TextDecoder("utf-8", { fatal: true }).decode(data),
              file.name,
            ),
          ]
        : parseFile(data, file.name);
      if (asCopy) {
        for (const entry of entries) {
          delete entry.documentUid;
          entry.sourceFile = entry.name + " (copy)";
          entry.sourceFormat = "Derived DNA";
        }
      } else if (path) {
        const hash = await fingerprint(data);
        if (platform.isWriting(key)) throw new Error("Save in progress. Try again in a moment.");
        const existing = state.documents.find(d => d.projectKey === key || d.projectPath === file.sourcePath)
          || records.find(d => openingFiles.get(d)?.projectKey === key);
        if (existing) {
          duplicates.push(existing);
          continue;
        }
        openingFiles.set(entries[0], { projectPath: file.sourcePath, projectKey: key, baseline: hash });
      }
      records.push(...entries);
    } catch (error) {
      failed.push(file.name + " — " + (error.message || String(error)));
    }
  }
  if (records.length) addRecords(records);
  else if (duplicates.length) activate(duplicates[0].id);
  const opened = records.length + proteins;
  if (failed.length) {
    const summary = opened ? "Opened " + opened + " · " : "";
    toast(summary + failed.length + " failed to open\n" + failed[0], true, failed.length > 1 ? failed : []);
  } else if (duplicates.length) {
    toast((opened ? "Opened " + opened + " · " : "") + duplicates.length +
      " already open. Use File → Open as Copy for a separate document.");
  } else if (records.length) {
    toast("Opened " + opened + (opened === 1 ? " sequence." : " sequences."));
  }
}
async function requestOpenFiles(asCopy = false) {
  if (!platform.desktop) {
    const input = $("#file-input");
    input.dataset.copy = String(asCopy === true);
    input.click();
    return;
  }
  try {
    const files = await platform.pickFiles();
    if (files?.length) await openFiles(files, asCopy === true);
  } catch (error) {
    toast(error.message || String(error), true);
  }
}
const savingProjects = new Set();
async function saveProject(saveAs = false, doc = active()) {
  if (!doc) return;
  if (savingProjects.has(doc)) {
    toast("A save for this document is already in progress.");
    return;
  }
  savingProjects.add(doc);
  try {
    commitHistory(doc);
    const revision = doc.annotationChanges, savedRecord = historyRecord(doc);
    const viewSettings = projectMap(doc);
    const snapshot = projectSnapshot({...doc, viewSettings});
    let newUid;
    const result = await platform.saveFile(
      `${doc.name.replace(/[^\w.-]/g, "_")}.pcraft`,
      snapshot(),
      {
        type: "application/json",
        extensions: ["pcraft"],
        currentPath: saveAs ? null : doc.projectPath,
        project: doc,
        forkContents: () => {
          newUid = makeUuid();
          return snapshot(newUid);
        },
      },
    );
    if (!result.saved) return;
    if (result.path) {
      if (newUid) doc.documentUid = newUid;
      doc.projectPath = result.path;
      doc.projectKey = result.key;
      doc.baseline = result.baseline;
      doc.sourceFile = result.path.split(/[\\/]/).at(-1);
      doc.originFormat ||= doc.sourceFormat;
      doc.sourceFormat = "PlasmidCraft";
      doc.isDefaultExample = false;
    }
    doc.savedRevision = revision;
    savedMaps.set(doc, JSON.stringify(viewSettings));
    lastSaved.set(doc, savedRecord);
    if (state.view === "changes" && active() === doc) renderMain();
    recovery?.schedule();
    renderHeader();
    renderDocuments();
    toast("Saved " + (doc.sourceFile || doc.name));
    return true;
  } catch (error) {
    const message = error.message || String(error);
    if (message.includes("PROJECT_CONFLICT")) {
      savingProjects.delete(doc);
      const answer = await choose({
        title: "The file changed on disk",
        message: "Your edits are still open. Save them under a new filename to keep both versions.",
        items: [doc.projectPath || doc.name],
        actions: [["cancel", "Keep editing"], ["copy", "Save a Copy…", "primary"]]
      });
      if (answer === "copy") return await saveProject(true, doc);
    } else toast(message, true);
    return false;
  } finally {
    savingProjects.delete(doc);
  }
}
async function copy(text) {
  if (!text) {
    toast("Select bases, a feature, or a primer first.");
    return;
  }
  try {
    await platform.copyText(text);
    toast(`Copied ${number(text.length)} characters.`);
  } catch {
    modal(
      "Copy sequence",
      `<p>The clipboard is unavailable. Select and copy the text below.</p><textarea readonly>${e(text)}</textarea>`,
    );
  }
}
async function showExport(type) {
  const doc = active();
  if (!doc) return;
  const name = doc.name.replace(/[^\w.-]/g, "_");
  try {
    if (type === "dna") {
      const result = snapgeneExport(doc);
      const saved = await platform.saveFile(`${name}.dna`, result.bytes, {
        type: "application/octet-stream",
        extensions: ["dna"],
      });
      if (saved.saved) {
        const warnings = result.report.warnings.filter(note =>
          !note.includes("edit history") || doc.editHistory?.nodes?.length > 1 || doc.undo?.length);
        toast("Exported SnapGene format (.dna)." + (warnings.length ? " Some information stays in .pcraft." : ""), false, warnings);
      }
      return;
    }
    if (type === "gb") {
      const result = await platform.saveFile(`${name}.gb`, exportGenbank(doc));
      if (!result.saved) return;
      // Exports are copies; .pcraft saves track the complete document state.
      renderHeader();
      renderDocuments();
      toast(
        doc.dnaEnds || doc.alignments?.length
          ? "Exported GenBank. Use .pcraft to retain DNA ends and saved alignment reports."
          : "Exported GenBank with sequence and annotations.",
      );
    } else if (type === "fasta") {
      if (!(await platform.saveFile(`${name}.fasta`, exportFasta(doc))).saved)
        return;
      toast("Exported FASTA. Annotations are not included in FASTA.");
    } else {
      const svg =
        doc.topology === "circular"
          ? circularSvg(doc, { exporting: true })
          : linearSvg(doc, { exporting: true });
      if (
        !(
          await platform.saveFile(`${name}-map.svg`, cleanFigure(svg).body, {
            type: "image/svg+xml",
          })
        ).saved
      )
        return;
      toast("Exported map as SVG.");
    }
  } catch (error) {
    toast(error.message, true);
  }
}
function modal(
  title,
  body,
  footer = '<button class="button" data-action="close-modal">Done</button>',
) {
  sequenceToolContext = null;
  annotationContext = null;
  const dialog = $("#modal");
  dialog.classList.remove(
    "sequence-tool-dialog",
    "codon-dialog",
    "ai-dialog",
    "mutagenesis-dialog",
    "selected-primer-dialog",
  );
  $("#modal-content").innerHTML =
    `<div class="modal-header"><h2>${e(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close dialog">${icon("close")}</button></div><div class="modal-body">${body}</div><div class="modal-footer">${footer}</div>`;
  hydrateIcons(dialog);
  dialog.dataset.documentId = active()?.id || "";
  showFloatingDialog(dialog);
}
async function checkForUpdates() {
  if (!platform.desktop) {
    toast("Update checks are available in the desktop app.");
    return;
  }
  modal("Check for Updates", '<p id="update-status" role="status">Checking GitHub…</p>');
  const status = $("#update-status");
  const channel = document.createElement("label");
  channel.className = "check-label";
  channel.innerHTML = '<input id="check-previews" type="checkbox"> Include preview releases';
  channel.firstChild.checked = previewUpdates();
  channel.firstChild.onchange = () => {
    try {
      localStorage.setItem("pcraft.updateChannel",channel.firstChild.checked ? "preview":"stable");
      checkForUpdates();
    } catch { toast("Could not save the update channel.",true); }
  };
  status.before(channel);
  const dialog = $("#modal");
  dialog.dataset.documentId = "";
  try {
    const update = await platform.checkForUpdate(previewUpdates());
    if (!status.isConnected || !dialog.open) return;
    status.textContent = update
      ? `PlasmidCraft ${update.version}${update.prerelease ? " (pre-release)" : ""} is available. Download the installer from GitHub and run it to update.`
      : "GitHub has no newer published installer for this platform.";
    if (update) {
      const button = document.createElement("button");
      button.className = "button primary";
      button.textContent = "Download installer";
      button.addEventListener("click", () =>
        platform.openUpdateDownload(update.version).catch((error) => toast(String(error), true)));
      status.after(button);
    }
  } catch (error) {
    if (status.isConnected) status.textContent = error.message || String(error);
  }
}
function goToModal() {
  const doc = active();
  if (!doc) return;
  modal(
    "Go to bases",
    `<p>Enter 1-based, inclusive coordinates. A circular sequence can span its origin.</p><div class="row"><div><label for="range-start">Start</label><input id="range-start" type="number" min="1" max="${doc.sequence.length}" value="${(state.selection?.start ?? 0) + 1}"></div><div><label for="range-end">End</label><input id="range-end" type="number" min="1" max="${doc.sequence.length}" value="${state.selection?.end ?? Math.min(60, doc.sequence.length)}"></div></div><div class="modal-error" id="modal-error"></div>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button primary" data-action="go-range">Show sequence</button>`,
  );
}
function annotationModal(edit = false) {
  const doc = active();
  if (!doc) return;
  const feature = edit ? selectedFeature() : null;
  if (feature && feature.segments.length > 1) {
    toast(
      "Editing compound feature locations is planned. Its existing segments are preserved on export.",
    );
    return;
  }
  const start = feature?.segments[0]?.start ?? state.selection?.start ?? 0,
    end =
      feature?.segments[0]?.end ??
      state.selection?.end ??
      Math.min(100, doc.sequence.length);
  modal(
    edit ? "Edit annotation" : "Add annotation",
    `<p>Annotate this sequence without changing its bases. Save a PlasmidCraft document to keep your work.</p><label for="annotation-name">Name</label><input id="annotation-name" value="${e(feature?.name || "")}" placeholder="e.g. Promoter"><div class="row"><div><label for="annotation-type">Type</label><select id="annotation-type">${["misc_feature", "CDS", "gene", "promoter", "rep_origin", "terminator", "regulatory", "primer_bind"].map((type) => `<option ${type === (feature?.type || "misc_feature") ? "selected" : ""}>${type}</option>`).join("")}</select></div><div><label for="annotation-strand">Direction</label><select id="annotation-strand"><option value="1" ${feature?.strand !== -1 ? "selected" : ""}>Forward →</option><option value="-1" ${feature?.strand === -1 ? "selected" : ""}>Reverse ←</option></select></div></div><div class="row"><div><label for="annotation-start">Start (inclusive)</label><input id="annotation-start" type="number" min="1" max="${doc.sequence.length}" value="${start + 1}"></div><div><label for="annotation-end">End (inclusive)</label><input id="annotation-end" type="number" min="1" max="${doc.sequence.length}" value="${end}"></div><div style="max-width:55px"><label for="annotation-color">Color</label><input id="annotation-color" type="color" value="${safeColor(feature?.color || "#79a995")}" style="width:100%;height:33px;border:1px solid #e2e9e4;border-radius:4px;background:white"></div></div><label for="annotation-note">Note</label><input id="annotation-note" value="${e(feature?.qualifiers?.note?.[0] || "")}"><div id="modal-error" class="modal-error"></div>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button primary" data-action="save-annotation" data-edit-feature="${e(feature?.id || "")}">${edit ? "Save annotation" : "Add annotation"}</button>`,
  );
  annotationContext = { id: doc.id, revision: doc.annotationChanges };
  if (!edit) {
    const option = document.createElement("button");
    option.className = "button";
    option.dataset.command = "auto-annotation";
    option.textContent = "Auto annotation…";
    $("#modal .modal-body").prepend(option);
  }
}
function autoAnnotationModal() {
  if (!active()) return;
  modal(
    "Auto annotation",
    `<p>Find sequence matches across the plasmid, on both strands and across a circular origin. Choose a library, preview the results, then apply the selected annotations with one-step Undo.</p><label for="auto-annotation-library">Feature libraries</label><select id="auto-annotation-library"><option value="all">All libraries</option>${[COMMON_FEATURE_LIBRARY, ...workbench.libraries].map((library) => `<option value="${e(library.id)}" ${!workbench.librarySearchAll && library.id === workbench.libraryId ? "selected" : ""}>${e(library.name)} (${library.features.length} entries)</option>`).join("")}</select><p>Names are compared without case. Overlapping boundary variants of the same identification are merged, keeping the longest span. Existing annotations and separate copies are preserved.</p><label class="check-label"><input type="checkbox" id="auto-annotation-close-matches" ${workbench.libraryAllowCloseMatches ? "checked" : ""}>Find close matches for long elements (≥95% DNA identity)</label><p>Close matches include coding sequences, origins and other long elements. They must span the full reference, be at least 90 bases and have no gaps or uncertain bases. Premature internal CDS stops are rejected. Short motifs and primers remain exact. A separate bottom section lists close matches for review.</p>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button primary" data-command="auto-annotation-preview">Preview annotations</button>`,
  );
}
function removeSelectedFeatures() {
  const doc = active();
  if (!doc) return;
  const ids = new Set(doc.features.filter((f) => state.bulkSelected.has(f.id) && f.type !== "source").map((f) => f.id));
  if (!ids.size) return;
  snapshot(doc, `Remove ${ids.size} selected features`);
  doc.features = doc.features.filter((f) => !ids.has(f.id));
  // A full primer remains available even when its annotation is removed.
  for (const primer of doc.primers)
    if (ids.has(primer.annotationId)) delete primer.annotationId;
  state.selection = null;
  state.bulkSelected.clear();
  state.bulkPreview = null;
  render();
  toast(`Removed ${ids.size} selected feature(s). Undo restores them.`);
}
function openBulkEditor() {
  const doc = active();
  if (!state.bulkSelected.size) return;
  state.bulkContext = {
    id: doc.id,
    revision: doc.annotationChanges,
    sequence: doc.sequence,
    ids: [...state.bulkSelected],
  };
  state.bulkPreview = null;
  modal(
    "Bulk edit annotations",
    `<p>${state.bulkSelected.size} selected annotations. Preview the changes, then apply them as one undo step.</p><div id="bulk-form"><label>New type (blank keeps existing)</label><input id="bulk-type" value=""><label class="check-label"><input type="checkbox" id="bulk-use-color">Change color</label><input id="bulk-color" type="color" value="#79a995"><label>Qualifier key (optional, e.g. note, gene, product)</label><input id="bulk-key" value=""><label>Qualifier action</label><select id="bulk-mode"><option value="append">Append value</option><option value="replace">Replace values</option><option value="remove">Remove qualifier</option></select><label>Qualifier value</label><input id="bulk-value" value=""></div><div id="bulk-preview"></div><div id="modal-error" class="modal-error"></div>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button" data-action="bulk-preview">Preview changes</button><button class="button primary" data-action="bulk-apply" id="bulk-apply" disabled>Apply changes</button>`,
  );
}
function checkedBulk() {
  const doc = active(),
    context = state.bulkContext;
  if (
    !context ||
    doc?.id !== context.id ||
    doc.annotationChanges !== context.revision ||
    doc.sequence !== context.sequence
  )
    throw new Error("The source changed. Reopen the bulk editor.");
  return doc;
}
function updateBulkSelection() {
  const count = $("#bulk-selected-count"),
    button = $("#bulk-open-button");
  if (count) count.textContent = `${state.bulkSelected.size} selected`;
  if (button) button.disabled = !state.bulkSelected.size;
  const remove = $("#bulk-remove-button");
  if (remove) remove.disabled = !state.bulkSelected.size;
}
function editAtCursor(insert = "", remove = null) {
  const doc = active();
  if (!doc || doc.trace || !state.editBases) return;
  let start = state.selection?.start ?? state.caret,
    end = state.selection?.end ?? state.caret;
  if (start === end && remove === "backspace") start = Math.max(0, start - 1);
  if (start === end && remove === "delete")
    end = Math.min(doc.sequence.length, end + 1);
  if (start === end && !insert) return;
  try {
    const result = editDna(doc, { start, end, insert });
    snapshot(doc, `Direct DNA edit at ${start + 1}`);
    Object.assign(doc, result.record);
    state.caret = Math.min(doc.sequence.length, start + insert.length);
    state.editAnchor = null;
    state.selection = null;
    state.sequenceTarget = state.caret;
    resetSequenceAnalysis(doc);
    refreshSitesAfterEdit(doc);
    render();
    $("#sequence-editor")?.focus({ preventScroll: true });
  } catch (error) {
    toast(error.message, true);
  }
}
function historyState(doc) {
  return {
    name: doc.name,
    sequence: doc.sequence,
    topology: doc.topology,
    description: doc.description,
    features: structuredClone(doc.features),
    primers: structuredClone(doc.primers),
    warnings: [...(doc.warnings || [])],
    comments: [...(doc.comments || [])],
    originFormat: doc.originFormat,
    annotationChanges: doc.annotationChanges,
    alignments: doc.alignments || [],
    comparisons: doc.comparisons || [],
    historyNodeId: doc.historyNodeId,
    dnaEnds: doc.dnaEnds ? structuredClone(doc.dnaEnds) : undefined,
    assemblySource: doc.assemblySource ? structuredClone(doc.assemblySource) : undefined,
  };
}
function snapshot(doc, label = "") {
  commitHistory(doc);
  doc.undo.push(historyState(doc));
  if (doc.undo.length > 100) doc.undo.shift();
  doc.redo = [];
  doc.annotationChanges = ++doc.revisionCounter;
  doc._historyPending = { label };
}
function undo(redo = false) {
  const doc = active();
  if (!doc) return;
  const source = redo ? doc.redo : doc.undo,
    target = redo ? doc.undo : doc.redo;
  if (!source.length) return;
  commitHistory(doc);
  target.push(historyState(doc));
  Object.assign(doc, source.pop());
  doc._historyPending = null;
  state.selection = null;
  resetSequenceAnalysis(doc);
  render();
  if (state.editBases && state.view === "sequence")
    $("#sequence-editor")?.focus({ preventScroll: true });
}
function resetSequenceAnalysis(doc) {
  state.caret = Math.min(state.caret, doc.sequence.length);
  state.editAnchor = null;
  if (state.editBases) state.sequenceTarget = state.caret;
  state.matches = [];
  state.search = "";
  state.matchIndex = 0;
  state.digest.clear();
  $("#sequence-search").value = "";
}
function synchronizePrimerAnnotations(doc, changedId = null) {
  doc.primers = doc.primers.filter(
    (p) =>
      !p.annotationId ||
      doc.features.some(
        (f) =>
          f.id === p.annotationId &&
          f.type === "primer_bind" &&
          f.segments.length,
      ),
  );
  for (const feature of doc.features.filter(
    (f) => f.type === "primer_bind" && f.segments.length,
  )) {
    const existing = doc.primers.find((p) => p.annotationId === feature.id);
    if (existing && feature.id !== changedId) continue;
    const annealingSequence = featureSequence(doc, feature),
      oldLength =
        existing?.sites[0]?.segments.reduce((n, s) => n + s.end - s.start, 0) ||
        existing?.sequence.length ||
        0,
      tailSequence =
        existing?.tailSequence ??
        (existing && oldLength < existing.sequence.length
          ? existing.sequence.slice(0, -oldLength)
          : "");
    const updated = {
      ...(existing || {}),
      id: existing?.id || `primer-${feature.id}-${Date.now()}`,
      annotationId: feature.id,
      name: feature.name,
      sequence: tailSequence + annealingSequence,
      annealingSequence,
      tailSequence,
      sites: [{ segments: feature.segments, strand: feature.strand }],
      description: feature.qualifiers?.note?.[0] || "",
    };
    if (existing) doc.primers[doc.primers.indexOf(existing)] = updated;
    else doc.primers.push(updated);
  }
}
function saveAnnotation(editId) {
  const doc = active();
  try {
    if (
      !annotationContext ||
      doc?.id !== annotationContext.id ||
      doc.annotationChanges !== annotationContext.revision
    )
      throw new Error(
        "The source document changed. Reopen the annotation editor before applying changes.",
      );
    const start = Number($("#annotation-start").value) - 1,
      end = Number($("#annotation-end").value);
    rangeSequence(doc.sequence, start, end, doc.topology === "circular");
    const name = $("#annotation-name").value.trim();
    if (!name) throw new Error("Enter an annotation name.");
    const original = doc.features.find((f) => f.id === editId),
      type = $("#annotation-type").value;
    snapshot(doc);
    const feature = {
      id: editId || `annotation-${Date.now()}`,
      name,
      type,
      segments:
        start < end
          ? [{ start, end }]
          : [
              { start, end: doc.sequence.length },
              { start: 0, end },
            ],
      strand: Number($("#annotation-strand").value),
      color: $("#annotation-color").value,
      qualifiers: {
        ...original?.qualifiers,
        note: [$("#annotation-note").value],
      },
      userAnnotation: true,
    };
    if (
      original &&
      (JSON.stringify(original.segments) !== JSON.stringify(feature.segments) ||
        original.strand !== feature.strand ||
        original.type !== feature.type)
    ) {
      delete feature.qualifiers.translation;
      delete feature.qualifiers.protein_id;
      if (feature.type === "CDS")
        feature.qualifiers.note.push(
          "PlasmidCraft: annotation location/direction changed; review coding phase and function.",
        );
    }
    if (editId)
      doc.features[doc.features.findIndex((f) => f.id === editId)] = feature;
    else doc.features.push(feature);
    synchronizePrimerAnnotations(doc, feature.id);
    $("#modal").close();
    selectFeature(feature.id);
    renderDocuments();
    toast("Feature updated. Save your PlasmidCraft document to keep changes.");
  } catch (error) {
    $("#modal-error").textContent = error.message;
  }
}

function sequenceToolModal(kind) {
  const doc = active();
  if (!doc) return;
  if (doc.trace && kind !== "extract") {
    toast(
      "Extract a DNA copy first to keep edits separate from the original Sanger trace.",
      true,
    );
    return;
  }
  if (kind === "origin" && doc.topology !== "circular") {
    toast("Only circular DNA has a movable origin.", true);
    return;
  }
  const selection = state.selection;
  const start = (selection?.start ?? 0) + 1;
  const end = selection?.end ?? Math.min(60, doc.sequence.length);
  const titles = {
    edit: "Edit DNA",
    extract: "New DNA from Selection",
    reverse: "Reverse Complement DNA",
    origin: "Set Circular Origin",
  };
  let fields = "";
  if (kind === "edit")
    fields = `<label for="dna-edit-mode">Operation</label><select id="dna-edit-mode"><option value="${selection ? "replace" : "insert"}">${selection ? "Replace bases" : "Insert before base"}</option>${selection ? '<option value="insert">Insert before base</option>' : '<option value="replace">Replace bases</option>'}<option value="delete">Delete bases</option></select>`;
  if (kind === "extract")
    fields += `<label for="dna-output-name">New document name</label><input id="dna-output-name" value="${e(doc.name)}_fragment">`;
  if (kind === "edit" || kind === "extract")
    fields += `<div class="row"><div><label id="dna-start-label" for="dna-start">First base (inclusive)</label><input id="dna-start" type="number" min="1" max="${doc.sequence.length + 1}" value="${start}"></div><div id="dna-end-field"><label for="dna-end">Last base (inclusive)</label><input id="dna-end" type="number" min="1" max="${doc.sequence.length}" value="${end}"></div></div>`;
  if (kind === "edit")
    fields +=
      '<div id="dna-insert-field"><label for="dna-insert">DNA to insert or replace with</label><textarea id="dna-insert" spellcheck="false" placeholder="IUPAC DNA letters, including N"></textarea></div><p class="operation-help">Insertions go before the numbered base; use length + 1 to append. Deletions and replacements use inclusive start/end positions. For edits across a circular origin, move the origin first.</p>';
  if (kind === "extract")
    fields += `<label class="check-label"><input id="dna-extract-reverse" type="checkbox">Reverse-complement the extracted DNA</label><p class="operation-help">The new document is linear DNA. Features at fragment boundaries may be clipped or omitted; only complete primer binding sites transfer. ${doc.trace ? "The source keeps its trace and qualities; the new document contains DNA only." : "The source document is preserved."}</p>`;
  if (kind === "reverse")
    fields +=
      "<p>Reverse-complement the complete sequence and remap feature/primer locations and directions. Oligo sequences remain in their original 5′ → 3′ orientation.</p>";
  if (kind === "origin")
    fields += `<label for="dna-origin">Existing base to become base 1</label><input id="dna-origin" type="number" min="1" max="${doc.sequence.length}" value="${start}"><p>Rotate the circular sequence and its annotations together. Feature sequences and primer oligos are preserved.</p>`;
  modal(
    titles[kind],
    `<div class="sequence-tool-form">${fields}<div id="sequence-tool-preview" hidden></div><div id="modal-error" class="modal-error"></div></div>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button" data-action="preview-sequence-tool">Preview changes</button><button class="button primary" id="apply-sequence-tool" data-action="apply-sequence-tool" disabled>${kind === "extract" ? "Create document" : "Apply changes"}</button>`,
  );
  $("#modal").classList.add("sequence-tool-dialog");
  sequenceToolContext = {
    kind,
    id: doc.id,
    revision: doc.annotationChanges,
    result: null,
  };
  updateSequenceToolFields();
}
function updateSequenceToolFields() {
  if (sequenceToolContext?.kind !== "edit") return;
  const mode = $("#dna-edit-mode").value;
  $("#dna-end-field").hidden = mode === "insert";
  $("#dna-insert-field").hidden = mode === "delete";
  $("#dna-start-label").textContent =
    mode === "insert" ? "Insert before base" : "First base (inclusive)";
}
function invalidateSequenceTool() {
  if (!sequenceToolContext) return;
  sequenceToolContext.result = null;
  $("#apply-sequence-tool").disabled = true;
  $("#sequence-tool-preview").hidden = true;
  $("#modal-error").textContent = "";
  updateSequenceToolFields();
}
function checkedSequenceToolDocument() {
  const doc = active();
  if (
    !sequenceToolContext ||
    doc?.id !== sequenceToolContext.id ||
    doc.annotationChanges !== sequenceToolContext.revision
  )
    throw new Error(
      "The source document changed. Reopen the sequence tool to make a new preview.",
    );
  return doc;
}
function previewSequenceTool() {
  try {
    const doc = checkedSequenceToolDocument();
    const kind = sequenceToolContext.kind;
    let result;
    if (kind === "edit") {
      const mode = $("#dna-edit-mode").value,
        start = Number($("#dna-start").value) - 1;
      result = editDna(doc, {
        start,
        end: mode === "insert" ? start : Number($("#dna-end").value),
        insert: mode === "delete" ? "" : $("#dna-insert").value,
      });
    } else if (kind === "extract") {
      const name = $("#dna-output-name").value.trim();
      if (!name) throw new Error("Enter a name for the new DNA document.");
      result = extractDna(doc, {
        start: Number($("#dna-start").value) - 1,
        end: Number($("#dna-end").value),
        name,
        reverse: $("#dna-extract-reverse").checked,
      });
    } else if (kind === "reverse") result = reverseDna(doc);
    else {
      result = rotateDna(doc, Number($("#dna-origin").value) - 1);
      // An explicit origin choice establishes the user's new numbering reference.
      delete result.record.assemblySource;
    }
    const { record, report } = result;
    const named = (label, names) =>
      names.length
        ? `<p><strong>${label}:</strong> ${names.slice(0, 12).map(e).join(", ")}${names.length > 12 ? "…" : ""}</p>`
        : "";
    $("#sequence-tool-preview").innerHTML =
      `<div class="operation-counts"><span>Source <strong>${number(doc.sequence.length)} bp</strong></span><span>Product <strong>${number(record.sequence.length)} bp</strong></span><span>Features <strong>${record.features.length}</strong></span></div><p><strong>Product beginning (5′ → 3′)</strong></p><div class="operation-sequence">${e(record.sequence.slice(0, 100))}${record.sequence.length > 100 ? "…" : ""}</div>${named("Review changed/clipped features", report.changedNames)}${named("Omitted features", report.removedNames)}${named("Invalidated primer sites", report.invalidatedPrimers)}${report.messages.map((message) => `<p class="operation-warning">${e(message)}</p>`).join("")}<p>${kind === "extract" ? "Create a new unsaved DNA document. The source stays open." : "Apply to this document. Undo restores the previous sequence and annotations."}</p>`;
    $("#sequence-tool-preview").hidden = false;
    $("#modal-error").textContent = "";
    $("#apply-sequence-tool").disabled = false;
    sequenceToolContext.result = result;
  } catch (error) {
    if (sequenceToolContext) sequenceToolContext.result = null;
    $("#apply-sequence-tool").disabled = true;
    $("#sequence-tool-preview").hidden = true;
    $("#modal-error").textContent = error.message || String(error);
  }
}
function applySequenceTool() {
  try {
    const doc = checkedSequenceToolDocument();
    const { kind, result } = sequenceToolContext;
    if (!result) throw new Error("Preview the changes before applying them.");
    if (kind === "extract") {
      $("#modal").close();
      addRecords([result.record], { comparisonSource: doc });
      toast("Created a new DNA document. Save it as .pcraft to keep it.");
      return;
    }
    snapshot(doc);
    Object.assign(doc, result.record);
    if (kind === "origin") delete doc.assemblySource;
    state.selection = null;
    resetSequenceAnalysis(doc);
    if (kind === "edit") state.view = "sequence";
    $("#modal").close();
    render();
    toast("DNA updated. Undo restores the previous sequence and annotations.");
  } catch (error) {
    $("#modal-error").textContent = error.message || String(error);
  }
}

function closeAppMenus({ restoreFocus = false } = {}) {
  const open = document.querySelector(
    '.app-menu-trigger[aria-expanded="true"]',
  );
  for (const trigger of document.querySelectorAll(".app-menu-trigger")) {
    trigger.setAttribute("aria-expanded", "false");
    document.getElementById(trigger.getAttribute("aria-controls")).hidden =
      true;
  }
  if (restoreFocus) open?.focus();
}
function openAppMenu(trigger, focusFirst = false) {
  for (const dropdown of document.querySelectorAll(".dropdown"))
    dropdown.hidden = true;
  closeAppMenus();
  trigger.setAttribute("aria-expanded", "true");
  const menu = document.getElementById(trigger.getAttribute("aria-controls"));
  menu.hidden = false;
  const anchor = trigger.getBoundingClientRect();
  menu.style.left = `${Math.max(6, Math.min(anchor.left, window.innerWidth - menu.offsetWidth - 6))}px`;
  menu.style.top = `${anchor.bottom - 1}px`;
  menu.style.right = "auto";
  menu.style.maxHeight = `${Math.max(120, window.innerHeight - anchor.bottom - 8)}px`;
  if (focusFirst) menu.querySelector("button:not(:disabled)")?.focus();
}
// Hide only the surrounding UI. Keep selections, tool drafts, scroll and panel state intact.
function focusEditor(enabled) {
  if (enabled && !active()) return;
  const canvas = $(".map-canvas");
  const center = mapCenter(canvas);
  const button = $("#focus-editor");
  document.body.classList.toggle("editor-focus",enabled);
  button.setAttribute("aria-label",enabled ? "Exit focus" : "Focus editor");
  button.title = enabled ? "Exit focus (Esc)" : "Focus editor";
  button.querySelector("[data-icon]").dataset.icon = enabled ? "contract" : "expand";
  hydrateIcons(button);
  syncPanels();
  restoreMapCenter(canvas,center);
}
function mapCenter(canvas) {
  return canvas && canvas.scrollWidth && canvas.scrollHeight ? {
    x:(canvas.scrollLeft + canvas.clientWidth/2) / canvas.scrollWidth,
    y:(canvas.scrollTop + canvas.clientHeight/2) / canvas.scrollHeight,
  } : null;
}
function restoreMapCenter(canvas,center) {
  if (!canvas || !center) return;
  canvas.scrollLeft = center.x*canvas.scrollWidth - canvas.clientWidth/2;
  canvas.scrollTop = center.y*canvas.scrollHeight - canvas.clientHeight/2;
}
function runCommand(action) {
  if (deciding()) return;
  const focused = document.body.classList.contains("editor-focus");
  if (action === "focus-editor") return focusEditor(!focused);
  if (focused && ["ai-toggle","ai-assistant","toggle-files","toggle-inspector"].includes(action)) {
    focusEditor(false);
    if (action === "toggle-files" && state.filesOpen ||
        action === "toggle-inspector" && $("#toggle-inspector, .inspector-tool")?.getAttribute("aria-pressed") === "true" ||
        action === "ai-toggle" && aiUI.open) return;
  }
  if (action === "recover") return reviewRecovery();
  if (action === "preferences") return settings.open();
  if (action === "export-figure") return exportFigure({
    doc:active(),state,modal,active,platform,toast,
    make:active()?.topology === "circular" ? circularSvg : linearSvg,
  });
  if (action === "workspace-search") {
    closeAppMenus();
    return showWorkspaceSearch({
      documents:state.documents,active,pages:[...toolPages.values(),...hiddenTools.values()],
      returnToToolPage,activate,selectFeature,selectPrimer,runCommand,setView,icon,escape:e,
    });
  }
  if (action === "navigate-back" || action === "navigate-forward") return visit(action.slice(9));
  if (
    [
      "ai-assistant",
      "ai-toggle",
      "ai-settings",
      "ai-account",
    ].includes(action)
  ) {
    if (action === "ai-toggle") aiUI.toggle();
    else if (action === "ai-assistant") aiUI.show();
    else aiUI.show(action.slice(3));
    return;
  }
  if (action === "toggle-files") {
    state.filesOpen = !state.filesOpen;
    syncPanels();
    if (!state.filesOpen) $("#toggle-files").focus();
  } else if (action === "toggle-inspector") {
    if (window.matchMedia("(max-width: 800px)").matches)
      state.mobileInspectorOpen = !state.mobileInspectorOpen;
    else state.inspectorOpen = !state.inspectorOpen;
    syncPanels();
  } else if (
    [
      "toggle-features",
      "toggle-primers",
      "toggle-enzymes",
      "toggle-complement",
    ].includes(action)
  ) {
    const key = {
      "toggle-features": "showFeatures",
      "toggle-primers": "showPrimers",
      "toggle-enzymes": "showEnzymes",
      "toggle-complement": "complement",
    }[action];
    state[key] = !state[key];
    renderHeader();
    renderMain();
  } else if (action.startsWith("layout-")) {
    setDocumentTopology(action.slice(7));
  } else if (action === "open") requestOpenFiles();
  else if (action === "open-copy") requestOpenFiles(true);
  else if (action === "save-project") saveProject();
  else if (action === "save-project-as") saveProject(true);
  else if (action === "close-document") closeDocument(state.active);
  else if (action === "quit")
    platform
      .closeWindow()
      .catch((error) => toast(error.message || String(error), true));
  else if (action === "paste") $("#paste-sequence").click();
  else if (action === "paste-protein") codonUI.action("paste");
  else if (action === "check-updates") checkForUpdates();
  else if (action === "help") help();
  else if (action.startsWith("help-guide-")) helpUI.show(action.slice(11));
  else if (action === "example") loadExample();
  else if (action === "workflow-examples") {
    const examples = workflowDemoRecords(),
      fresh = examples.filter(
        (entry) =>
          !state.documents.some(
            (d) =>
              d.sourceFormat === "Workflow example" && d.name === entry.name,
          ),
      );
    if (fresh.length) addRecords(fresh);
    else
      activate(
        state.documents.find(
          (d) =>
            d.sourceFormat === "Workflow example" &&
            d.name === examples[0].name,
        ).id,
      );
    toast(
      "Opened synthetic workflow examples. These are not experimentally validated constructs or real sequencing data.",
    );
  } else if (action === "about") $("#about-button").click();
  else if (action === "deduplicate-features") mergeDuplicateAnnotations();
  else if (action === "go-to") goToModal();
  else if (action === "edit-dna") sequenceToolModal("edit");
  else if (action === "extract-dna") sequenceToolModal("extract");
  else if (action === "protein-analysis") {
    if ($("#protein-sequence")) {
      codonUI.action("analyze-protein");
      return;
    }
    try {
      proteinTools.showAnalysis(cdsProteinSource() || codonUI.protein);
    } catch (error) {
      toast(error.message, true);
    }
  } else if (action === "create-selection-primer")
    selectedPrimerUI.show(state.selection);
  else if (action === "edit-selected-primer")
    selectedPrimerUI.edit(selectedPrimer());
  else if (action === "design-mutagenesis")
    openWorkflow("design-mutagenesis");
  else if (action === "blast") proteinTools.showBlast(blastSources());
  else if (action === "protein-documents") codonUI.showProtein();
  else if (action === "optimize-codons") {
    try {
      codonUI.showCds(selectedFeature());
    } catch (error) {
      toast(error.message, true);
    }
  } else if (action === "reverse-dna") sequenceToolModal("reverse");
  else if (action === "set-origin") sequenceToolModal("origin");
  else if (
    [
      "feature-libraries",
      "design-primers",
      "simulate-pcr",
      "align-reads",
      "assembly-workbench",
      "design-gibson",
      "design-golden",
      "compare-plasmids",
      "read-consensus",
    ].includes(action)
  )
    openWorkflow(
      {
        "feature-libraries": "library",
        "design-primers": "design-primers",
        "simulate-pcr": "pcr",
        "align-reads": "alignment",
        "assembly-workbench": "assembly",
        "design-gibson": "design-gibson",
        "design-golden": "design-golden",
        "compare-plasmids": "compare-plasmids",
        "read-consensus": "read-consensus",
      }[action],
    );
  else if (action === "find-orfs" || action === "coding-proteins") {
    state.translationMode = action === "find-orfs" ? "orfs" : "features";
    setView("translation");
  } else if (action === "view-translation") {
    state.translationMode = "frames";
    setView("translation");
  } else if (
    action === "find" &&
    !document.activeElement?.closest("dialog[open]")
  ) {
    $("#sequence-search").focus();
    $("#sequence-search").select();
  } else if (action === "copy-sequence") copySelectionDialog();
  else if (action === "copy-reverse")
    copy(reverseComplement(selectionSequence()));
  else if (action === "undo-annotation") undo();
  else if (action === "redo-annotation") undo(true);
  else if (action === "auto-annotation") autoAnnotationModal();
  else if (action === "auto-annotation-preview") {
    const libraryId = $("#auto-annotation-library")?.value;
    const allowCloseMatches = $("#auto-annotation-close-matches").checked;
    $("#modal").close();
    workbench
      .autoAnnotate(libraryId, { allowCloseMatches })
      .catch((error) => toast(error.message, true));
  } else if (action === "add-feature") annotationModal();
  else if (action === "edit-feature") {
    if (selectedFeature()) annotationModal(true);
    else toast("Select a feature on the map, sequence, or feature list first.");
  } else if (action.startsWith("view-")) setView(action.slice(5));
  else if (action.startsWith("export-"))
    showExport(
      { genbank: "gb", fasta: "fasta", svg: "svg", snapgene: "dna" }[
        action.slice(7)
      ],
    );
}
window.addEventListener("resize", () => {
  syncPanels();
  closeAppMenus();
});

document.addEventListener("contextmenu", (event) => {
  document.querySelector("#cds-context-menu")?.remove();
  const featureTarget = event.target.closest("[data-feature]"),
    doc = active();
  if (
    event.target.closest("#sequence-editor") &&
    state.selection &&
    !state.selection.featureId &&
    !state.selection.primerId
  ) {
    event.preventDefault();
    const menu = document.createElement("div");
    menu.id = "cds-context-menu";
    menu.setAttribute("role", "menu");
    menu.innerHTML =
      '<button role="menuitem" class="button" id="context-selection-primer">Create primer from selection…</button>';
    document.body.append(menu);
    menu.style.left =
      Math.max(
        8,
        Math.min(event.clientX, window.innerWidth - menu.offsetWidth - 8),
      ) + "px";
    menu.style.top =
      Math.max(
        8,
        Math.min(event.clientY, window.innerHeight - menu.offsetHeight - 8),
      ) + "px";
    menu.querySelector("button").addEventListener("click", () => {
      menu.remove();
      selectedPrimerUI.show(state.selection);
    });
    return;
  }
  const feature = featureTarget
    ? doc?.features.find((f) => f.id === featureTarget.dataset.feature)
    : event.target.closest("#sequence-editor")
      ? selectedFeature()
      : null;
  if (feature?.type !== "CDS") return;
  event.preventDefault();
  selectFeature(feature.id);
  const menu = document.createElement("div");
  menu.id = "cds-context-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML =
    '<button role="menuitem" class="button" id="context-protein-analysis">Protein analysis…</button><button role="menuitem" class="button" id="context-optimize-codons">Optimize codons…</button><button role="menuitem" class="button" id="context-blast-protein">BLAST protein at NCBI…</button>';
  document.body.append(menu);
  menu.style.left =
    Math.min(event.clientX, window.innerWidth - menu.offsetWidth - 8) + "px";
  menu.style.top =
    Math.min(event.clientY, window.innerHeight - menu.offsetHeight - 8) + "px";
  menu
    .querySelector("#context-optimize-codons")
    .addEventListener("click", () => {
      menu.remove();
      try {
        codonUI.showCds(feature);
      } catch (error) {
        toast(error.message, true);
      }
    });
  menu
    .querySelector("#context-protein-analysis")
    .addEventListener("click", () => {
      menu.remove();
      try {
        proteinTools.showAnalysis(cdsProteinSource(feature));
      } catch (error) {
        toast(error.message, true);
      }
    });
  menu.querySelector("#context-blast-protein").addEventListener("click", () => {
    menu.remove();
    try {
      proteinTools.showBlast([cdsProteinSource(feature)]);
    } catch (error) {
      toast(error.message, true);
    }
  });
  menu.querySelector("button").focus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape")
    document.querySelector("#cds-context-menu")?.remove();
});
document.addEventListener("click", (event) => {
  const selectionPrimerTarget = event.target.closest("[data-selected-primer]");
  if (selectionPrimerTarget) {
    selectedPrimerUI.save();
    return;
  }
  const mutationTarget = event.target.closest("[data-mutagenesis]");
  if (mutationTarget) {
    mutagenesisUI.action(mutationTarget.dataset.mutagenesis);
    return;
  }
  const bioTarget = event.target.closest("[data-bio]");
  if (bioTarget) {
    proteinTools.action(bioTarget.dataset.bio, bioTarget);
    return;
  }
  const aiTarget = event.target.closest("[data-ai]");
  if (aiTarget) {
    aiUI.action(aiTarget.dataset.ai);
    return;
  }
  const codonTarget = event.target.closest("[data-codon]");
  if (codonTarget) recovery?.schedule();
  if (codonTarget) {
    document.querySelector("#cds-context-menu")?.remove();
    codonUI.action(codonTarget.dataset.codon);
    return;
  }
  document.querySelector("#cds-context-menu")?.remove();
  if (event.target.closest("[data-bulk-feature]")) return;
  const target = event.target.closest(
    "button,[data-feature],[data-primer],[data-trace-base],[data-close-document]",
  );
  if (!event.target.closest(".menu-container"))
    for (const menu of document.querySelectorAll(".dropdown"))
      menu.hidden = true;
  if (!event.target.closest(".app-menu")) closeAppMenus();
  if (!target) return;
  if (workbench.click(target)) return;
  if (target.matches(".app-menu-trigger")) {
    const wasOpen = target.getAttribute("aria-expanded") === "true";
    closeAppMenus();
    if (!wasOpen) openAppMenu(target);
    return;
  }
  if (target.dataset.command) {
    closeAppMenus({ restoreFocus: true });
    for (const menu of document.querySelectorAll(".dropdown"))
      menu.hidden = true;
    runCommand(target.dataset.command);
    return;
  }
  if (target.dataset.closeDocument) {
    event.stopPropagation();
    closeDocument(target.dataset.closeDocument);
    return;
  }
  if (target.dataset.document) {
    activate(target.dataset.document);
    return;
  }
  if (target.dataset.newTool) {
    newToolInstance(toolPages.get(target.dataset.newTool));
    return;
  }
  if (target.dataset.toolPage) {
    returnToToolPage(target.dataset.toolPage);
    return;
  }
  if (target.dataset.closeToolPage) {
    const key = target.dataset.closeToolPage;
    if (toolPages.has(key)) hiddenTools.set(key,toolPages.get(key));
    toolPages.delete(key);
    if ($("#main-panel").dataset.tool === key) setView("map");
    else renderToolPages();
    return;
  }
  if (target.dataset.view) {
    setView(target.dataset.view);
    for (const menu of document.querySelectorAll(".dropdown"))
      menu.hidden = true;
    return;
  }
  if (target.dataset.proteinMode) {
    state.translationMode = target.dataset.proteinMode;
    setView("translation");
    return;
  }
  if (target.dataset.orfAction) {
    orfAction(target.dataset.orfAction, Number(target.dataset.orfIndex));
    return;
  }
  if (target.dataset.proteinCopy || target.dataset.proteinExport) {
    const doc = active(),
      feature = doc.features.find(
        (item) =>
          item.id ===
          (target.dataset.proteinCopy || target.dataset.proteinExport),
      );
    try {
      const result = translateCds(doc, feature);
      if (target.dataset.proteinCopy) copy(result.protein);
      else
        exportProtein(
          `${doc.name}_${feature.name}`,
          result.protein,
          `NCBI transl_table=${result.code}; codon_start=${result.phase}`,
        );
    } catch (error) {
      toast(error.message, true);
    }
    return;
  }
  if (target.dataset.feature) {
    selectFeature(target.dataset.feature, { toggle: true });
    return;
  }
  if (target.dataset.primer) {
    selectPrimer(target.dataset.primer);
    return;
  }
  if (target.dataset.export) {
    showExport(target.dataset.export);
    $("#export-menu").hidden = true;
    return;
  }
  if (target.dataset.layout) {
    setDocumentTopology(target.dataset.layout);
    return;
  }
  if (target.dataset.copyFrame) {
    const frame = sixFrames(selectionSequence() || active().sequence).find(
      (f) => f.frame === Number(target.dataset.copyFrame),
    );
    copy(frame.protein);
    return;
  }
  if (target.dataset.cutEnzyme) {
    const site = restrictionSites(active()).find(
      (r) => r.name === target.dataset.cutEnzyme,
    ).sites[Number(target.dataset.cutIndex)];
    selectRange(site.start, site.end, { view: true });
    return;
  }
  if (target.dataset.traceBase) {
    const pos = Number(target.dataset.traceBase);
    selectRange(pos, pos + 1);
    return;
  }
  const action = target.dataset.action;
  if (!action) return;
  if (
    action === "copy-selected-choice" ||
    action === "export-selected-choice"
  ) {
    const value = $("#copy-format").value;
    const text =
      value === "top"
        ? selectedDna(active(), state.selection)
        : value === "bottom"
          ? selectedDna(active(), state.selection, -1)
          : copyProteinOptions[Number(value)]?.sequence;
    if (text && action === "export-selected-choice") {
      const protein = !["top", "bottom"].includes(value);
      const name = (active().name + "_selection").replace(/[^\w.-]/g, "_");
      platform
        .saveFile(
          `${name}.${protein ? "faa" : "fasta"}`,
          `>${name} ${protein ? "protein" : value + " strand, 5-prime to 3-prime"}\n${text.match(/.{1,80}/g).join("\n")}\n`,
          {
            type: "text/plain",
            extensions: protein ? ["faa", "fasta"] : ["fasta", "fa"],
          },
        )
        .then((result) => {
          if (!result?.canceled) {
            $("#modal").close();
            toast("Exported selected sequence.");
          }
        })
        .catch((error) => toast(error.message, true));
      return;
    }
    if (text) copy(text);
    else toast("Select a sequence first.", true);
    $("#modal").close();
    return;
  }
  if (action === "map-select-table") {
    for (const box of document.querySelectorAll("[data-map-enzyme]:enabled"))
      state.mapEnzymes.add(box.dataset.mapEnzyme);
    state.mapSelectedEnzymesOnly = true;
    renderMain();
  } else if (action === "map-common-enzymes" || action === "map-clear-enzymes") {
    state.mapEnzymes = new Set(
      action === "map-common-enzymes" ? COMMON_ENZYME_NAMES : [],
    );
    state.mapSelectedEnzymesOnly = true;
    renderMain();
  } else if (action === "open") requestOpenFiles();
  else if (action === "bulk-select-visible") {
    for (const box of document.querySelectorAll("[data-bulk-feature]")) {
      state.bulkSelected.add(box.dataset.bulkFeature);
      box.checked = true;
    }
    updateBulkSelection();
  } else if (action === "bulk-clear") {
    state.bulkSelected.clear();
    document
      .querySelectorAll("[data-bulk-feature]")
      .forEach((box) => (box.checked = false));
    updateBulkSelection();
  } else if (action === "bulk-remove") removeSelectedFeatures();
  else if (action === "bulk-open") openBulkEditor();
  else if (action === "bulk-preview") {
    try {
      const doc = checkedBulk();
      state.bulkPreview = bulkEditFeatures(doc, state.bulkContext.ids, {
        type: $("#bulk-type").value.trim(),
        color: $("#bulk-use-color").checked ? $("#bulk-color").value : "",
        qualifierKey: $("#bulk-key").value.trim(),
        qualifierValue: $("#bulk-value").value,
        qualifierMode: $("#bulk-mode").value,
      });
      $("#bulk-preview").innerHTML =
        `<p>${state.bulkPreview.changed.length} annotations will change. DNA and coordinates stay intact.</p><ul>${state.bulkPreview.changed
          .slice(0, 100)
          .map(
            (f) => `<li>${e(f.name)}: ${e(f.beforeType)} → ${e(f.type)}</li>`,
          )
          .join("")}</ul>`;
      $("#bulk-apply").disabled = false;
      $("#modal-error").textContent = "";
    } catch (error) {
      $("#modal-error").textContent = error.message;
    }
  } else if (action === "bulk-apply") {
    try {
      const doc = checkedBulk(),
        preview = state.bulkPreview;
      if (!preview) throw new Error("Preview the changes first.");
      snapshot(doc, `Bulk edit ${preview.changed.length} annotations`);
      doc.features = preview.features;
      for (const primer of doc.primers)
        if (
          primer.annotationId &&
          doc.features.find((f) => f.id === primer.annotationId)?.type !==
            "primer_bind"
        )
          delete primer.annotationId;
      for (const f of preview.changed) synchronizePrimerAnnotations(doc, f.id);
      state.bulkPreview = null;
      $("#modal").close();
      render();
    } catch (error) {
      $("#modal-error").textContent = error.message;
    }
  } else if (action === "example") loadExample();
  else if (action === "close-modal") $("#modal").close();
  else if (action === "return-editor") setView(state.reviewReturn || "map");
  else if (action === "compare-state") {
    state.compareWith = "history-" + target.dataset.historyId;
    setView("changes");
  } else if (action === "inspect-change") {
    selectRange(Number(target.dataset.from), Number(target.dataset.to), {view:true});
  } else if (action === "history-restore") {
    const doc = active();
    snapshot(doc, "Restore history state");
    restoreHistory(doc, Number(target.dataset.historyId));
    doc.annotationChanges = ++doc.revisionCounter;
    state.selection = null;
    state.caret = 0;
    state.editAnchor = null;
    state.sequenceTarget = 0;
    resetSequenceAnalysis(doc);
    render();
  } else if (
    action === "zoom-in" ||
    action === "zoom-out" ||
    action === "zoom-reset"
  ) {
    const canvas = $(".map-canvas");
    const center = mapCenter(canvas);
    state.zoom =
      action === "zoom-reset"
        ? 1
        : Math.max(
            0.7,
            Math.min(3, state.zoom + (action === "zoom-in" ? (state.zoom >= 1.6 ? .2 : .1) : (state.zoom > 1.6 ? -.2 : -.1))),
          );
    const value = Math.round(state.zoom * 10) / 10;
    state.zoom = value;
    if (canvas) {
      canvas.style.setProperty("--map-zoom",String(value));
      $(".zoom-controls > span").textContent = Math.round(value * 100) + "%";
      restoreMapCenter(canvas,center);
      canvas.classList.toggle("magnified",value > 1);
    }
  } else if (action === "show-sequence") setView("sequence");
  else if (action === "copy-selection") copy(selectionSequence());
  else if (action === "copy-reverse")
    copy(reverseComplement(selectionSequence()));
  else if (action === "clear-selection") {
    state.selection = null;
    render();
  } else if (action === "annotate") annotationModal();
  else if (action === "edit-annotation") annotationModal(true);
  else if (action === "delete-annotation") {
    const doc = active(),
      feature = selectedFeature();
    if (feature) {
      snapshot(doc);
      doc.features = doc.features.filter((f) => f.id !== feature.id);
      synchronizePrimerAnnotations(doc);
      state.selection = null;
      render();
    }
  } else if (action === "preview-sequence-tool") previewSequenceTool();
  else if (action === "apply-sequence-tool") applySequenceTool();
  else if (action === "save-annotation")
    saveAnnotation(target.dataset.editFeature);
  else if (action === "go-range") {
    try {
      const start = Number($("#range-start").value) - 1,
        end = Number($("#range-end").value);
      rangeSequence(
        active().sequence,
        start,
        end,
        active().topology === "circular",
      );
      $("#modal").close();
      selectRange(start, end, { view: true });
    } catch (error) {
      $("#modal-error").textContent = error.message;
    }
  } else if (action === "paste-import") {
    try {
      const sequence = normalizeSequence($("#paste-input").value),
        name = $("#paste-name").value.trim() || "Pasted sequence",
        topology = $("#paste-circular").checked ? "circular" : "linear";
      $("#modal").close();
      addRecords([
        {
          name,
          sequence,
          description: "",
          topology,
          features: [],
          primers: [],
          warnings: [],
          sourceFormat: "Pasted DNA",
        },
      ]);
    } catch (error) {
      $("#modal-error").textContent = error.message;
    }
  } else if (action === "trace-prev" || action === "trace-next") {
    state.traceStart = Math.max(
      0,
      state.traceStart + (action === "trace-next" ? 55 : -55),
    );
    renderMain();
  }
});
document.addEventListener("change", (event) => {
  if (event.target.matches("#protein-import-file,#codon-table-file")) {
    codonUI.change(event.target);
    return;
  }
  if (codonUI.input(event.target)) return;
  const target = event.target;
  if (target.id === "compare-baseline") {
    state.compareWith = target.value;
    renderMain();
    $("#compare-baseline").focus();
    return;
  }
  if (target.dataset.bulkFeature) {
    target.checked
      ? state.bulkSelected.add(target.dataset.bulkFeature)
      : state.bulkSelected.delete(target.dataset.bulkFeature);
    updateBulkSelection();
    return;
  }
  if (target.id === "map-selected-enzymes") {
    state.mapSelectedEnzymesOnly = target.checked;
    if (target.checked) state.showEnzymes = true;
    renderHeader();
    renderMain();
    return;
  }
  if (target.id === "map-tight") {
    state.mapStyle = target.checked ? "tight" : "standard";
    state.tightOpen = false;
    state.tightQuery = "";
    if (target.checked) state.showEnzymes = false;
    state.zoom = 1;
    renderDocuments();
    renderHeader();
    renderMain();
    return;
  }
  if (target.id === "direct-base-edit") {
    state.editBases = target.checked && !active().trace;
    // Enter at the selection or the first row in view, never jump to the
    // start of a long document just because no range has been selected.
    if (state.editBases) {
      state.caret = Math.min(active().sequence.length, state.selection?.start ?? sequenceScroller?.anchor() ?? 0);
      state.sequenceTarget = state.caret;
      state.selection = null;
    }
    state.editAnchor = null;
    render();
    if (state.editBases) $("#sequence-editor")?.focus({ preventScroll: true });
    return;
  }
  if (
    ["sequence-frames", "sequence-frame-code", "sequence-group"].includes(
      target.id,
    )
  ) {
    if (target.id === "sequence-frames") state.sequenceFrames = target.value;
    if (target.id === "sequence-frame-code")
      state.sequenceFrameCode = Number(target.value);
    if (target.id === "sequence-group")
      state.sequenceGroup = Number(target.value);
    renderMain();
    return;
  }
  if (target.id === "protein-letter-format") {
    state.proteinLetterFormat = target.value === "three" ? "three" : "one";
    renderMain();
    return;
  }
  if (target.id === "inline-proteins") {
    state.inlineProteins = target.checked;
    renderMain();
    return;
  }
  if (workbench.change(target)) return;
  if (target.closest("#orf-form")) invalidateOrfAnalysis();
  if (target.closest(".sequence-tool-form")) invalidateSequenceTool();
  if (target.dataset.layer) {
    state[target.dataset.layer] = target.checked;
    renderHeader();
    renderMain();
  }
  if (target.dataset.mapEnzyme) {
    if (target.checked) state.mapEnzymes.add(target.dataset.mapEnzyme);
    else state.mapEnzymes.delete(target.dataset.mapEnzyme);
    state.mapSelectedEnzymesOnly = true;
    renderMain();
    return;
  }
  if (target.dataset.digest) {
    if (target.checked) state.digest.add(target.dataset.digest);
    else state.digest.delete(target.dataset.digest);
    renderMain();
  }
  if (target.id === "enzyme-vendor" || target.id === "enzyme-class") {
    state[target.id === "enzyme-vendor" ? "enzymeVendor" : "enzymeClass"] =
      target.value;
    renderMain();
  }
  if (target.id === "unique-only") {
    state.uniqueOnly = target.checked;
    renderMain();
  }
});
document.addEventListener("input", (event) => {
  if (codonUI.input(event.target)) return;
  const target = event.target;
  if (target.closest("#bulk-form")) {
    state.bulkPreview = null;
    $("#bulk-apply").disabled = true;
    $("#bulk-preview").textContent = "Settings changed. Preview again.";
    return;
  }
  if (target.closest(".wf-pane")) {
    workbench.formTouched = true;
    recovery?.schedule();
  }
  if (workbench.input(target)) return;
  if (target.closest("#orf-form")) invalidateOrfAnalysis();
  if (target.closest(".sequence-tool-form")) invalidateSequenceTool();
  if (target.id === "table-filter" || target.id === "enzyme-filter") {
    const key = target.id === "table-filter" ? "filter" : "enzymeFilter",
      position = target.selectionStart;
    state[key] = target.value;
    renderMain();
    const input = $("#" + target.id);
    input.focus();
    input.setSelectionRange(position, position);
  }
});
document.addEventListener("submit", (event) => {
  if (event.target.id === "orf-form") {
    event.preventDefault();
    runOrfAnalysis();
  }
});
function proteinTrack(key) {
  const doc = displayRecord();
  if (key.startsWith("frame:")) {
    const frame = Number(key.slice(6));
    const from = proteinDrag
      ? Math.min(proteinDrag.from, proteinDrag.to)
      : state.selection?.proteinFrom;
    const to = proteinDrag
      ? Math.max(proteinDrag.from, proteinDrag.to)
      : state.selection?.proteinTo;
    const phase = Math.abs(frame) - 1,
      n = doc.sequence.length;
    const lo = phase + ((from || 1) - 1) * 3,
      hi = phase + (to || Math.ceil(n / 3)) * 3;
    return readingFrameTracks(
      doc,
      [frame],
      frame > 0 ? lo : Math.max(0, n - hi),
      frame > 0 ? hi : n - lo,
      state.sequenceFrameCode,
    )[0];
  }
  return codingTracks({
    ...doc,
    features: doc.features.filter((f) => f.id === key),
  }).tracks[0];
}
function proteinDragSelection() {
  try {
    return selectResidues(
      proteinTrack(proteinDrag.key),
      proteinDrag.from,
      proteinDrag.to,
    );
  } catch (error) {
    toast(error.message, true);
    return null;
  }
}
function paintLinkedSelection(predicate) {
  sequenceScroller?.invalidateDetached();
  paintHighlight($("#sequence-editor"),predicate);
}
function previewProteinDrag() {
  const selection = proteinDragSelection();
  if (selection)
    paintLinkedSelection((p) =>
      containsBase(selection, p, active().sequence.length),
    );
}
let copyProteinOptions = [];
function copySelectionDialog() {
  if (!state.selection) {
    toast("Select DNA or protein residues first.", true);
    return;
  }
  const doc = active(),
    feature = selectedFeature();
  const selection = feature
    ? { ...state.selection, segments: feature.segments }
    : state.selection;
  const tracks = selection.proteinTrack
    ? [proteinTrack(selection.proteinTrack)].filter(Boolean)
    : codingTracks({
        ...doc,
        features: doc.features.filter((f) =>
          f.segments.some((s) => {
            const ranges =
              selection.segments ||
              (selection.start < selection.end
                ? [{ start: selection.start, end: selection.end }]
                : [
                    { start: selection.start, end: doc.sequence.length },
                    { start: 0, end: selection.end },
                  ]);
            return ranges.some((r) => r.start < s.end && s.start < r.end);
          }),
        ),
      }).tracks;
  copyProteinOptions = selectedProteins(tracks, selection, doc.sequence.length);
  modal(
    "Copy selected sequence",
    `<p>DNA strands are copied 5′→3′. Protein choices include complete selected codons; partial codons are omitted.</p><label>Sequence to copy<select id="copy-format"><option value="top">DNA · top/reference strand (5′→3′)</option><option value="bottom">DNA · bottom strand (5′→3′ reverse complement)</option>${copyProteinOptions.map((p, i) => `<option value="${i}" ${selection.proteinTrack && i === 0 ? "selected" : ""}>Protein · ${e(p.name)} · residues ${p.start}–${p.end} (${p.sequence.length} aa)</option>`).join("")}</select></label>${copyProteinOptions.length ? "" : "<p>No complete supported CDS codons are selected.</p>"}`,
    '<button class="button" data-action="close-modal">Cancel</button><button class="button" data-action="export-selected-choice">Export FASTA…</button><button class="button primary" data-action="copy-selected-choice">Copy sequence</button>',
  );
}
document.addEventListener("keydown", (event) => {
  const residue = event.target.closest("[data-protein-track][data-residue]");
  if (!residue || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  const key = residue.dataset.proteinTrack,
    at = Number(residue.dataset.residue);
  proteinDrag = {
    key,
    from:
      event.shiftKey && state.selection?.proteinTrack === key
        ? state.selection.proteinFrom
        : at,
    to: at,
  };
  const selection = proteinDragSelection();
  proteinDrag = null;
  if (selection) {
    state.selection = selection;
    state.editBases = false;
    renderHeader();
    renderMain();
    renderInspector();
    document
      .querySelector(
        `[data-protein-track="${CSS.escape(key)}"][data-residue="${at}"]`,
      )
      ?.focus({ preventScroll: true });
  }
});
document.addEventListener("pointerdown", (event) => {
  const residue = event.target.closest("[data-protein-track][data-residue]");
  if (residue && event.button === 0) {
    event.preventDefault();
    const key = residue.dataset.proteinTrack,
      at = Number(residue.dataset.residue);
    proteinDrag = {
      key,
      from:
        event.shiftKey && state.selection?.proteinTrack === key
          ? state.selection.proteinFrom
          : at,
      to: at,
    };
    previewProteinDrag();
    return;
  }
  const base = event.target.closest("[data-position]");
  if (!base || event.button !== 0) return;
  event.preventDefault();
  const position = Number(base.dataset.position);
  if (state.editBases && state.view === "sequence" && !active().trace) {
    const anchor = event.shiftKey
      ? (state.editAnchor ?? state.caret)
      : position;
    state.caret = position;
    state.editAnchor = event.shiftKey ? anchor : null;
    state.selection =
      event.shiftKey && anchor !== position
        ? { start: Math.min(anchor, position), end: Math.max(anchor, position) }
        : null;
    renderHeader();
    renderMain();
    renderInspector();
    $("#sequence-editor")?.focus({ preventScroll: true });
    return;
  }
  dragStart =
    event.shiftKey && state.selection ? state.selection.start : position;
  dragEnd = position;
  highlightDrag();
});
document.addEventListener("pointerover", (event) => {
  if (proteinDrag) {
    const residue = event.target.closest("[data-protein-track][data-residue]");
    if (residue?.dataset.proteinTrack === proteinDrag.key) {
      proteinDrag.to = Number(residue.dataset.residue);
      previewProteinDrag();
    }
    return;
  }
  if (dragStart === null) return;
  const base = event.target.closest("[data-position]");
  if (base) {
    dragEnd = Number(base.dataset.position);
    highlightDrag();
  }
});
function highlightDrag() {
  paintLinkedSelection(
    (pos) =>
      pos >= Math.min(dragStart, dragEnd) &&
      pos <= Math.max(dragStart, dragEnd),
  );
}
document.addEventListener("pointerup", () => {
  if (proteinDrag) {
    const selection = proteinDragSelection();
    proteinDrag = null;
    if (selection) {
      state.selection = selection;
      state.editBases = false;
      renderHeader();
      renderMain();
      renderInspector();
      hydrateIcons();
    }
    return;
  }
  if (dragStart !== null) {
    const start = Math.min(dragStart, dragEnd),
      end = Math.max(dragStart, dragEnd) + 1;
    dragStart = null;
    dragEnd = null;
    selectRange(start, end);
  }
});
document.addEventListener("paste", (event) => {
  if (!state.editBases || document.activeElement?.id !== "sequence-editor")
    return;
  event.preventDefault();
  try {
    editAtCursor(
      normalizeSequence(event.clipboardData?.getData("text/plain") || ""),
    );
  } catch (error) {
    toast(error.message, true);
  }
});
for (const kind of ["copy", "cut"])
  document.addEventListener(kind, (event) => {
    if (
      kind === "copy" &&
      state.view === "sequence" &&
      state.selection &&
      !document.activeElement?.matches("input,textarea,[contenteditable]") &&
      !document.activeElement?.closest("dialog[open]")
    ) {
      event.preventDefault();
      copySelectionDialog();
      return;
    }
    if (
      !state.editBases ||
      document.activeElement?.id !== "sequence-editor" ||
      !state.selection ||
      !event.clipboardData
    )
      return;
    event.clipboardData.setData("text/plain", selectionSequence());
    event.preventDefault();
    if (kind === "cut") editAtCursor("");
  });
document.addEventListener("keydown", (event) => {
  if (
    state.editBases &&
    state.view === "sequence" &&
    event.target.id === "sequence-editor" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.isComposing
  ) {
    const length = active().sequence.length,
      moves = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -(sequenceModel?.rowBases || 60),
        ArrowDown: sequenceModel?.rowBases || 60,
        PageUp: -(sequenceModel?.rowBases || 60) * 10,
        PageDown: (sequenceModel?.rowBases || 60) * 10,
      };
    if (event.key in moves || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const old = state.caret,
        next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? length
              : Math.max(0, Math.min(length, old + moves[event.key]));
      if (event.shiftKey) {
        state.editAnchor ??= old;
        state.selection =
          state.editAnchor === next
            ? null
            : {
                start: Math.min(state.editAnchor, next),
                end: Math.max(state.editAnchor, next),
              };
      } else {
        state.editAnchor = null;
        state.selection = null;
      }
      state.caret = next;
      state.sequenceTarget = next;
      renderHeader();
      renderMain();
      renderInspector();
      $("#sequence-editor")?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      editAtCursor("", event.key === "Backspace" ? "backspace" : "delete");
      return;
    }
    if (/^[ACGTRYSWKMBDHVN]$/i.test(event.key)) {
      event.preventDefault();
      editAtCursor(event.key.toUpperCase());
      return;
    }
    if (event.key === " ") {
      event.preventDefault();
      return;
    }
  }
  const openMenu = document.querySelector(
    '.app-menu-trigger[aria-expanded="true"]',
  );
  if (event.key === "Escape" && openMenu) {
    event.preventDefault();
    closeAppMenus({ restoreFocus: true });
    return;
  }
  const trigger = event.target.closest(".app-menu-trigger");
  const popup = event.target.closest(".app-menu-popup");
  if (
    (trigger || popup) &&
    ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(
      event.key,
    )
  ) {
    event.preventDefault();
    if (trigger && ["ArrowDown", "ArrowUp"].includes(event.key))
      openAppMenu(trigger, true);
    else if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
      const group =
        (trigger || openMenu)?.closest(".application-menus, .commandbar") ||
        document;
      const triggers = [...group.querySelectorAll(".app-menu-trigger")];
      const index = triggers.indexOf(trigger || openMenu);
      const next =
        triggers[
          (index + (event.key === "ArrowRight" ? 1 : -1) + triggers.length) %
            triggers.length
        ];
      if (openMenu) openAppMenu(next, Boolean(popup));
      else next.focus();
      if (!popup) next.focus();
    } else if (popup) {
      const items = [...popup.querySelectorAll("button:not(:disabled)")];
      const index = items.indexOf(document.activeElement);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
              items.length;
      items[next]?.focus();
    }
    return;
  }
  const editable = event.target.matches(
    "input,textarea,select,[contenteditable]",
  );
  if (
    !platform.desktop &&
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "o"
  ) {
    event.preventDefault();
    requestOpenFiles();
  }
  if (
    !platform.desktop &&
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "s"
  ) {
    event.preventDefault();
    saveProject(event.shiftKey);
  }
  if (
    (event.metaKey || event.ctrlKey) &&
    !platform.desktop &&
    event.key.toLowerCase() === "f" &&
    !document.activeElement?.closest("dialog[open]")
  ) {
    event.preventDefault();
    $("#sequence-search").focus();
    $("#sequence-search").select();
  }
  if (
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === "z" &&
    !editable &&
    !document.activeElement?.closest("dialog[open]")
  ) {
    event.preventDefault();
    undo(event.shiftKey);
  }
  if (event.key === "Enter" && event.target.id === "sequence-search")
    jumpMatch(event.shiftKey ? -1 : 1);
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target.matches("[data-feature],[data-primer],[data-close-document]")
  ) {
    event.preventDefault();
    const node = event.target;
    if (node instanceof SVGElement) {
      // WebKit SVG groups need a dispatched event. Restore keyboard focus
      // after selection replaces the map, including for repeated labels.
      const index = node.dataset.guide;
      node.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
      if (index != null)
        document.querySelector('#plasmid-map [data-guide="'+CSS.escape(index)+'"]')?.focus({preventScroll:true});
      else if (node.matches(".compact-feature"))
        document.querySelector('#plasmid-map .compact-feature[data-feature="'+CSS.escape(node.dataset.feature)+'"]')?.focus({preventScroll:true});
    } else node.click();
  }
});
$("#open-file").addEventListener("click", () => requestOpenFiles());
$("#save-project-button").addEventListener("click", () => saveProject());
$("#file-input").addEventListener("change", async (event) => {
  await openFiles(event.target.files, event.target.dataset.copy === "true");
  delete event.target.dataset.copy;
  event.target.value = "";
});
$("#sequence-search").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(updateSearch, 180);
});
$("#next-match").addEventListener("click", () => jumpMatch(1));
$("#previous-match").addEventListener("click", () => jumpMatch(-1));
$("#go-to").addEventListener("click", goToModal);
$("#undo-button").addEventListener("click", () => undo());
$("#redo-button").addEventListener("click", () => undo(true));
$("#export-button").addEventListener("click", () => {
  $("#export-menu").hidden = !$("#export-menu").hidden;
  closeAppMenus();
});
function loadExample() {
  const existing = state.documents.find((d) => d.isDefaultExample);
  if (existing) activate(existing.id);
  else addRecords([{ ...defaultExampleRecord(), isDefaultExample: true }]);
}
$("#load-example").addEventListener("click", loadExample);
$("#paste-sequence").addEventListener("click", () =>
  modal(
    "Paste a DNA sequence",
    `<p>Paste IUPAC DNA letters, including ambiguous bases. Whitespace is ignored; unsupported characters are rejected.</p><label for="paste-name">Name</label><input id="paste-name" value="Untitled sequence"><label for="paste-input">Sequence</label><textarea id="paste-input" spellcheck="false" placeholder="ATG…"></textarea><label class="check-label"><input type="checkbox" id="paste-circular">Circular DNA</label><div class="modal-error" id="modal-error"></div>`,
    `<button class="button" data-action="close-modal">Cancel</button><button class="button primary" data-action="paste-import">Open sequence</button>`,
  ),
);
const helpUI = new HelpUI(platform);
const help = () => helpUI.show("getting-started");
$("#help-button").addEventListener("click", help);
$("#about-button").addEventListener("click", () =>
  modal(
    "PlasmidCraft",
    `<p>PlasmidCraft is a desktop workspace for DNA and protein sequence analysis, annotation, and molecular cloning design.</p><p>Prepared by Huiwang Ai at the University of Virginia with ChatGPT Codex. Contact: <a href="mailto:huiwang.ai@virginia.edu">huiwang.ai@virginia.edu</a>.</p><p>Version 0.6.2 · Desktop app. Biology tools process files locally. Optional AI requests and NCBI BLAST submissions send only the context you review and choose to share.</p><p>Current features include maps, annotation libraries, primer design/PCR, Sanger alignment with trace evidence, restriction/overlap/Golden Gate assembly, and protein/ORF analysis. The default example is the supplied pET-21b(+) plasmid.</p>`,
  ),
);
let dragDepth = 0;
document.addEventListener("dragenter", (event) => {
  if (event.dataTransfer?.types.includes("Files")) {
    event.preventDefault();
    dragDepth++;
    $("#drop-overlay").hidden = false;
  }
});
document.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) $("#drop-overlay").hidden = true;
});
document.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
document.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  $("#drop-overlay").hidden = true;
  if (event.dataTransfer?.files.length) openFiles(event.dataTransfer.files);
});
window.addEventListener("beforeunload", (event) => {
  if (
    !platform.desktop &&
    (state.documents.some(isDirty) ||
      allBenches().some(b => b.dirtyDesign) ||
      workbench.librariesUnsaved ||
      codonUI.unsaved)
  ) {
    event.preventDefault();
    event.returnValue = "";
  }
});
$("#modal").addEventListener("close", () => {
  codonUI.cancel();
  sequenceToolContext = null;
  annotationContext = null;
});
$("#modal").addEventListener(
  "click",
  (event) => {
    const dialog = $("#modal"),
      button = event.target.closest("button");
    if (
      !button ||
      button.dataset.action === "close-modal" ||
      !dialog.dataset.documentId ||
      dialog.dataset.documentId === active()?.id
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const message =
      "The source document changed. Return to the source document tab to use this tool, or close it and reopen for the current document.";
    const error = $("#modal-error");
    if (error) error.textContent = message;
    else toast(message, true);
  },
  true,
);
// Only empty space starts a pan. Clickable map items and selections keep their own interactions.
$("#main-panel").addEventListener("pointerdown",event => {
  const canvas=event.target.closest(".map-canvas.magnified");
  if (!canvas || event.button!==0 || event.pointerType==="touch" ||
    event.target.closest("[data-feature],[data-primer],[data-rename-plasmid],button,input,[data-enzyme]")) return;
  const box=canvas.getBoundingClientRect();
  if (event.clientX-box.left>=canvas.clientWidth || event.clientY-box.top>=canvas.clientHeight) return;
  const {pointerId,clientX,clientY}=event, {scrollLeft,scrollTop}=canvas;
  canvas.setPointerCapture(pointerId);
  canvas.classList.add("panning");
  canvas.onpointermove=e=>{
    if (e.pointerId!==pointerId) return;
    canvas.scrollLeft=scrollLeft + clientX-e.clientX;
    canvas.scrollTop=scrollTop + clientY-e.clientY;
  };
  canvas.onlostpointercapture=()=>{
    canvas.classList.remove("panning");
    canvas.onpointermove=canvas.onlostpointercapture=null;
  };
  event.preventDefault();
});
let sequenceResizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(sequenceResizeFrame);
  sequenceResizeFrame = requestAnimationFrame(() => {
    if (
      state.view !== "sequence" ||
      !sequenceScroller ||
      sequenceModel?.rowBases === fittedSequenceLineLength()
    )
      return;
    const focused = document.activeElement?.id === "sequence-editor";
    state.sequenceTarget = sequenceScroller.anchor();
    sequenceReflow = true;
    renderMain();
    if (focused) $("#sequence-editor")?.focus({ preventScroll: true });
  });
}).observe($("#main-panel"));
function collectRecovery() {
  // An unchanged reference/query may still be essential to a draft. Include just
  // the documents the dirty tools depend on. Ordinary open files stay out.
  const required = new Set();
  for (const doc of state.documents) {
    if (isDirty(doc)) required.add(doc.id);
    for (const b of workspaces.get(doc.id)?.benches || []) {
      if (!b.formTouched && !b.assembly.prepared.length && !b.cloning.parts.length) continue;
      required.add(doc.id);
      for (const id of toolDependencies(b)) required.add(id);
    }
  }
  const docs = state.documents.filter(doc => required.has(doc.id));
  const proteins = codonUI.documents.filter(d => d.unsaved);
  if (!docs.length && !proteins.length) return null;
  const keys = docs.map(d => [d.id, d.annotationChanges, d.savedRevision, d.sourceFile]);
  const signature = JSON.stringify([keys, proteins.map(p => p.id), recoveryRevision]);
  return {signature, snapshot() {
    const records = docs.map(d => {
      commitHistory(d);
      const w = workspaces.get(d.id);
      const view = portableView(d === active() ? state : views.lookup(d.id), d.sequence.length);
      const scroll = d === active() && $("#sequence-editor") ? $("#sequence-editor").scrollTop : sequenceScrollPositions.get(d);
      const pages = [...toolPages.values(),...[...hiddenTools.values()].map(p=>({...p,hidden:true}))];
      const sessions = (w?.benches || []).map(b => packTool(b,
        pages.filter(page => page.bench === b).map(page => page.key === $("#main-panel").dataset.tool ?
          {...page, scrollTop:$("#main-panel").scrollTop} : page)));
      return { id: d.id, hasFile:!!d.projectPath, project: serializeProject(d), view, scroll, sessions, current: w?.benches.indexOf(w.current) || 0 };
    });
    return {records, active: state.active, proteins: proteins.map(serializeProteinDocument)};
  }};
}
async function recoverSession(entry) {
  const parsed = entry.records.map(r => {
    const record = parseProject(r.project);
    if (r.hasFile) delete record.documentUid;
    record.sourceFile = record.name + " (recovered)";
    record.sourceFormat = "Derived DNA";
    return record;
  });
  const proteins = entry.proteins.map(text => parseProteinFile(text,"recovered.pcprotein")[0]);
  addRecords(parsed, { activateFirst:false });
  const ids = new Map(entry.records.map((r,i) => [r.id, parsed[i].id]));
  let warnings = 0;
  for (const [i, doc] of parsed.entries()) {
    const saved = entry.records[i];
    const w = workspaceFor(doc.id);
    const clean = portableView(saved.view, doc.sequence.length);
    if (clean.view === "trace" && !doc.trace) clean.view = "map";
    if (clean.selection?.featureId && !doc.features.some(f => f.id === clean.selection.featureId))
      delete clean.selection;
    views.seed(doc.id, clean, doc.annotationChanges);
    if (Number.isFinite(saved.scroll)) sequenceScrollPositions.set(doc, saved.scroll);
    for (const [j, session] of (saved.sessions || []).entries()) {
      const b = j === 0 ? w.primary : createWorkbench(workbenchApi, sharedBench);
      if (j) w.benches.push(b);
      try {
        const pages = await unpackTool(b, session, ids);
        for (const page of pages) {
          const key = toolPages.has(page.view) || hiddenTools.has(page.view) ? page.view + "-" + makeUuid() : page.view;
          const label = page.view === "assembly" && session.draft ? b.cloning.name : "Recovered " + page.view;
          const destination = page.hidden === true ? hiddenTools : toolPages;
          destination.set(key, {key, view:page.view, documentId:doc.id, bench:b, label, scrollTop: Number(page.scroll) || 0});
          if (!w.byView.has(page.view) || saved.current === j) w.byView.set(page.view,b);
        }
      } catch (err) { warnings++; console.warn("Could not restore draft", err.message); }
    }
    w.current = w.benches[saved.current] || w.primary;
  }
  for (const p of proteins) {
    p.id = "protein-" + codonUI.nextId++;
    p.unsaved = true;
    codonUI.documents.push(p);
    codonUI.current = p.id;
  }
  if (parsed.length) activate(ids.get(entry.active) || parsed[0].id);
  else if (proteins.length) codonUI.showProtein();
  recoveryRevision++;
  if (!warnings && await recovery.checkpoint(true)) await removeSession(entry.id);
  toast(warnings ? "Some drafts could not be restored. The previous snapshot has been kept." :
    "Recovered " + (parsed.length + proteins.length) + " documents as unsaved copies. Review and save each copy.", !!warnings);
}
async function reviewRecovery(startup = false) {
  if (deciding()) return;
  try {
    const entries = await recovery.previous();
    if (!entries.length) {
      if (startup) return;
      const choice = await choose({title:"Workspace recovery",
        message: recovery.enabled ? "No earlier sessions need recovery. Unsaved changes are backed up locally while you work." :
        "Automatic recovery is off. You can enable it in View → Display and Recovery.",
        actions: [["ok","Done"], ...(recovery.enabled ? [["now","Back up now","primary"]] : [])]});
      if (choice === "now" && await recovery.checkpoint(true))
        toast(recovery.existing ? "Saved a local recovery snapshot." : "No unsaved documents or drafts to back up.");
      return;
    }
    for (const [index, summary] of entries.entries()) {
      const entry = await readSession(summary.id);
      if (!entry || entry.time !== summary.time) continue;
      const items = (Array.isArray(entry.records) ? entry.records : []).map(saved => {
        try { return parseProject(saved.project).name; } catch { return "Unreadable document"; }
      });
      if (entry.proteins?.length) items.push(entry.proteins.length + " protein documents");
      const choice = await choose({
        title:"Recover workspace?",
        message:"Snapshot from " + new Date(entry.time).toLocaleString() +
          ". Recovery opens unsaved copies. Original files stay untouched.",
        items,
        actions:[["delete","Discard snapshot","danger"],["cancel","Later"],
          ...(index + 1 < entries.length ? [["next","Next snapshot"]] : []),
          ["restore","Recover","primary"]]
      });
      if (choice === "next") continue;
      if (choice === "restore") { await recoverSession(entry); return; }
      if (choice === "delete") {
        const confirm = await choose({title:"Discard this snapshot?", message:"Only the selected recovery copy will be removed.",
          actions:[["discard","Discard","danger"],["cancel","Cancel","primary"]]});
        if (confirm === "discard") await removeSession(entry.id);
        else return;
      } else return;
    }
  } catch (error) {
    toast("Recovery unavailable. " + (error.message || error), true);
  }
}
let recoveryRevision = 0;
function startRecovery() {
  const badge = $("#recovery-status");
  recovery = new Recovery({
    collect: collectRecovery,
    status(time) {
      badge.hidden = !time;
      badge.classList.remove("failed");
      badge.textContent = time ? "Backed up locally" : "";
      badge.title = time ? "Recovery copy updated " + new Date(time).toLocaleTimeString() + ". Save to keep your work." : "";
    },
    error(err) {
      if (badge.classList.contains("failed")) return;
      badge.hidden = false;
      badge.classList.add("failed");
      badge.textContent = "Recovery paused";
      toast("Recovery could not save a copy. Save your work manually. " + err.message, true);
    }
  });
  let enabled = true;
  try { enabled = localStorage.getItem("pcraft.recovery") !== "off"; } catch {}
  recovery.start(enabled);
  for (const event of ["input","change","click"]) document.addEventListener(event, ev => {
    if (ev.target.closest("#ai-panel, #ai-settings-dialog")) return;
    recoveryRevision++;
    recovery.schedule();
  }, true);
  document.addEventListener("change",event=>{
    if (event.target.closest(".wf-pane")) {workbench.formTouched = true;recovery.schedule();}
  },true);
  if (platform.desktop) reviewRecovery(true);
}

const settings = displayPreferences({platform,toast,modal,recovery:()=>recovery});
document.addEventListener("keydown",event=>{
  if (event.defaultPrevented || event.isComposing || deciding() || $("#workspace-palette")) return;
  const shortcut = (event.metaKey || event.ctrlKey) && !event.altKey;
  const typing = event.target.closest("input,textarea,select,[contenteditable],dialog");
  const key = event.key.toLowerCase();
  if (shortcut && key === "k") runCommand("workspace-search");
  else if (shortcut && ["-","+","=","0"].includes(key)) settings.adjust(key === "-" ? -1 : key === "0" ? 0 : 1);
  else if (event.ctrlKey && key === "tab" && state.documents.length && !event.target.closest("dialog")) {
    const i = state.documents.indexOf(active()), n = state.documents.length;
    activate(state.documents[(i + n + (event.shiftKey ? -1 : 1)) % n].id);
  } else if (!typing && event.altKey && ["arrowleft","arrowright"].includes(key)) visit(key === "arrowleft" ? "back" : "forward");
  else if (!typing && key === "escape" && ["history","changes"].includes(state.view) && !$(".app-menu-trigger[aria-expanded=true]")) setView(state.reviewReturn || "map");
  else if (key === "escape" && state.tightOpen && $("#tight-choices") && !event.target.closest("#tight-choices") &&
    !typing && !$(".app-menu-trigger[aria-expanded=true],dialog[open],.context-menu:not([hidden])")) {
    state.tightOpen = false;
    redrawTightMap("#tight-choose");
  }
  else if (key === "escape" && !typing && !event.target.closest("#tight-choices") && document.body.classList.contains("editor-focus")
    && !$(".app-menu-trigger[aria-expanded=true],dialog[open],.context-menu:not([hidden])")) focusEditor(false);
  else if (event.target.closest("#document-tabs, #view-tabs") && ["arrowright","arrowleft","home","end"].includes(key)) {
    const bar = event.target.closest("#document-tabs, #view-tabs");
    const list = [...bar.querySelectorAll("button:not([hidden])")];
    const i = list.indexOf(event.target.closest("button"));
    const next = list[key === "home" ? 0 : key === "end" ? list.length-1 : (i + list.length + (key === "arrowleft" ? -1 : 1)) % list.length];
    next.click();
    bar.querySelector("button.active")?.focus();
  } else return;
  event.preventDefault();
  event.stopPropagation();
},true);
window.addEventListener("reset-workspace-layout",()=>{
  if (["features","enzymes"].includes(state.view)) renderMain();
});
mountToolMenus();
hydrateIcons();
startRecovery();
loadExample();
if (platform.desktop) {
  $("#runtime-label").textContent = "Desktop app";
  $("#runtime-label").after($("#version-label"));
}
if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
  for (const label of document.querySelectorAll("[data-shortcut]"))
    label.textContent = `Ctrl+${label.dataset.shortcut}`;
}
platform
  .install({
    hasUnsavedChanges: () =>
      state.documents.some(isDirty) ||
      allBenches().some(b => b.dirtyDesign) ||
      workbench.librariesUnsaved ||
      codonUI.unsaved,
    beforeClose: async () => {
      if (!await confirmClose()) return false;
      await aiUI.chats.archive.queue;
      try { await recovery?.clear(true); }
      catch {
        return await choose({
          title:"Could not remove the local recovery copy",
          message:"An older snapshot may remain on this computer and appear again at startup.",
          actions:[["quit","Quit anyway","danger"],["cancel","Keep editing","primary"]]
        }) === "quit";
      }
      return true;
    },
    onCloseFailure: () => recovery?.resume(),
    onError: (error) => toast(error.message || String(error), true),
    onMenu: runCommand,
    onFiles: openFiles,
  })
  .catch((error) => toast(error.message || String(error), true));

// Rename the editable document; disk filenames change only through Save As.
const nameHeading = document.querySelector('#document-name');
nameHeading.tabIndex = 0;
nameHeading.title = 'Click to rename plasmid';
nameHeading.setAttribute('role','button');
function renamePlasmid(anchor = null) {
  const doc = active();
  if (!doc || document.querySelector('[data-plasmid-name-editor]')) return;
  anchor = anchor instanceof Element ? anchor : null;
  const field = document.createElement('input');
  field.className = 'inline-input';
  field.dataset.plasmidNameEditor = 'true';
  field.value = doc.name;
  field.setAttribute('aria-label', 'Plasmid name');
  if (anchor) {
    const box = anchor.getBoundingClientRect();
    const label = anchor.closest('svg')?.querySelector('text[data-rename-plasmid]');
    const matrix = label?.getScreenCTM();
    const point = label && matrix ? new DOMPoint(label.x.baseVal.getItem(0).value, label.y.baseVal.getItem(0).value).matrixTransform(matrix) : null;
    const centerX = point?.x ?? box.left + box.width / 2;
    const width = Math.min(innerWidth - 16, Math.max(180, Math.min(320, box.width)));
    field.classList.add('map-name-editor');
    field.style.width = width + 'px';
    field.style.left = Math.max(8, Math.min(innerWidth - width - 8, centerX - width / 2)) + 'px';
    field.style.top = Math.max(8, Math.min(innerHeight - 44, box.top + box.height / 2 - 18)) + 'px';
    document.body.append(field);
  } else nameHeading.replaceChildren(field);
  let finished = false;
  const finish = save => {
    if (finished) return;
    finished = true;
    const name = field.value.trim();
    field.remove();
    if (save && name && name !== doc.name) {
      snapshot(doc, 'Rename plasmid');
      doc.name = name;
      render();
    } else if (!anchor) {
      // Leaving an unchanged name must not redraw the workspace and close the
      // menu or tool that the user clicked next.
      nameHeading.textContent = doc.name;
    }
  };
  field.addEventListener('click', event => event.stopPropagation());
  field.addEventListener('blur', () => finish(true));
  field.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      finish(event.key === 'Enter');
    }
  });
  field.focus({preventScroll:true});
  field.select();
}
nameHeading.addEventListener('click',renamePlasmid);
nameHeading.addEventListener('keydown',e=>{if(e.target===nameHeading && ['Enter',' '].includes(e.key)){e.preventDefault();renamePlasmid();}});

document.addEventListener('click',event=>{if(event.target.closest('[data-rename-plasmid]')){event.preventDefault();event.stopImmediatePropagation();renamePlasmid(event.target.closest('[data-rename-plasmid]'));}},true);
document.addEventListener('keydown',event=>{if(event.target.closest('[data-rename-plasmid]') && ['Enter',' '].includes(event.key)){event.preventDefault();renamePlasmid(event.target.closest('[data-rename-plasmid]'));}});
