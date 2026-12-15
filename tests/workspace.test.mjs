import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import {exportGenbank, parseGenbank} from "../viewer/core.mjs";
import {parseProject, projectSnapshot, serializeProject} from "../viewer/project.mjs";
import {documentViews, Navigation, portableView} from "../viewer/workspaces.mjs";
import {compareDocuments, changesView} from "../viewer/document-changes.mjs";
import {formState,restoreForm} from "../viewer/recovery.mjs";
import {matchItems} from "../viewer/workspace-search.mjs";
import {spaceLabels, spaceLinearLabels, shortLabel, displayedColor} from "../viewer/map-layout.mjs";
import {intervalIndex} from "../viewer/sequence-paint.mjs";
import {ConversationAttachments, matchingRevision} from "../viewer/ai-conversation.mjs";
import {conversationScope, savedChatScope} from "../viewer/chat-archive.mjs";
import {fingerprint} from "../viewer/platform.mjs";
import {uuid} from "../viewer/identity.mjs";
const base = {
  name:"Document 1", description:"Display test", topology:"circular",
  sequence:"ACGTCGAA", features:[], primers:[], comments:[],
};
test("project saves preserve Tight map choices by ID across Save As, independent of tab state",()=>{
  const features = ["a","b"].map(id=>({id, name:"Repeated", type:"misc_feature", strand:1,
    segments:[{start:0,end:4}]}));
  const viewSettings = {mapStyle:"tight",tightHidden:["b","missing","b"],tightQuery:"private",tightOpen:true};
  const save = projectSnapshot({...base,features,viewSettings});
  viewSettings.tightHidden.push("a");
  for (const json of [save(),save(uuid())]) {
    assert.deepEqual(parseProject(json).viewSettings,{mapStyle:"tight",tightHidden:["b"]});
    assert.doesNotMatch(json,/private|tightOpen|missing/);
  }
  for (const invalid of [{mapStyle:"other"},{tightHidden:"b"},{tightHidden:[{}]}])
    assert.throws(()=>serializeProject({...base,viewSettings:invalid}),/map/);
  assert.equal(parseProject(serializeProject({...base,viewSettings:{mapStyle:"standard"}})).viewSettings,undefined);
});
test("all version markers agree while the native app name is stable",async()=>{
  const read=path=>fs.readFile(new URL("../"+path,import.meta.url),"utf8");
  const {version}=JSON.parse(await read("package.json"));
  const config=JSON.parse(await read("src-tauri/tauri.conf.json"));
  assert.equal(config.version,version);
  assert.equal(config.productName,"PlasmidCraft");
  assert.equal((await read("src-tauri/Cargo.toml")).match(/^version = "([^"]+)"/m)[1],version);
  assert.equal((await read("src-tauri/Cargo.lock")).match(/name = "plasmidcraft-desktop"\nversion = "([^"]+)"/)[1],version);
  assert.ok((await read("viewer/index.html")).includes('id="version-label">' + version + '</span>'));
});
test("GenBank comments and full display names survive CRLF and multiple records",()=>{
  const entries=["α/Review: very long ID–01", "α/Review: very long ID–02", "Short_A", "gene 2 (A)"].map(name=>({
    ...base,name, comments:["Sample note\nsecond line\n\nORIGIN\n//", "PlasmidCraft document name: user entry"],
  }));
  const lines=entries.map(exportGenbank);
  const ids=lines.map(s=>s.split(/\s+/)[1]);
  assert.ok(ids.every(id=>id.length<=16));
  assert.equal(ids[2],entries[2].name);
  assert.equal(new Set(ids).size,entries.length);
  const reloaded=parseGenbank(lines.join("\n").replace(/\n/g,"\r\n"));
  for (let i=0;i<entries.length;i++) {
    assert.equal(reloaded[i].name,entries[i].name);
    assert.deepEqual(reloaded[i].comments,entries[i].comments);
    assert.equal(reloaded[i].sequence,entries[i].sequence);
    assert.equal(reloaded[i].description,entries[i].description);
    assert.equal(reloaded[i].topology,entries[i].topology);
    assert.deepEqual(parseGenbank(exportGenbank(reloaded[i]))[0].comments,entries[i].comments);
  }
});
test("project identity survives save/reopen without temporary IDs, paths or file fingerprints",async()=>{
  const documentUid=crypto.randomUUID();
  const text=serializeProject({...base,documentUid,id:"document-34",projectKey:"alias",
    projectPath:"/private/work.pcraft",baseline:"digest",view:"sequence"});
  assert.equal(parseProject(text).documentUid,documentUid);
  assert.doesNotMatch(text,/document-34|private|digest|alias|projectPath/);
  assert.equal(parseProject(serializeProject({...base,documentUid:"document-34"})).documentUid,undefined);
  const bytes=new TextEncoder().encode(text);
  assert.equal((await fingerprint(bytes)).length,64);
  assert.notEqual(await fingerprint(bytes),await fingerprint(bytes.slice(1)));
});
test("a later tab reusing the same ephemeral ID cannot claim a retained attachment",()=>{
  const a={...base,documentUid:crypto.randomUUID(),id:"document-1"};
  const b={...a,documentUid:crypto.randomUUID(),name:"Different"};
  const collection=new ConversationAttachments([a,b]);
  assert.deepEqual(collection.templates(a.documentUid).map(r=>r.name),["Different"]);
  const saved=collection.records.get(a.documentUid);
  assert.ok(matchingRevision(saved,a));
  a.name="New revision";
  assert.ok(!matchingRevision(saved,a));
  assert.equal(saved.name,base.name);
  collection.remove(a.documentUid);
  assert.equal(collection.records.size,1);
});
test("conversation storage distinguishes credentials and providers, and omits session-only profiles",()=>{
  const c={provider:"openai",profileId:"opaque-1",remembered:true};
  assert.notEqual(conversationScope(c),conversationScope({...c,provider:"other"}));
  assert.notEqual(conversationScope(c),conversationScope({...c,profileId:"opaque-2"}));
  assert.equal(savedChatScope({...c,remembered:false}),"");
  assert.equal(savedChatScope({provider:"chatgpt"}),"");
  assert.notEqual(savedChatScope({provider:"chatgpt",accountId:"a"}),savedChatScope({provider:"chatgpt",accountId:"b"}));
  assert.equal(conversationScope(null),"");
});
test("What Changed distinguishes a circular rotation, span edit, metadata and renamed vs moved annotations",()=>{
  const feature={id:"f",type:"misc_feature",name:"Example",segments:[{start:1,end:3}]};
  const old={...base,features:[feature]};
  const shifted={...old,sequence:base.sequence.slice(3)+base.sequence.slice(0,3),
    features:[{...feature,segments:[{start:6,end:8}]}]};
  const diff=compareDocuments(old,shifted);
  assert.equal(diff.sequence.kind,"rotated");
  assert.equal(diff.sequence.offset,3);
  assert.equal(diff.features.counts.moved,1);
  const changed=compareDocuments(old,{...old,features:[{...feature,name:"Renamed"}],
    sequence:"ACNNGTAA",topology:"linear"});
  assert.deepEqual(changed.metadata,["topology"]);
  assert.equal(changed.features.counts.modified,1);
  assert.equal(changed.sequence.start,2);
  assert.equal(changed.sequence.afterEnd,6);
  assert.equal(changed.sequence.changed,4);
  const independent=compareDocuments(old,{...old,features:[{...feature,name:"Other"}]},{related:false});
  assert.equal(independent.features.counts.added,1);
  assert.equal(independent.features.counts.removed,1);
  const insertion=compareDocuments(old,{...old,sequence:"ACGNNNTCGAA"});
  assert.equal(insertion.sequence.delta,3);
  assert.equal(insertion.sequence.beforeEnd,3);
  assert.equal(insertion.sequence.afterEnd,6);
  const escaped=changesView({doc:{...base,features:[{...feature,name:"<bad-label>"}]},
    bases:[{record:base,key:"original",label:"<unsafe>"}],escape:value=>String(value).replaceAll("<","&lt;")});
  assert.doesNotMatch(escaped,/<bad-label>|<unsafe>/);
});
test("document views copy defaults, restore per file and invalidate stale selections",()=>{
  const state={active:"a",view:"map",selection:null,matches:[],search:"",bulkSelected:new Set(),
    caret:0,documents:[],mapEnzymes:new Set(),matchIndex:0};
  const views=documentViews(state);
  state.selection={start:3,end:5};state.mapEnzymes.add("x");state.view="sequence";
  views.save("a",12,"search");
  views.restore({id:"b",...base});
  assert.equal(state.view,"map");
  assert.equal(state.mapEnzymes.size,0);
  assert.equal(views.restore({id:"a",...base,annotationChanges:12}),"search");
  assert.deepEqual(state.selection,{start:3,end:5});
  views.restore({id:"a",...base,annotationChanges:13});
  assert.equal(state.selection,null);
  assert.equal(state.mapEnzymes.size,1);
});
test("navigation coalesces the same location, bounds memory and skips closed tabs",()=>{
  const nav=new Navigation();
  for(let top=0;top<90;top++) for(let k=0;k<2;k++) nav.remember({id:"a",view:"sequence",top});
  assert.equal(nav.back.length,80);
  nav.move("back",{id:"a",view:"sequence",top:89},target=>{
    assert.equal(target.top,88);nav.remember({id:"b"});
  });
  assert.equal(nav.forward.length,1);
  nav.forget("a");
  assert.equal(nav.back.length+nav.forward.length,0);
});
test("recovery accepts bounded display values and never restores transient handles",()=>{
  const input={view:"sequence",zoom:20,sequenceFrames:"-3",sequenceGroup:3,sequenceFrameCode:2,
    digest:new Set(["one","two",1]),matchIndex:3,selection:{start:1,end:5,segments:[{start:0,end:100}]},
    tableSorting:{features:{index:2,desc:true},enzymes:{index:-1}},projectPath:"secret"};
  const result=portableView(input,8);
  assert.equal(result.view,"sequence");
  assert.equal(result.sequenceFrames,"-3");
  assert.equal(result.sequenceGroup,3);
  assert.deepEqual(result.selection,{start:1,end:5});
  assert.deepEqual(result.digest,new Set(["one","two"]));
  assert.deepEqual(result.tableSorting,{features:{index:2,desc:true}});
  assert.equal(result.zoom,undefined);
  assert.equal(result.projectPath,undefined);
  const saved=formState({apiKey:"secret",script:"secret",sourceId:"temporary",queryId:"temporary",
    preview:{},secret:"s",name:"Recovered",count:3,view:false});
  assert.deepEqual(saved,{name:"Recovered",count:3,view:false});
  const target={name:"Empty",count:"keep"};
  restoreForm(target,saved);
  assert.deepEqual(target,{name:"Recovered",count:"keep"});
});
test("command search favors exact matches, normalizes names and uses document context",()=>{
  const items=[{title:"New Alpha"},{title:"Álpha"},{title:"alpha",detail:"Sample one"}];
  assert.equal(matchItems(items,"alpha",1)[0],items[1]);
  assert.deepEqual(matchItems(items,"one alpha"),[items[2]]);
  assert.deepEqual(matchItems(items,"   ",2),items.slice(0,2));
});
test("map labels remain ordered, bounded and separate in dense clusters",()=>{
  for (let n=1;n<=150;n++) {
    const group=Array.from({length:n},(_,i)=>({ideal:Math.sin(i+20)*90+50}));
    const labels=spaceLabels(group,-180,180);
    for (let i=0;i<labels.length;i++) {
      assert.ok(labels[i].y>=-180.00001 && labels[i].y<=180.00001);
      if (i) {
        assert.ok(labels[i].ideal >= labels[i-1].ideal);
        assert.ok(labels[i].y-labels[i-1].y >= Math.min(18,360/(n-1))-0.00001);
      }
    }
  }
  assert.match(shortLabel("Long ".repeat(500),100,12),/…$/);
  assert.notEqual(displayedColor({type:"CDS",color:"#ffffff"}),"#ffffff");
});
test("indexed search highlights match naive wraparound intervals, without mutating the input",()=>{
  const length=401;
  const segments=Array.from({length:29},(_,i)=>({start:i*13+2,end:i*13+7}));
  segments.push({start:395,end:4},{start:151,end:167},{start:150,end:154});
  const original=structuredClone(segments);
  const contains=intervalIndex(segments,length);
  for(let p=0;p<length;p++) assert.equal(contains(p),segments.some(({start,end})=>
    start<end ? p>=start && p<end : p>=start || p<end));
  assert.deepEqual(segments,original);
  assert.equal(intervalIndex([],length)(0),false);
});


