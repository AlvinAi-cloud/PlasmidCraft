const storageKey = "pcraft.columns";
let widths = {};
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && !Array.isArray(saved) && typeof saved === "object") widths = saved;
} catch {}
function saveWidths() {
  try { localStorage.setItem(storageKey, JSON.stringify(widths)); } catch {}
}
window.addEventListener("reset-workspace-layout",()=>{widths={};saveWidths();});
const collate = new Intl.Collator(undefined,{sensitivity:"base",numeric:true});
const numeric = text => String(text).replace(/(\d)[,\u202f](?=\d{3})/g,"$1").trim();
const bounded = width => Math.min(900,Math.max(60,Math.round(width)));

export function enhanceTable(table, view, sortState) {
  if (!table?.tHead || !table.tBodies.length) return;
  const header = [...table.tHead.rows[0].cells];
  if (header.length !== 6 || header[0].textContent !== (view === "features" ? "Select" : "Map")) return;
  table.classList.add("workspace-table");
  table.parentElement.classList.add("workspace-table-scroll");
  const columns = document.createElement("colgroup");
  const body = table.tBodies[0], rows = [...body.rows];
  header.forEach(()=>columns.append(document.createElement("col")));
  table.prepend(columns);
  function size() {
    const preset = widths[view];
    const resized = Array.isArray(preset) && preset.length === header.length && preset.every(Number.isFinite);
    table.classList.toggle("resized",resized);
    table.style.width = resized ? Math.round(preset.map(bounded).reduce((a,b)=>a+b))+"px" : "";
    [...columns.children].forEach((el,i)=>el.style.width = resized ? bounded(preset[i]) + "px" : "");
  }
  const sort = () => {
    const current = sortState[view] || {};
    header.forEach((cell,i) => {
      if (cell.querySelector("button")) cell.setAttribute("aria-sort",current.index === i ?
        (current.desc ? "descending" : "ascending") : "none");
    });
    if (!Number.isInteger(current.index)) {body.replaceChildren(...rows);return;}
    const by = rows.map(row=>[row,numeric(row.cells[current.index]?.textContent)]);
    by.sort(([,a],[,b])=>(current.desc ? -1 : 1)*collate.compare(a,b));
    body.replaceChildren(...by.map(pair=>pair[0]));
  };
  header.forEach((cell,index)=>{
    const label = cell.textContent.trim();
    if (index >= (view === "features" ? 1 : 2)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "table-sort";
      button.title = "Sort by " + label + ". Click again to reverse or clear.";
      button.textContent = label;
      button.onclick = () => {
        const current = sortState[view] || {};
        if (current.index !== index) sortState[view] = {index,desc:false};
        else if (!current.desc) current.desc = true;
        else delete sortState[view];
        sort();
      };
      cell.replaceChildren(button);
    }
    const handle = document.createElement("span");
    handle.className = "table-resize";
    handle.tabIndex = 0;
    handle.setAttribute("role","separator");
    handle.setAttribute("aria-orientation","vertical");
    handle.setAttribute("aria-label","Resize " + label + " column");
    handle.setAttribute("aria-valuemin","60");
    handle.setAttribute("aria-valuemax","900");
    handle.title = "Drag or press arrow keys to resize. Double-click to reset.";
    let start;
    function measure() {
      widths[view] = header.map(th=>bounded(th.getBoundingClientRect().width));
      return widths[view][index];
    }
    function adjust(width) {
      widths[view][index] = bounded(width);
      handle.setAttribute("aria-valuenow",String(widths[view][index]));
      size();
    }
    handle.onpointerdown = ev => {
      if (ev.button) return;
      start = {x:ev.clientX, width:measure()};
      handle.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    };
    handle.onpointermove = ev => {
      if (start) adjust(start.width+ev.clientX-start.x);
    };
    handle.onlostpointercapture = () => {start=null;saveWidths();};
    const reset = () => {delete widths[view];size();saveWidths();};
    handle.ondblclick = reset;
    handle.onkeydown = ev => {
      if (!["ArrowLeft","ArrowRight","Home"].includes(ev.key)) return;
      ev.stopPropagation();
      ev.preventDefault();
      if (ev.key === "Home") return reset();
      adjust(measure()+(ev.key === "ArrowRight"?12:-12));
      saveWidths();
    };
    cell.append(handle);
  });
  size();
  if (sortState[view]) sort();
  header.forEach(cell=>cell.querySelector(".table-resize").setAttribute("aria-valuenow",String(Math.round(cell.offsetWidth))));
}

export function inspectorSections(panel, workspace, selection) {
  workspace.collapsed ||= new Set();
  const mode = selection?.featureId ? "feature" : selection?.primerId ? "primer" : selection ? "selection" : "document";
  function section(heading,key,children,label) {
    if (!heading) return;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "inspector-toggle";
    toggle.setAttribute("aria-label",label);
    toggle.dataset.section = key;
    toggle.append(...heading.childNodes);
    heading.append(toggle);
    function apply() {
      const collapsed = workspace.collapsed.has(key);
      toggle.setAttribute("aria-expanded",String(!collapsed));
      children.forEach(el=>{el.hidden = collapsed;});
      toggle.title = (collapsed ? "Expand " : "Collapse ") + label.toLowerCase();
    }
    toggle.onclick = () => {
      if (workspace.collapsed.has(key)) workspace.collapsed.delete(key);
      else workspace.collapsed.add(key);
      apply();
    };
    apply();
  }
  const top = panel.querySelector(":scope > .panel-heading");
  top?.querySelector(".muted")?.remove();
  section(top,mode,[...panel.children].filter(el=>el !== top && !el.matches(".inspector-section,.notice")), "Inspector details");
  const group = panel.querySelector(".inspector-section");
  if (group) section(group.querySelector(".panel-heading"),"annotations",
    [...group.children].filter(el=>!el.matches(".panel-heading")), "Annotations");
  const details = panel.querySelector(".inspector-provenance");
  if (details) {
    details.open = !!workspace.provenance;
    details.ontoggle = ()=>workspace.provenance = details.open;
  }
}
