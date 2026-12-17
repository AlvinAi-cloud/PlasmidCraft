// Render a fresh, selection-free figure. The screen zoom and unconfirmed previews
// are intentionally left outside the export.
export function cleanFigure(source, {transparent=false, title=true, width=null} = {}) {
  const xml = new DOMParser().parseFromString(source, "image/svg+xml");
  if (xml.querySelector("parsererror")) throw new Error("The map could not be rendered as SVG.");
  const root = xml.documentElement;
  const [, , w, h] = root.getAttribute("viewBox").split(/\s+/).map(Number);
  if (!w || !h) throw new Error("The map has no display size.");
  const px = width || Math.round(w), py = Math.round(px*h/w);
  root.setAttribute("width",String(px));
  root.setAttribute("height",String(py));
  root.removeAttribute("id");
  if (transparent) root.querySelector(":scope > rect[fill='white']")?.remove();
  if (!title) {
    root.querySelectorAll("[data-rename-plasmid],title,desc").forEach(el=>el.remove());
    root.removeAttribute("aria-label");
  }
  root.querySelectorAll("rect[data-rename-plasmid]").forEach(el=>el.remove());
  for (const element of root.querySelectorAll("*")) {
    for (const attr of [...element.attributes]) {
      if (attr.name.startsWith("data-") || ["role","tabindex","pointer-events","aria-pressed"].includes(attr.name))
        element.removeAttribute(attr.name);
    }
  }
  return {body:new XMLSerializer().serializeToString(root), width:px,height:py};
}
export async function rasterFigure({body,width,height}) {
  if (width>8192 || height>8192 || width*height>16_000_000)
    throw new Error("This PNG is too large. Choose a smaller width or export SVG.");
  const url = URL.createObjectURL(new Blob([body],{type:"image/svg+xml;charset=utf-8"}));
  try {
    const image = new Image();
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(new Error("The map could not be rasterized. Export SVG instead."));
      image.src=url;
    });
    const canvas = document.createElement("canvas");
    canvas.width=width;
    canvas.height=height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Cannot allocate a PNG of this size. Try a smaller image.");
    context.drawImage(image,0,0,width,height);
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    if (!blob?.size) throw new Error("No PNG was produced. Choose a smaller width.");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {URL.revokeObjectURL(url);}
}
export function exportFigure({doc,state,modal,active,make,platform,toast}) {
  if (!doc) return toast("Open a document to export its map.");
  const revision = doc.annotationChanges;
  const circular = doc.topology === "circular";
  const option = (key, label, initial) => '<label><input type="checkbox" id="figure-'+key+'" '+(initial ? 'checked':'')+'>'+label+'</label>';
  modal("Export Figure",'<div id="figure-options"><div class="figure-preview"><img id="figure-preview" alt="Preview of exported map"></div>' +
    '<div id="figure-dimensions" role="status"></div><div class="figure-fields">' +
    '<label>Format<select id="figure-format"><option value="svg">SVG · scalable</option><option value="png">PNG · image</option></select></label>' +
    '<label id="figure-size-label" hidden>Width<select id="figure-size"><option>900</option><option selected>1800</option><option>3000</option><option>4200</option></select></label>'+
    (circular?'<label>Labels<select id="figure-layout"><option value="standard">Outside map</option><option value="tight" '+(state.mapStyle==="tight"?"selected":"")+'>On the circle</option></select></label>':'')+
    '</div><div class="figure-checks">'+option("features","Features",state.showFeatures)+
    option("primers","Primers",state.showPrimers)+option("enzymes",state.mapSelectedEnzymesOnly ? "Selected sites":"Enzyme sites",state.showEnzymes)+
    option("lengths","Label details",true)+option("title","Document name",true)+
    option("transparent","Transparent",false)+'</div>'+
    '<div id="figure-lettering" hidden><label><input id="figure-editable" type="checkbox">Keep curved labels as editable text</label>'+
    '<span>Leave off for Word, PowerPoint and Affinity. Vector outlines preserve the lettering.</span></div>'+
    '<p class="analysis-note"><span id="figure-scope"></span>Selections and temporary previews are excluded.</p><div id="modal-error" class="modal-error" role="alert"></div></div>',
    '<button class="button" data-action="close-modal">Cancel</button><button class="button primary" id="figure-save">Export SVG…</button>');
  const dialog = document.getElementById("modal");
  const $ = id => dialog.querySelector("#figure-"+id);
  const root = $("options"), preview=$("preview"), save=$("save");
  const error = message=>{ if (root.isConnected) dialog.querySelector("#modal-error").textContent=message; };
  let figure, format, url;
  function release() {if (url) URL.revokeObjectURL(url); url=null;}
  const observer = new MutationObserver(()=>{
    if (!root.isConnected) {release();observer.disconnect();}
  });
  observer.observe(dialog,{childList:true,subtree:true});
  dialog.addEventListener("close",()=>{release();observer.disconnect();},{once:true});
  function draw() {
    release();
    try {
      const tight = $("layout")?.value === "tight";
      const transparent = $("transparent").checked;
      format = $("format").value;
      const width = format === "png" ? Number($("size").value) : null;
      $("size-label").hidden = format!=="png";
      $("lengths").disabled = tight;
      $("lettering").hidden = !tight || format!=="svg" || !$("features").checked;
      preview.parentElement.classList.toggle("transparent",transparent);
      const svg=make(doc,{exporting:true,tight,features:$("features").checked,primers:$("primers").checked,
        outlineLabels:format==="png" || !$("editable").checked,
        enzymes:$("enzymes").checked,showLengths:$("lengths").checked});
      $("scope").textContent = "";
      if (tight && $("features").checked) {
        const marks = (svg.match(/class="compact-feature"/g)||[]).length;
        const named = (svg.match(/class="compact-feature-label"/g)||[]).length;
        $("scope").textContent = "Tight map includes "+marks+" feature"+(marks===1?"":"s")+
          (named<marks ? " ("+(marks-named)+" without labels)" : "")+
          ". Use Choose features on the map to change the selection. ";
      }
      figure = cleanFigure(svg,{transparent, title:$("title").checked, width});
      url=URL.createObjectURL(new Blob([figure.body],{type:"image/svg+xml;charset=utf-8"}));
      preview.src=url;
      $("dimensions").textContent=width ? figure.width+" × "+figure.height+" pixels" : "Scalable vector graphic";
      save.textContent = "Export " + format.toUpperCase() + "…";
      save.disabled=false;
      error("");
    } catch(err) {save.disabled=true;error(err.message);}
  }
  root.addEventListener("change",draw);
  save.addEventListener("click",async()=>{
    if (active()!==doc || doc.annotationChanges!==revision)
      return error("This document changed. Reopen Export Figure to update the preview.");
    save.disabled = true;
    const original=figure, ext=format;
    try {
      const data = ext==="svg" ? original.body : await rasterFigure(original);
      if (!root.isConnected || !dialog.open || active()!==doc || figure!==original || doc.annotationChanges!==revision) return;
      const filename = (doc.name.replace(/[^\w.-]/g,"_").slice(0,140)||"document")+"-map."+ext;
      const result = await platform.saveFile(filename,data,{type:ext==="png"?"image/png":"image/svg+xml",extensions:[ext]});
      if (result.saved) {
        if (root.isConnected && dialog.open) dialog.close();
        toast("Exported "+ext.toUpperCase()+" figure.");
      }
    } catch(err) {error(err.message || String(err));}
    finally {save.disabled=false;}
  });
  draw();
}
