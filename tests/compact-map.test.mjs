import test from "node:test";
import assert from "node:assert/strict";
import { letters } from "../viewer/vendor/map-letters.mjs";
import { curvedLabelPath } from "../viewer/map-lettering.mjs";
import {
  compactMapLayout,
  compactCircularSvg,
} from "../viewer/compact-map.mjs";
const feature = (id, start, end, name = id) => ({
  id,
  name,
  type: "CDS",
  strand: 1,
  color: "#78a895",
  segments: [{ start, end }],
  qualifiers: {},
});
test("tight maps label tiny, overlapping and origin-spanning features without truncation", () => {
  const features = [
    feature("tiny", 12, 14, "Full long name of a tiny regulatory feature"),
    feature("large", 0, 600),
    {
      ...feature("wrap", 0, 1),
      segments: [
        { start: 950, end: 1000 },
        { start: 0, end: 50 },
      ],
    },
    feature("nested", 15, 30),
  ];
  const l = compactMapLayout(features, 1000);
  assert.equal(l.items.length, 4);
  assert.equal(l.laneCount, 1);
  assert.equal(l.outerRadius, l.baseRadius);
  assert.equal(l.items.find((x) => x.feature.id === "wrap").span.end, 1050);
  for (const a of l.items) {
    assert.equal(a.radius, l.baseRadius);
    assert.notEqual(a.labelCenter, null);
    for (const b of l.items) {
      if (a.index >= b.index || a.fits !== b.fits) continue;
      for (const [x, y] of a.labelIntervals)
        for (const [u, v] of b.labelIntervals) assert.ok(y <= u + 1e-9 || v <= x + 1e-9);
    }
  }
  const svg = compactCircularSvg({
    name: "Test <plasmid>",
    sequence: "A".repeat(1000),
    topology: "circular",
    features,
    primers: [],
  });
  assert.match(svg, /Full long name of a tiny regulatory feature/);
  assert.doesNotMatch(svg, /…/);
  assert.equal((svg.match(/class="compact-feature-label"/g) || []).length, 4);
  assert.match(svg, /Test &lt;plasmid&gt;/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
test("empty maps, full-circle features and visibility options remain valid square SVGs", () => {
  const r = {
    name: "Empty",
    sequence: "ACGT".repeat(50),
    topology: "circular",
    features: [],
    primers: [],
  };
  let svg = compactCircularSvg(r);
  const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  assert.equal(w, h);
  r.features = [feature("full", 0, 200)];
  svg = compactCircularSvg(r);
  assert.match(svg, /compact-feature-label/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.doesNotMatch(
    compactCircularSvg(r, { showFeatures: false }),
    /class="compact-feature-label"/,
  );
});

test("a dense tight map retains all marks on one ring and filters by ID", () => {
  const features = Array.from({length:160},(_,i)=>feature("id"+i,i,300+i,"Repeated name"));
  const doc = {features, sequence:"N".repeat(500), name:"Dense",topology:"circular",primers:[]};
  const snapshot = JSON.stringify(doc);
  const layout = compactMapLayout(features,500);
  const labels = layout.items.filter(it=>it.labelCenter!==null);
  assert.ok(labels.length>0 && labels.length<features.length);
  for (const item of layout.items) assert.equal(item.radius,layout.baseRadius);
  for (const a of labels) for (const b of labels) {
    if (a.index >= b.index || a.fits !== b.fits) continue;
    for (const [x,y] of a.labelIntervals)
      for (const [u,v] of b.labelIntervals) assert.ok(y<=u+1e-9 || v<=x+1e-9);
  }
  const svg = compactCircularSvg(doc);
  assert.equal((svg.match(/<circle /g)||[]).length,1);
  assert.equal((svg.match(/class="compact-feature"/g)||[]).length,features.length);
  assert.equal((svg.match(/<textPath /g)||[]).length,labels.length);
  assert.doesNotMatch(svg,/NaN|Infinity/);
  const hiddenFeatures = new Set(features.slice(0,-1).map(f=>f.id));
  const one = compactCircularSvg(doc,{hiddenFeatures});
  assert.equal((one.match(/class="compact-feature"/g)||[]).length,1);
  assert.match(one,/data-feature="id159"/);
  assert.doesNotMatch(one,/data-feature="id1"/);
  assert.match(one,/<textPath /);
  assert.equal(JSON.stringify(doc),snapshot);
});


test("hiding unlabeled marks keeps the remaining names visible across the circular seam", () => {
  let seed = 100;
  const next = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for (let n=1; n<=60; n++) {
    const features = Array.from({length:20+n},(_,i)=>{
      const start = Math.floor(next()*960);
      const name = "W".repeat(2+Math.floor(next()*15));
      return feature("item"+i,start,start+Math.floor(next()*40)+1,name);
    });
    const visible = compactMapLayout(features,1000).items.filter(it=>it.labelCenter!==null);
    const reduced = compactMapLayout(visible.map(it=>it.feature),1000);
    assert.ok(reduced.items.every(it=>it.labelCenter!==null));
    for (const a of reduced.items) for (const b of reduced.items) {
      if (a.index>=b.index || a.fits!==b.fits) continue;
      for (const [x,y] of a.labelIntervals) for (const [u,v] of b.labelIntervals)
        assert.ok(y<=u+1e-8 || v<=x+1e-8);
    }
  }
});

test("portable labels use standalone vector shapes on both halves of the circle", () => {
  const features = [
    feature("top", 0, 150, "α & β <A>"),
    feature("bottom", 530, 900, "α & β <A>"),
    feature("outside", 199, 200, "Sample 5′ (±)"),
    feature("unicode", 880, 900, "例示 & text"),
  ];
  const record = {features, sequence:"N".repeat(1000), topology:"circular", name:"Test", primers:[]};
  const portable = compactCircularSvg(record, {outlineLabels:true});
  const screen = compactCircularSvg(record);
  const arcs = svg => svg.match(/<path class="feature-arc" [^>]+>/g);
  assert.deepEqual(arcs(portable), arcs(screen));
  assert.equal((screen.match(/<textPath /g)||[]).length, 4);
  assert.doesNotMatch(portable, /<textPath|<defs|<image|href=|NaN|Infinity/);
  const shapes = [...portable.matchAll(/<path class="compact-feature-label" [^>]*?aria-label="([^"]+)" d="([^"]+)"/g)];
  assert.equal(shapes.length,3);
  assert.equal(shapes[0][1],"α &amp; β &lt;A&gt;");
  assert.equal(shapes[0][1],shapes[1][1]);
  assert.notEqual(shapes[0][2],shapes[1][2]);
  for (const [, , shape] of shapes) assert.match(shape,/^M[-.\d MLQZ]+Z$/);
  assert.match(portable, /<text class="compact-feature-label" [^>]*>例示 &amp; text<\/text>/);
  const filtered = compactCircularSvg(record,{outlineLabels:true,hiddenFeatures:new Set(["outside"])});
  assert.doesNotMatch(filtered, /Sample 5′/);
});

test("measured lettering fits a crowded group while keeping a single ring", () => {
  // The former width estimate dropped one of these eight names near the seam.
  const features = Array.from({length: 8}, (_,i) =>
    feature(String(i), 750+i*6, 754+i*6, i%2 ? "Signal" : "Element"));
  const layout = compactMapLayout(features, 1000);
  assert.equal(layout.laneCount,1);
  assert.ok(layout.items.every(it=>it.labelCenter!==null));
  const record = {features, sequence:"N".repeat(1000), topology:"circular", name:"Test", primers:[]};
  const svg = compactCircularSvg(record,{outlineLabels:true});
  assert.equal((svg.match(/class="compact-feature-label"/g)||[]).length,features.length);
});

test("all bundled lettering resolves after Unicode normalization", () => {
  for (const char of Object.keys(letters)) {
    if (!char.trim()) continue;
    const path = curvedLabelPath(char, 11.3, 220, 2.75);
    assert.match(path, /^M[-.\d MLQZ]+Z$/, char);
  }
});
