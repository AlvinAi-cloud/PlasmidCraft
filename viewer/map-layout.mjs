import {labelSpan, labelWidth, displayedColor} from "./compact-map.mjs";
import {featureLength, displayLocation} from "./core.mjs";

const e = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]);
const num = n => n.toLocaleString();
const round = v => Math.round(v * 100) / 100;
const fixed = (x,y) => round(x) + " " + round(y);
const font = "Arial, Helvetica, sans-serif";
const anchor = side => side === 1 ? "start" : "end";
const full = Math.PI*2;

export { displayedColor };

export function shortLabel(value, width, size) {
  const text = String(value).replace(/\s+/g," ").trim();
  // Measure only the visible prefix, even for very long imported names.
  if (text.length <= width / (size * .31) + 2 && labelWidth(text,size) <= width)
    return text;
  let chars = "", remaining = width - labelWidth("…", size);
  for (const char of text) {
    remaining -= labelWidth(char, size);
    if (remaining < 0) break;
    chars += char;
  }
  return chars.trimEnd() + "…";
}

// Pack each half of the label rail in coordinate order. Merge overlapping
// blocks around their mean ideal position, then clamp the whole block to fit.
export function spaceLabels(group, top, bottom, separation=18) {
  if (!group.length) return [];
  const gap = Math.min(separation, (bottom-top)/Math.max(1,group.length-1));
  const sorted = group.slice().sort((a,b)=>a.ideal-b.ideal);
  const blocks = [];
  for (const [i,item] of sorted.entries()) {
    let block = {sum:item.ideal-i*gap,count:1};
    while (blocks.length && blocks.at(-1).sum/blocks.at(-1).count > block.sum/block.count) {
      const previous = blocks.pop();
      block.sum += previous.sum;
      block.count += previous.count;
    }
    blocks.push(block);
  }
  let i = 0;
  const result = [];
  for (const block of blocks) {
    const y = Math.max(top,Math.min(bottom - gap*(sorted.length-1),block.sum/block.count));
    for (let j=0;j<block.count;j++,i++) result.push({...sorted[i],y:y+i*gap});
  }
  return result;
}