test("linear map labels stay within the figure without collisions at either end",()=>{
  for (let n=1; n<85; n++) {
    const items=Array.from({length:n},(_,i)=>({
      center: i%4 === 0 ? 44 : i%5 === 0 ? 706 : 44+((i*79)%662),
      half:8+(i*19)%77
    }));
    const count=spaceLinearLabels(items);
    const rows=Array.from({length:count},()=>[]);
    for (const item of items) {
      assert.ok(item.mid-item.half>=13.999 && item.mid+item.half<=736.001);
      rows[item.line].push(item);
    }
    for(const row of rows) {
      row.sort((a,b)=>a.mid-b.mid);
      for(let j=1;j<row.length;j++) {
        assert.ok(row[j-1].mid+row[j-1].half<=row[j].mid-row[j].half+.001);
        assert.ok(row[j-1].center<=row[j].center);
      }
    }
  }
  assert.equal(spaceLinearLabels([{center:44,half:70},{center:706,half:78}]),1);
  assert.equal(shortLabel("Wide emoji 𐐷".repeat(500),134,12).isWellFormed(),true);
});
test("embedded WebViews without secure-context APIs retain UUIDs and native file checks",async()=>{
  const random={getRandomValues: bytes=>crypto.getRandomValues(bytes)};
  const ids=Array.from({length:64},()=>uuid(random));
  assert.match(ids[0],/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(new Set(ids).size,64);
  const bytes=new TextEncoder().encode("document bytes");
  const expected=await fingerprint(bytes);
  const host={crypto:random,__TAURI__:{core:{invoke:async (cmd,data)=>{
    assert.equal(cmd,"document_fingerprint");
    assert.deepEqual(data,bytes);
    return expected;
  }}}};
  assert.equal(await fingerprint(bytes,host),expected);
  host.__TAURI__.core.invoke=async()=>"";
  await assert.rejects(fingerprint(bytes,host),/Cannot verify/);
  await assert.rejects(fingerprint(bytes,{crypto:random}),/Cannot verify/);
});
