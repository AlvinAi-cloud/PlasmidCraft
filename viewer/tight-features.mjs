import { displayLocation } from "./core.mjs";
import { compactMapLayout, displayedColor, mappedFeatures } from "./compact-map.mjs";

// The project stores visibility by feature ID, separately from annotations.
export function tightMapView(doc, state) {
  const features = mappedFeatures(doc);
  const visible = features.filter(f => !state.tightHidden.has(f.id));
  const layout = compactMapLayout(visible, doc.sequence.length);
  const crowded = new Set(layout.items.filter(it => it.labelCenter === null).map(it => it.feature.id));
  return {features, visible, crowded, layout};
}

export function tightControls(view, state, icon) {
  const {features, visible, crowded} = view;
  const count = state.showFeatures ? visible.length : 0;
  const warning = crowded.size && state.showFeatures
    ? '<span class="tight-warning" title="Some feature names need more room">'+crowded.size+' unlabeled</span>' : '';
  return '<button type="button" id="tight-choose" aria-controls="tight-choices" aria-expanded="'+state.tightOpen+'">'+
    icon("sequence")+'Choose features <span id="tight-count">'+count+'/'+features.length+'</span></button>'+warning;
}

export function tightPanel(view, state, icon, escape) {
  const {features,visible,crowded} = view;
  const rows = state.tightOpen ? features.map((feature,index) => {
    const name = feature.name || "Unnamed", location = displayLocation(feature);
    const mark = crowded.has(feature.id) ? '<small class="tight-no-label">No label</small>' : '';
    return '<label class="tight-row" title="'+escape(name+' · '+feature.type+' · '+location)+'">'+
      '<input type="checkbox" data-tight-index="'+index+'" '+(state.tightHidden.has(feature.id)?"":"checked")+'>'+
      '<i style="background:'+displayedColor(feature)+'"></i><span><strong>'+escape(name)+'</strong>'+
      '<small>'+escape(feature.type+' · '+location)+'</small></span>'+mark+'</label>';
  }).join("") : "";
  return '<aside id="tight-choices" aria-label="Tight map features" '+(state.tightOpen?'':'hidden')+'>'+
    '<div class="tight-heading"><strong>Features on map</strong>'+
    '<button id="tight-close" title="Close list (Esc)" aria-label="Close feature list">'+icon("close")+'</button></div>'+
    '<label class="tight-filter">'+icon("search")+
    '<input type="search" id="tight-query" aria-label="Filter map features" title="Filter by name, type or position" placeholder="Search features" value="'+escape(state.tightQuery)+'"></label>'+
    '<div class="tight-actions"><button id="tight-all">Show all</button><button id="tight-none">Hide all</button>'+
    '<span id="tight-summary" role="status">'+visible.length+' of '+features.length+'</span></div>'+
    '<div class="tight-rows">'+rows+'<p class="tight-empty" hidden>'+(features.length?'No matching features':'No mapped features')+'</p></div>'+
    (!state.showFeatures ? '<div class="tight-footer"><button id="tight-enable">Turn on Features</button></div>'
      : crowded.size ? '<div class="tight-footer"><span>'+crowded.size+' without labels</span>'+
      '<button id="tight-fit" title="Hide the features with no room for a label">Hide unlabeled</button></div>'
      : '<div class="tight-footer">Save as .pcraft to keep these choices.</div>')+
    '</aside>';
}