export function circularLabels(doc, features, sites, {cx,cy,r,showLengths=true}) {
  const len = doc.sequence.length;
  const items = [];
  function add(position, data) {
    const a = position/len * full - Math.PI/2;
    const ideal = Math.sin(a)*(r+39);
    items.push({...data,a,side:Math.cos(a)>=0 ? 1 : -1,ideal});
  }
  for (const feature of features) {
    const span = labelSpan(feature,len);
    add((span.start+span.end)/2,{feature});
  }
  for (const {enzyme,site} of sites) add(site.cut,{enzyme,site});
  // A dense cluster near twelve or six o'clock may use either side of the page.
  const diff = items.reduce((v,t)=>v+t.side,0);
  const crowded = Math.sign(diff);
  const split = items.filter(t=>t.side===crowded && Math.abs(Math.cos(t.a))<.30)
    .sort((a,b)=>Math.abs(Math.cos(a.a))-Math.abs(Math.cos(b.a)));
  for (const v of split.slice(0,Math.floor(Math.abs(diff)/2))) {
    v.side *= -1;
    v.opposite = true;
    v.ideal = Math.sign(v.ideal) * (2*(r+39)-Math.abs(v.ideal));
  }
  const maxCount = Math.max(...[-1,1].map(side=>items.filter(t=>t.side===side).length));
  const half = Math.max(cy-24,(maxCount-1)*8.75);
  const extended = half+24-cy;
  const lines = [], labels = [];
  for (const side of [-1,1]) {
    const group = spaceLabels(items.filter(t=>t.side===side),-half,half,19.5);
    const textX = cx + side*(r+55);
    for (const {feature,enzyme,site,a,y,opposite} of group) {
      const isFeature = Boolean(feature);
      const mark = isFeature ? displayedColor(feature) : "#557e9f";
      const reach = isFeature ? r+11 : r+24;
      const x1 = cx + Math.cos(a)*reach, y1 = cy + Math.sin(a)*reach;
      const x2 = cx + Math.cos(a)*(r+27), y2 = cy + Math.sin(a)*(r+27);
      const x3 = textX - side*18, y3 = cy+y;
      const x4 = textX - side*5;
      const bend = Math.abs(y2-y3) > 20 ? .35 : .58;
      const exitX = opposite ? cx : x2 + (x3-x2)*bend;
      // Leaders remain outside the ring even when a dense cluster fans out.
      const turnY = opposite ? cy+Math.sign(y)*(r+37) : y2;
      const guide=lines.length;
      lines.push('<path data-guide-line="'+guide+'" d="M '+fixed(x1,y1)+' L '+fixed(x2,y2)+' C '+fixed(exitX,turnY)+' '+fixed(x3-side*20,y3)+' '+fixed(x3,y3)+' H '+x4+
        '" fill="none" stroke="'+(isFeature?"#94aaa4":"#95acc1")+'" stroke-width=".78"/>' +
        '<circle cx="'+round(x1)+'" cy="'+round(y1)+'" r="'+(isFeature?1.9:1.3)+'" fill="'+mark+'" stroke="#567269" stroke-width=".38"/>');
      const props = isFeature ? 'class="feature-label" data-feature="'+e(feature.id)+'" tabindex="0" role="button" aria-label="'+e(feature.name)+'"'
        : 'class="enzyme-map-label" data-enzyme="'+e(enzyme.name)+'" data-cut="'+site.cut+'"';
      const description = isFeature ? feature.name+" · "+displayLocation(feature)+" · "+num(featureLength(feature))+" bp" :
        enzyme.name+" · cut "+num(site.cut);
      const value = isFeature ? num(featureLength(feature))+" bp" : num(site.cut);
      const width = cx-(r+55)-17;
      const size = isFeature ? 11.6 : 10.6;
      const name = shortLabel(isFeature ? feature.name : enzyme.name, width-(showLengths ? labelWidth(value,9.5)+12 : 0),size);
      const suffix = showLengths ? '<tspan class="map-label-detail" font-size="9.5" font-weight="400" fill="'+
        (isFeature?"#506e64":"#547492")+'">'+(side===1?"  ·  ":"")+e(value)+(side===-1?"  ·  ":"")+'</tspan>' : "";
      const label = '<text x="'+textX+'" y="'+round(y3+3.8)+'" font-size="'+size+'" font-weight="'+(isFeature?600:500)+
        '" fill="'+(isFeature?"#203c35":"#2d5f87")+'" text-anchor="'+anchor(side)+'">'+(side===1 ? e(name)+suffix : suffix+e(name))+'</text>';
      labels.push('<g data-guide="'+guide+'" '+props+'><title>'+e(description)+'</title>'+label+'</g>');
    }
  }
  return {extended,svg:'<g pointer-events="none">'+lines.join("")+'</g><g font-family="'+font+'">'+labels.join("")+'</g>'};
}

