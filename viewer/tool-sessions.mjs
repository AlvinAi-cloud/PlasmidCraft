import { formState, restoreForm } from "./recovery.mjs";

const forms = ["design","pcr","primerDraft","conditions","assembly","cloning","alignment","whole","readAssembly","libraryDraft"];
const modes = {
  primerMode: ["list","design","pcr"], primerPurpose: ["pcr","mutagenesis"],
  assemblyMode: ["prepare","design"], alignmentMode: ["reads","plasmids","consensus"],
};
export const toolViews = ["alignment","primers","assembly","library","translation"];

export function toolDependencies(bench) {
  const ids = [bench.whole.queryId, ...bench.alignment.selected, ...bench.readAssembly.selected];
  if (bench.assembly.prepared.length || bench.formTouched)
    ids.push(bench.assembly.sourceId, bench.cloning.sourceId);
  return ids.filter(Boolean);
}

export function packTool(bench, pages) {
  const values = {};
  for (const key of forms) values[key] = formState(bench[key]);
  const modesSaved = Object.fromEntries(Object.keys(modes).map(k => [k, bench[k]]));
  return {
    formTouched: !!bench.formTouched,
    pages: pages.map(p => ({view:p.view, hidden:p.hidden === true, scroll:p.scrollTop || 0})),
    modes: modesSaved,
    values,
    draft: bench.cloning.parts.length ? bench.getDraft() : null,
    changed: bench.dirtyDesign,
    query: bench.whole.queryId, readIds: [...bench.alignment.selected],
    selected: [...bench.readAssembly.selected],
    sources: [bench.assembly.sourceId, bench.cloning.sourceId],
    prepared: bench.assembly.prepared.length,
  };
}
export async function unpackTool(bench, value, ids) {
  bench.formTouched = !!(value.formTouched || value.draft || value.prepared ||
    (value.formTouched === undefined && value.pages?.length));
  for (const [k, options] of Object.entries(modes))
    if (options.includes(value.modes?.[k])) bench[k] = value.modes[k];
  for (const key of forms) restoreForm(bench[key], value.values?.[key]);
  const map = (keys) => new Set((keys || []).map(id => ids.get(id)).filter(Boolean));
  bench.alignment.selected = map(value.readIds);
  bench.readAssembly.selected = map(value.selected);
  bench.whole.queryId = ids.get(value.query) || "";
  bench.assembly.sourceId = ids.get(value.sources?.[0]) || "";
  bench.cloning.sourceId = ids.get(value.sources?.[1]) || "";
  if (value.draft) {
    await bench.importCloningDraft(JSON.stringify(value.draft), false);
    if (value.changed) bench.savedDesign = "";
  }
  if (value.prepared)
    bench.error = "Settings recovered. Reopen any missing sources and rebuild prepared fragments before continuing.";
  return (value.pages || []).filter(p => toolViews.includes(p.view));
}