// Interaction is local to this rendered map. Preserve the filter, keyboard
// focus, scroll position and map center while users check several rows.
export function mountTightChoices(panel, view, state, redraw) {
  const choose = panel.querySelector("#tight-choose");
  const choices = panel.querySelector("#tight-choices");
  choose.onclick = () => {
    state.tightOpen = !state.tightOpen;
    redraw(state.tightOpen ? "#tight-query" : "#tight-choose");
  };
  if (!state.tightOpen) return;
  const rowList = choices.querySelector(".tight-rows");
  const rows = [...rowList.querySelectorAll(".tight-row")];
  const filter = choices.querySelector("#tight-query");
  const all = choices.querySelector("#tight-all"), none = choices.querySelector("#tight-none");
  const summary = choices.querySelector("#tight-summary");
  const {features, crowded} = view;
  let matching;
  const texts = rows.map(row=>row.title.toLowerCase().replaceAll(",",""));
  function search() {
    state.tightQuery = filter.value;
    const query = filter.value.trim().toLowerCase().replaceAll(",","");
    matching = [];
    let count = 0;
    rows.forEach((row,i)=>{
      row.hidden = !texts[i].includes(query);
      if (!row.hidden) {
        matching.push(features[i]);
        if (!state.tightHidden.has(features[i].id)) count++;
      }
    });
    summary.textContent = count+" of "+matching.length;
    all.textContent = query ? "Show matches" : "Show all";
    none.textContent = query ? "Hide matches" : "Hide all";
    all.disabled = !matching.length || (state.showFeatures && count === matching.length);
    none.disabled = !count;
    rowList.querySelector(".tight-empty").hidden = matching.length>0;
    // Bulk visibility changes while filtering must only affect search matches.
    const hideUnlabeled = choices.querySelector("#tight-fit");
    if (hideUnlabeled) hideUnlabeled.parentElement.hidden = !!query;
  }
  filter.oninput = search;
  search();
  const close = () => { state.tightOpen=false; redraw("#tight-choose"); };
  choices.querySelector("#tight-close").onclick = close;
  choices.onkeydown = ev => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    if (filter.value) { filter.value=""; search(); filter.focus(); }
    else close();
  };
  function update(items, show, focus) {
    for (const f of items) {
      if (show) state.tightHidden.delete(f.id);
      else state.tightHidden.add(f.id);
    }
    if (show) state.showFeatures = true;
    redraw(focus);
  }
  all.onclick = () => update(matching, true, "#tight-none");
  none.onclick = () => update(matching, false, "#tight-all");
  const fit = choices.querySelector("#tight-fit");
  if (fit) fit.onclick = () => update(features.filter(f=>crowded.has(f.id)),false,"#tight-query");
  const enable = choices.querySelector("#tight-enable");
  if (enable) enable.onclick = () => update([],true,"#tight-query");
  choices.onchange = event => {
    const box = event.target;
    if (!box.matches("[data-tight-index]")) return;
    event.stopPropagation();
    const i = Number(box.dataset.tightIndex);
    update([features[i]],box.checked,'[data-tight-index="'+i+'"]');
  };
  // Lift only a temporary outline, so a nested feature can be located even
  // when another arrow occupies exactly the same part of the ring.
  const svg = panel.querySelector("#plasmid-map");
  const arcs = new Map([...svg.querySelectorAll(".compact-feature")].map(g=>[g.dataset.feature,g]));
  const labels = new Map([...svg.querySelectorAll(".compact-feature-label")].map(g=>[g.dataset.feature,g]));
  let mark, name, active;
  const highlight = event => {
    const row = event?.target.closest(".tight-row");
    const key = row ? features[Number(row.querySelector("input").dataset.tightIndex)]?.id : undefined;
    if (key === active) return;
    active = key;
    mark?.remove();
    name?.classList.remove("tight-highlight");
    const group = arcs.get(key);
    if (!group) return;
    mark = document.createElementNS(svg.namespaceURI,"g");
    mark.setAttribute("class","tight-outline");
    mark.setAttribute("aria-hidden","true");
    for (const path of group.querySelectorAll(".feature-arc")) {
      const outline = document.createElementNS(svg.namespaceURI,"path");
      outline.setAttribute("d",path.getAttribute("d"));
      mark.append(outline);
    }
    group.parentNode.append(mark);
    name = labels.get(key);
    name?.classList.add("tight-highlight");
  };
  rowList.onpointerover = rowList.onfocusin = highlight;
  rowList.onpointerleave = rowList.onfocusout = () => highlight();
}