// Linear geometry stays in source coordinates. Text has its own collision lanes,
// so ten small markers near one end do not force ten stacked rows of bars.
function packLinear(entries, margin=1.6) {
  const lanes=[];
  for (const entry of entries.sort((a,b)=>a.x-b.x || b.width-a.width)) {
    let lane=lanes.findIndex(end=>end+margin<=entry.x);
    if (lane<0) lane=lanes.length;
    entry.lane=lane;
    lanes[lane]=entry.x+entry.width;
  }
  return lanes.length;
}
export function spaceLinearLabels(items, left=14, right=736, drift=93) {
  const lines=[];
  for (const item of items.slice().sort((a,b)=>a.center-b.center)) {
    let line=lines.findIndex(l=>l.edge<=
      Math.min(right-2*item.half,item.center+drift-item.half));
    if (line<0) {
      line=lines.length;
      lines.push({items:[],edge:left});
    }
    const row=lines[line];
    item.line=line;
    item.mid=Math.min(right-item.half,Math.max(item.center,row.edge+item.half));
    row.edge=item.mid+item.half;
    row.items.push(item);
  }
  // Center a displaced run over its actual span where there is free space.
  for (const row of lines) {
    let start=0;
    while (start<row.items.length) {
      let end=start+1;
      while (end<row.items.length && row.items[end].mid>row.items[end].center + .01) end++;
      const run=row.items.slice(start,end);
      const room=run[0].mid-run[0].half-(start ? row.items[start-1].mid+row.items[start-1].half : left);
      const shift=Math.max(0,Math.min(room,run.reduce((n,t)=>n+t.mid-t.center,0)/run.length));
      for (const t of run) t.mid-=shift;
      start=end;
    }
  }
  return lines.length;
}
export function linearMap(doc, {features=true,primers=true,sites=[],selected=null,showLengths=true} = {}) {
  const len=doc.sequence.length, width=750;
  const x=pos=>round(44+662*pos/len);
  function tag(name,seg,element) {
    const start=x(seg.start),end=x(seg.end);
    const label=shortLabel(name,155,11.6);
    const half=labelWidth(label,11.6)/2+6;
    return {element,label,half,x:start,width:Math.max(1.6,end-start),center:(start+end)/2};
  }
  const blocks=[], notes=[], markers=[];
  if (features) for (const f of doc.features) {
    if (["source","primer_bind"].includes(f.type)) continue;
    for (const seg of f.segments) blocks.push(tag(f.name,seg,f));
  }
  if (primers) for (const p of doc.primers)
    for (const site of p.sites) for (const seg of site.segments) notes.push(tag(p.name,seg,p));
  for (const row of sites) markers.push(tag(row.enzyme.name + (showLengths ? " · "+num(row.site.cut) : ""),
    {start:row.site.cut,end:row.site.cut},row));
  const above=packLinear(blocks), below=packLinear(notes);
  const featureRows=spaceLinearLabels(blocks), primerRows=spaceLinearLabels(notes);
  const cutRows=spaceLinearLabels(markers,14,736,130);
  const top=100+above*18+featureRows*21;
  const bottom=64+below*12+primerRows*19+cutRows*20+(notes.length&&markers.length ? 17:0);
  const height=Math.max(365,top+bottom);
  const ruler=Math.round(top+(height-top-bottom)*.53);
  const svg=['<svg id="plasmid-map" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Linear map of '+e(doc.name)+'" font-family="'+font+'">',
    '<rect width="'+width+'" height="'+height+'" fill="white"/><rect data-rename-plasmid="true" role="button" tabindex="0" aria-label="Rename plasmid" x="206" y="19" width="338" height="30" fill="transparent"/>',
    '<text data-rename-plasmid="true" x="375" y="40" text-anchor="middle" font-size="18" font-weight="600" fill="#203c35">'+e(shortLabel(doc.name,560,18))+'</text>',
    '<text x="375" y="60" text-anchor="middle" font-size="11" fill="#526e65">'+num(len)+' bp · Linear DNA</text>'];
  const elements=[],leaders=[];
  function leader(t,from,to,color) {
    const d=Math.sign(to-from), turn=from+7*d;
    const pre=to-8*d;
    leaders.push('<path data-guide-line="'+leaders.length+'" d="M '+fixed(t.center,from)+' V '+turn+' Q '+fixed(t.center,pre)+' '+fixed(t.mid,to)+'" stroke="'+color+'" fill="none" stroke-width=".75" pointer-events="none"/>');
  }
  function label(t,y,ink,weight=500,size=11.2) {
    return '<text x="'+round(t.mid)+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" font-weight="'+weight+'" fill="'+ink+'" paint-order="stroke" stroke="white" stroke-width="3" stroke-linejoin="round">'+e(t.label)+'</text>';
  }
  for (const t of blocks) {
    const f = t.element, y=ruler-24-t.lane*18, ty=ruler-30-above*18-t.line*21;
    const active=selected===f.id;
    leader(t,y,ty+5,active ? "#356d8b" : "#a4b8b0");
    elements.push('<g class="feature-arc" data-feature="'+e(f.id)+'" tabindex="0" role="button" aria-label="'+e(f.name)+'"><title>'+e(f.name)+' · '+e(displayLocation(f))+'</title><rect x="'+t.x+'" y="'+y+'" width="'+t.width+
      '" height="13" rx="2" fill="'+displayedColor(f)+'" stroke="'+(active?"#19577d":"#516860")+'" stroke-width="'+(active?1.9:.55)+'"/>'+label(t,ty,active?"#17577d":"#234139",600)+'</g>');
  }
  const ticks=Math.min(5,Math.max(1,len-1));
  const scale=['<path d="M 44 '+ruler+' H 706" stroke="#607d74" stroke-width="1.4"/>'];
  for (let i=0;i<=ticks;i++) {
    const pos=Math.round(len*i/ticks);
    if (i && pos===1) continue;
    scale.push('<path d="M '+x(pos)+" "+ruler+' v 7" stroke="#849f93"/><text x="'+x(pos)+'" y="'+(ruler+21)+'" text-anchor="middle" font-size="10" fill="#49695e" paint-order="stroke" stroke="white" stroke-width="3">'+num(pos||1)+'</text>');
  }
  for (const t of notes) {
    const y=ruler+34+t.lane*12, ty=ruler+50+below*12+t.line*19;
    leader(t,y,ty-11,"#8db5af");
    elements.push('<g class="feature-arc" data-primer="'+e(t.element.id)+'" role="button" tabindex="0"><title>'+e(t.element.name)+'</title><path d="M '+t.x+" "+y+' h '+t.width+'" stroke="#337f79" stroke-width="4"/>'+label(t,ty,"#216d67")+'</g>');
  }
  for (const t of markers) {
    const row=t.element, ty=ruler+56+below*12+primerRows*19+t.line*20+(notes.length?17:0);
    leader(t,ruler+5,ty-12,"#9bb5cf");
    elements.push('<g class="enzyme-map-label" data-enzyme="'+e(row.enzyme.name)+'" data-cut="'+row.site.cut+'"><title>'+e(row.enzyme.name)+' · cut '+num(row.site.cut)+'</title><path d="M '+t.x+" "+(ruler-6)+' v 12" stroke="#4c78a1" stroke-width="1.4"/>'+label(t,ty,"#2d5f87",500,10.6)+'</g>');
  }
  return svg.join("") + leaders.join("") + scale.join("") +
    elements.map((group,i)=>group.replace("<g ", '<g data-guide="'+i+'" ')).join("") + "</svg>";
}

