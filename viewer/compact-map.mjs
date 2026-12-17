/** Tight maps use a single ring, independent of annotation density. */
import { featureLength, displayLocation, featureColor } from "./core.mjs";
import { curvedLabelPath, curvedLabelWidth } from "./map-lettering.mjs";
const TAU = 2 * Math.PI;
const e = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const mod = (x) => ((x % TAU) + TAU) % TAU;
const point = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const xy = (p) => p.map((v) => v.toFixed(3)).join(" ");
function intervals(start, width) {
  if (width >= TAU - 0.001) return [[0, TAU]];
  start = mod(start);
  return start + width <= TAU
    ? [[start, start + width]]
    : [
        [start, TAU],
        [0, start + width - TAU],
      ];
}
const overlaps = (a, b) =>
  a.some(([s, t]) => b.some(([u, v]) => s < v && t > u));
export function labelSpan(feature, length) {
  const parts = feature.segments
    .map((s) => ({ ...s }))
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const s of parts) {
    const p = merged.at(-1);
    if (p && s.start <= p.end) p.end = Math.max(p.end, s.end);
    else merged.push(s);
  }
  if (
    merged.length > 1 &&
    merged[0].start === 0 &&
    merged.at(-1).end === length
  ) {
    const first = merged.shift();
    merged.at(-1).end = length + first.end;
  }
  return merged.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
}
export function labelWidth(text, font) {
  return (
    [...text].reduce(
      (n, c) =>
        n +
        (/[ilI1.,' :]/.test(c)
          ? 0.32
          : /[MW@#]/.test(c)
            ? 0.95
            : c.charCodeAt(0) > 255
              ? 1
              : 0.61),
      0,
    ) * font
  );
}
// There is only one coordinate circle. Only text can move, never the feature.
export const mappedFeatures = doc => doc.features.filter(f =>
  f.type !== "source" && f.type !== "primer_bind" && f.segments.length);

export function displayedColor(feature) {
  const color = feature.color;
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) || /^#(?:fff|ffffff)$/i.test(color))
    return /^#[0-9a-f]{6}$/i.test(featureColor(feature.type)) ? featureColor(feature.type) : "#79a995";
  return color;
}

// Unroll the label centers in coordinate order, starting in the widest gap.
// Subtracting the required spacing leaves a nondecreasing sequence. Its range
// cannot exceed the unused arc length, including across the start of the map.
// This lets names cross the seam and keeps any subset of fitting labels viable.
function packOutside(candidates, radius) {
  if (!candidates.length) return;
  const around = candidates.slice().sort((a,b) => mod(a.center)-mod(b.center) || a.index-b.index);
  let gap = -1, start = 0;
  for (let i=0; i<around.length; i++) {
    const prev = mod(around[(i+around.length-1)%around.length].center);
    const distance = mod(around[i].center)-prev+(i===0 ? TAU : 0);
    if (distance>gap) { gap=distance; start=mod(around[i].center)-gap/2; }
  }
  // Bound displacement to keep each name near its mark.
  const limit = 0.69;
  function arrange(group) {
    let used = 0, earliest = -Infinity;
    const offsets = [], targets = [], latest = [];
    for (const {ideal,half} of group) {
      offsets.push(used+half);
      const target = ideal-used-half;
      used += half*2;
      targets.push(target);
      earliest = Math.max(earliest,target-limit);
      if (used>TAU || earliest>target+limit+1e-9) return null;
    }
    const slack = TAU-used;
    let upper = Infinity;
    for (let i=targets.length-1;i>=0;i--) {
      upper = Math.min(upper,targets[i]+limit);
      latest[i] = upper;
    }
    if (earliest-slack > upper+1e-9) return null;
    let previous = Math.max(targets[0]-limit,earliest-slack);
    return targets.map((ideal,i)=>{
      previous = Math.max(previous,Math.min(latest[i],ideal));
      if (i===0) upper=previous+slack;
      previous = Math.min(previous,upper);
      return previous+offsets[i];
    });
  }
  const group = [];
  let positions = [];
  // Each name has a minimum width, so this list stays bounded even with
  // thousands of overlapping features. Prefer larger spans on a crowded map.
  for (const item of candidates) {
    const entry = {item,ideal:mod(item.center-start),half:item.width/(2*(radius-4))};
    const index = group.findIndex(a => a.ideal>entry.ideal);
    const at = index<0 ? group.length : index;
    group.splice(at,0,entry);
    const proposal = arrange(group);
    if (proposal) positions = proposal;
    else group.splice(at,1);
  }
  for (const [i,{item}] of group.entries()) {
    item.labelCenter = start + positions[i];
    item.labelIntervals = intervals(item.labelCenter-item.width/(2*(radius-4)),item.width/(radius-4));
  }
}

export function compactMapLayout(features, length, {fontSize=11.3}={}) {
  const baseRadius = 182;
  const labelRadius = baseRadius + 34;
  const items = features.map((feature,index)=>{
    const span = labelSpan(feature,length);
    // Share the exported lettering's advance widths with the editor. Keep
    // a gap for native font differences, including across the circular seam.
    const measured = curvedLabelWidth(feature.name,fontSize);
    const width = measured === null ? labelWidth(feature.name,fontSize)*1.07+10 : measured*1.04+9;
    const center = ((span.start+span.end)/2/length)*TAU-Math.PI/2;
    const extent = (span.end-span.start)/length*TAU;
    return {feature,index,span,center,extent,width,radius:baseRadius,lane:0,
      labelCenter:null,labelIntervals:[],fits:false};
  });
  const inside = [], outside = [];
  const order = items.slice().sort((a,b)=>b.extent-a.extent || a.index-b.index);
  for (const item of order) {
    const width = item.width/(baseRadius-4);
    const arc = intervals(item.center-width/2,width);
    if (item.extent >= width + (item.feature.strand ? .07 : 0) && !overlaps(arc,inside)) {
      item.fits = true;
      item.labelCenter = item.center;
      item.labelIntervals = arc;
      inside.push(...arc);
    } else {
      outside.push(item);
    }
  }
  packOutside(outside,labelRadius);
  return {items,order,baseRadius,outerRadius:baseRadius,laneCount:1,labelRadius,fontSize};
}

function band(radius, start, end, strand, width = 19) {
  end = Math.min(end, start + TAU - 0.002);
  const arrow = Math.min(0.07, (end - start) * 0.4),
    a = start + (strand === -1 ? arrow : 0),
    b = end - (strand === 1 ? arrow : 0),
    large = b - a > Math.PI ? 1 : 0,
    outer = radius + width / 2,
    inner = radius - width / 2;
  return `M ${xy(point(outer, a))} A ${outer} ${outer} 0 ${large} 1 ${xy(point(outer, b))}${strand === 1 ? ` L ${xy(point(radius, end))}` : ""} L ${xy(point(inner, b))} A ${inner} ${inner} 0 ${large} 0 ${xy(point(inner, a))}${strand === -1 ? ` L ${xy(point(radius, start))}` : ""} Z`;
}
function textArc(radius, center, width) {
  const reverse = Math.sin(center) > 0;
  const start = center + (reverse ? width / 2 : -width / 2),
    end = center + (reverse ? -width / 2 : width / 2);
  return `M ${xy(point(radius, start))} A ${radius} ${radius} 0 ${width > Math.PI ? 1 : 0} ${reverse ? 0 : 1} ${xy(point(radius, end))}`;
}
export function compactCircularSvg(
  doc,
  {
    showFeatures = true,
    hiddenFeatures = new Set(),
    layout: prepared,
    showPrimers = true,
    showEnzymes = false,
    outlineLabels = false,
    enzymes = [],
    zoom = 1,
    selectedFeatureId = null,
    selectionSegments = [],
  } = {},
) {
  const length = doc.sequence.length;
  const layout = prepared ?? compactMapLayout(showFeatures
    ? mappedFeatures(doc).filter(f=>!hiddenFeatures.has(f.id)) : [], length);
  const {baseRadius, fontSize} = layout;
  const edge = layout.labelRadius + (showEnzymes ? 24 : showPrimers ? 18 : 6),
    size = Math.ceil(2 * (edge + 12)),
    center = size / 2,
    angle = (p) => (p / length) * TAU - Math.PI / 2;
  let svg = `<svg id="plasmid-map" data-map-style="tight" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Tight circular map of ${e(doc.name)}"><title>${e(doc.name)} · ${length.toLocaleString()} bp</title><desc>One circular backbone. Arrows retain their coordinates. Names are printed where space permits. Restriction sites are ticks with names in tooltips.</desc><rect width="${size}" height="${size}" fill="white"/><g transform="translate(${center} ${center}) scale(${zoom})" font-family="Arial,Helvetica,sans-serif"><circle r="${baseRadius}" fill="none" stroke="#64746b" stroke-width="1"/>`;
  const step =
    [
      10, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 50000, 100000, 500000,
      1000000,
    ].find((s) => length / s <= 9) || Math.ceil(length / 10);
  for (let p = 0; p < length; p += step) {
    const a = angle(p),
      t = point(baseRadius - 27, a);
    svg += `<path d="M ${xy(point(baseRadius - 12, a))} L ${xy(point(baseRadius - 18, a))}" stroke="#a1afa8"/><text x="${t[0]}" y="${t[1] + 3}" text-anchor="middle" font-size="9" fill="#66746d">${p === 0 ? "1" : p.toLocaleString()}</text>`;
  }
  for (const s of selectionSegments)
    svg += `<path d="${band(baseRadius, angle(s.start), angle(s.end), 0, 28)}" fill="#e2ece6"/>`;
  // Paint longer arcs first so a small feature inside a larger one is visible.
  // Text comes last so a later arrow can never erase a name.
  for (const item of layout.order) {
    const {feature, radius} = item, selected = selectedFeatureId === feature.id;
    const color = displayedColor(feature);
    const label = e(feature.name) + " · " + e(displayLocation(feature));
    svg += '<g class="compact-feature" data-feature="'+e(feature.id)+'" role="button" tabindex="0" aria-pressed="'+selected+'" aria-label="'+label+'"><title>'+label+' · '+featureLength(feature).toLocaleString()+' bp</title>';
    for (const s of feature.segments) {
      const path = band(radius, angle(s.start), angle(s.end), feature.strand);
      svg += '<path class="feature-arc" data-feature="'+e(feature.id)+'" d="'+path+'" fill="'+color+'" stroke="'+(selected?"#14476d":"#4c625b")+'" stroke-width="'+(selected?1.8:.55)+'"/>';
    }
    svg += '</g>';
  }
  const names = [];
  for (const item of layout.items) {
    if (item.labelCenter === null) continue;
    const {feature, radius, index, center:a, fits, width, labelCenter:b} = item;
    const labelRadius = (fits ? radius : layout.labelRadius)+(Math.sin(b)>0 ? 4 : -4);
    const arcWidth = Math.min(TAU-0.1,Math.max(0.1,width/labelRadius));
    if (!fits) {
      // Interpolate in polar coordinates. Ordered leaders never cross the ring.
      const delta = mod(b-a+Math.PI)-Math.PI;
      const leader = Array.from({length:13},(_,i)=>{
        const t=i/12;
        return xy(point(radius+10+15*t,a+delta*t*t*(3-2*t)));
      }).join(" L ");
      svg += '<path class="compact-guide" data-feature="'+e(feature.id)+'" d="M '+leader+'" stroke="#738a80" stroke-width=".8" fill="none"/>';
    }
    const color = displayedColor(feature).slice(1);
    const rgb = color.length===3 ? [...color].map(c=>parseInt(c+c,16)) : [0,2,4].map(i=>parseInt(color.slice(i,i+2),16));
    const ink = fits && rgb[0]*.299+rgb[1]*.587+rgb[2]*.114<144 ? "#ffffff" : "#172f28";
    if (outlineLabels) {
      const path = curvedLabelPath(feature.name, fontSize, labelRadius, b);
      const attrs = 'class="compact-feature-label" fill="'+ink+'" aria-label="'+e(feature.name)+'"';
      if (path) {
        names.push('<path '+attrs+' d="'+path+'"/>');
      } else {
        // A system font can shape scripts outside the bundled alphabet.
        // Keep the whole name together as regular text on the tangent.
        const [x,y] = point(labelRadius,b);
        const rotation = b*180/Math.PI + (Math.sin(b)>0 ? -90 : 90);
        names.push('<text '+attrs+' transform="translate('+xy([x,y])+') rotate('+rotation.toFixed(3)+')" text-anchor="middle" font-weight="600" font-size="'+fontSize+'">'+e(feature.name)+'</text>');
      }
      continue;
    }
    names.push('<defs><path id="compact-label-'+index+'" d="'+textArc(labelRadius,b,arcWidth)+'"/></defs>'+
      '<text class="compact-feature-label" pointer-events="all" data-feature="'+e(feature.id)+'" font-size="'+fontSize+'" font-weight="600" fill="'+ink+'"'+
      (fits?' stroke="'+displayedColor(feature)+'" stroke-width="1.7" stroke-linejoin="round" paint-order="stroke"':'')+
      '><textPath href="#compact-label-'+index+'" startOffset="50%" text-anchor="middle">'+e(feature.name)+'</textPath></text>');
  }
  svg += names.join("");

  if (showPrimers)
    for (const p of doc.primers)
      for (const site of p.sites)
        for (const s of site.segments)
          svg += `<path data-primer="${e(p.id)}" class="feature-arc" d="${band(layout.labelRadius + 14, angle(s.start), angle(s.end), site.strand, 5)}" fill="#367d80"><title>${e(p.name)}</title></path>`;
  if (showEnzymes)
    for (const enzyme of enzymes)
      for (const site of enzyme.sites) {
        const a = angle(site.cut);
        svg += `<path class="compact-enzyme-tick" data-enzyme="${e(enzyme.name)}" data-cut="${site.cut}" d="M ${xy(point(layout.labelRadius + 19, a))} L ${xy(point(layout.labelRadius + 24, a))}" stroke="#89978f" stroke-width=".8"><title>${e(enzyme.name)} · ${site.cut + 1}</title></path>`;
      }
  const chunks = String(doc.name).match(/.{1,22}/gu) || ["DNA"],
    start = -((chunks.length - 1) * 17) / 2 - 12;
  svg += `<rect data-rename-plasmid="true" role="button" tabindex="0" aria-label="Rename plasmid" x="-150" y="${start - 18}" width="300" height="${chunks.length * 17 + 4}" fill="transparent"/>`;
  svg += chunks
    .map(
      (line, i) =>
        `<text data-rename-plasmid="true" role="button" tabindex="0" aria-label="Rename plasmid" x="0" y="${start + i * 17}" font-size="15" font-weight="600" fill="#294036" text-anchor="middle">${e(line)}</text>`,
    )
    .join("");
  svg += `<text x="0" y="${start + chunks.length * 17 + 7}" font-size="12" fill="#5b6d63" text-anchor="middle">${length.toLocaleString()} bp</text><text x="0" y="${start + chunks.length * 17 + 25}" font-size="9" fill="#7b8981" text-anchor="middle">${e(doc.topology.toUpperCase())} DNA</text></g></svg>`;
  return svg;
}
