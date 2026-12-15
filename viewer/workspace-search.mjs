// Search the already-open workspace. No file indexing and no network requests.
export const searchable = value => String(value).normalize("NFKD").toLocaleLowerCase()
  .replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function matchItems(items, query, limit=60) {
  const key = searchable(query), words = key.split(" ");
  if (!key) return items.slice(0,limit);
  const groups = [[],[],[],[]];
  for (const x of items) {
    const name = x.normalName ?? searchable(x.title);
    const haystack = x.keyword ?? searchable([x.type,x.title,x.detail].join(" "));
    if (!words.every(w => haystack.includes(w))) continue;
    const rank = name === key ? 0 : name.startsWith(key) ? 1 : name.includes(key) ? 2 : 3;
    if (groups[rank].length < limit) groups[rank].push(x);
  }
  return groups.flat().slice(0,limit);
}
export function showWorkspaceSearch({documents,active,pages,returnToToolPage,activate,selectFeature,selectPrimer,runCommand,setView,icon,escape:e}) {
  const open = document.getElementById("workspace-palette");
  if (open) { open.querySelector("input").focus(); return; }
  const dialog = document.createElement("dialog");
  dialog.id = "workspace-palette";
  dialog.setAttribute("aria-label","Search workspace and commands");
  dialog.innerHTML = '<div class="palette-input">' + icon("search") +
    '<input id="workspace-query" role="combobox" aria-controls="workspace-results" aria-expanded="true" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Find a file, annotation, primer or command…" aria-label="Search workspace" autofocus><button type="button" aria-label="Close search">Esc</button></div>' +
    '<div id="workspace-results" role="listbox" aria-label="Results"></div>' +
    '<footer><span id="workspace-count" role="status"></span><span>↑ ↓ Navigate &nbsp; ↵ Open</span></footer>';
  const items = [];
  function add(type, title, detail, glyph, run) {
    items.push({type,title,detail,glyph,run,normalName:searchable(title),keyword:searchable([type,title,detail].join(" "))});
  }
  for (const doc of documents)
    add("Document",doc.name,(doc.sourceFile || "") + (doc === active() ? " · current" : ""), "file",()=>activate(doc.id));
  for (const page of pages) {
    const doc = documents.find(d => d.id === page.documentId);
    if (doc) add("Tool",page.label,page.bench.cloning?.name && page.view === "assembly" ?
      page.bench.cloning.name + " · " + doc.name : doc.name,"tools",()=>returnToToolPage(page.key));
  }
  const commands = new Set(["workspace-search"]);
  function addCommand(command,label,menu) {
    if (commands.has(command)) return;
    commands.add(command);
    add("Command",label,menu,"arrow",()=>runCommand(command));
  }
  for (const view of document.querySelectorAll("#view-tabs [data-view]:not([hidden])")) {
    const clone = view.cloneNode(true);
    clone.querySelector(".count")?.remove();
    const label = clone.textContent.trim().replace(/\s+/g," ");
    add("View",label,"Current document","panel",()=>setView(view.dataset.view));
  }
  for (const el of document.querySelectorAll(".application-menus [data-command], .tool-launcher-menu [data-command]")) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll("small,kbd").forEach(x=>x.remove());
    const label = clone.textContent.trim().replace(/\s+/g," ");
    addCommand(el.dataset.command,label,el.closest(".app-menu")?.querySelector(".app-menu-trigger")?.textContent.trim() || "Tools");
  }
  for (const doc of [active(), ...documents.filter(x => x !== active())].filter(Boolean)) {
    const inspect = fn => {
      if (active() !== doc) activate(doc.id);
      if (!["map","sequence"].includes(document.querySelector("#main-panel").dataset.view)) setView("map");
      fn();
    };
    for (const feature of doc.features) if (feature.type !== "source")
      add("Annotation",feature.name,doc.name + " · " + feature.type,"tag",()=>inspect(()=>selectFeature(feature.id)));
    for (const primer of doc.primers)
      add("Primer",primer.name,doc.name,"primer",()=>inspect(()=>selectPrimer(primer.id)));
  }
  const input = dialog.querySelector("input"), list = dialog.querySelector("#workspace-results");
  let index = -1, found = [], closed = false;
  function close(item) {
    if (closed) return;
    closed = true;
    dialog.close();
    dialog.remove();
    item?.run();
  }
  function highlight(next) {
    if (!found.length) return;
    list.children[index]?.setAttribute("aria-selected","false");
    index = (next + found.length) % found.length;
    list.children[index].setAttribute("aria-selected","true");
    input.setAttribute("aria-activedescendant",list.children[index].id);
    list.children[index].scrollIntoView({block:"nearest"});
  }
  function draw() {
    found = matchItems(items,input.value);
    index = -1;
    list.innerHTML = found.map((it,i) => '<div role="option" id="ws-option-' + i + '" data-index="' + i + '" aria-selected="false">' +
      icon(it.glyph) + '<div><strong>' + e(it.title) + '</strong><small>' + e(it.detail) + '</small></div><span>' + it.type + '</span></div>').join("") ||
        '<p>No matches. Try a shorter name or search for a menu command.</p>';
    dialog.querySelector("#workspace-count").textContent = found.length === 60 ? "First 60 matches" :
      found.length + (found.length === 1 ? " match" : " matches");
    input.removeAttribute("aria-activedescendant");
    list.scrollTop = 0;
    highlight(0);
  }
  input.oninput = draw;
  dialog.addEventListener("keydown",ev=>{
    ev.stopPropagation();
    if (ev.isComposing) return;
    if (ev.key === "Escape") {ev.preventDefault();close();}
    else if (ev.key === "Enter" && ev.target === input) {
      ev.preventDefault();
      if (found[index]) close(found[index]);
    } else if (["ArrowUp","ArrowDown"].includes(ev.key)) {
      ev.preventDefault(); highlight(index + (ev.key === "ArrowUp" ? -1 : 1));
    }
  });
  list.onclick = ev => {
    const item = ev.target.closest("[data-index]");
    if (item) close(found[Number(item.dataset.index)]);
  };
  dialog.querySelector("button").onclick = () => close();
  dialog.onclose = () => close();
  dialog.addEventListener("click",ev=>{
    ev.stopPropagation();
    if (ev.target === dialog) close();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  draw();
  input.focus();
}