// Associate each label with its own line, even when names repeat. Group the
// segments sharing an annotation so hovering a segment also identifies it.
// Interaction attributes are added only to the on-screen SVG.
export function connectMapLabels(svg, selection) {
  if (!svg) return;
  const lines = new Map(Array.from(svg.querySelectorAll("[data-guide-line]"), line=>
    [line.dataset.guideLine,line]));
  if (!lines.size) return;
  // A native WebKit SVG text hit can fall through the small gaps between a
  // name and its detail span. Make the complete printed label a pointer target.
  // Measure once before inserting the rectangles, so this is one layout pass.
  const boxes = Array.from(svg.querySelectorAll("[data-guide] text"), text=>[text,text.getBBox()]);
  for (const [text,b] of boxes) {
    const hit = document.createElementNS(svg.namespaceURI, "rect");
    for (const [name,value] of Object.entries({x:b.x-2, y:b.y-1, width:b.width+4, height:b.height+2,
      fill:"transparent", "pointer-events":"all", "aria-hidden":true})) hit.setAttribute(name,String(value));
    text.before(hit);
  }
  const groups = new Map();
  const key = node => node && (node.dataset.feature ? "f"+node.dataset.feature :
    node.dataset.primer ? "p"+node.dataset.primer : "g"+node.dataset.guide);
  for (const node of svg.querySelectorAll("[data-guide],.feature-arc[data-feature],.feature-arc[data-primer]")) {
    const k = key(node);
    const cluster = groups.get(k) || [];
    cluster.push(node);
    const line = lines.get(node.dataset.guide);
    if (line) cluster.push(line);
    groups.set(k,cluster);
    if (node.dataset.enzyme) {
      node.tabIndex = 0;
      node.setAttribute("aria-label",node.querySelector("title")?.textContent || node.dataset.enzyme);
    } else if (node.dataset.feature && node.getAttribute("role")==="button") {
      node.setAttribute("aria-pressed",String(node.dataset.feature===selection?.featureId));
    }
  }
  const chosen = selection?.featureId ? "f"+selection.featureId : selection?.primerId ? "p"+selection.primerId : null;
  for (const node of groups.get(chosen) || []) node.classList.add("map-chosen");
  let focus=null, pointer=null, current=null;
  const locate = el => key(el?.closest?.("[data-guide],.feature-arc[data-feature],.feature-arc[data-primer]"));
  const update = () => {
    const highlighted = pointer || focus;
    if (highlighted === current) return;
    for (const node of groups.get(current)||[]) node.classList.remove("map-highlight");
    for (const node of groups.get(highlighted)||[]) node.classList.add("map-highlight");
    current = highlighted;
  };
  svg.addEventListener("pointerover", ev=>{pointer=locate(ev.target);update();});
  svg.addEventListener("pointerout", ev=>{pointer=locate(ev.relatedTarget);update();});
  svg.addEventListener("focusin", ev=>{focus=locate(ev.target);pointer=null;update();});
  svg.addEventListener("focusout", ()=>{focus=null;update();});
}
