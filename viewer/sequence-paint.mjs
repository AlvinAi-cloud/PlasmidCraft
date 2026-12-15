// Cursor, selection and search highlights are paint state, independent of row layout.
// A sorted interval index avoids scanning every hit for every base while typing a query.
export function intervalIndex(ranges, length) {
  if (!ranges?.length) return () => false;
  const pieces = [];
  for (const {start, end} of ranges) {
    if (start < end) pieces.push([start,end]);
    else pieces.push([0,end],[start,length]);
  }
  pieces.sort((a,b)=>a[0]-b[0]);
  const merged = [];
  for (const [from,to] of pieces) {
    const last = merged.at(-1);
    if (!last || from > last[1]) merged.push([from,to]);
    else last[1] = Math.max(last[1],to);
  }
  const [[a,b]] = merged;
  if (merged.length === 1) return position => position >= a && position < b;
  return position => {
    let lo = 0, hi = merged.length;
    while (lo < hi) {
      const mid = (lo+hi)>>>1;
      if (merged[mid][0] > position) hi = mid;
      else if (merged[mid][1] <= position) lo = mid + 1;
      else return true;
    }
    return false;
  };
}

const cache = new WeakMap();
function nodes(row) {
  if (cache.has(row)) return cache.get(row);
  const data = {
    bases: Array.from(row.querySelectorAll("[data-position],[data-complement-position]"),
      node=>({node,position:Number(node.dataset.position ?? node.dataset.complementPosition),
        reference:node.hasAttribute("data-position")})),
    linked: Array.from(row.querySelectorAll("[data-codon-bases],[data-linked-bases]"),
      node=>({node,positions:(node.dataset.codonBases ?? node.dataset.linkedBases).split(",").map(Number)})),
  };
  cache.set(row,data);
  return data;
}
export function paintHighlight(editor, selected, matches) {
  if (!editor) return;
  for (const row of editor.querySelectorAll(".sequence-row")) {
    const {bases,linked}=nodes(row);
    for (const {node,position,reference} of bases) {
      if (selected) node.classList.toggle("selected",selected(position));
      if (matches && reference) node.classList.toggle("search-hit",matches(position));
    }
    if (selected) for (const {node,positions} of linked)
      node.classList.toggle("linked-selected",positions.some(selected));
  }
}

export function paintCaret(editor, caret, length) {
  editor.querySelector(".sequence-caret")?.classList.remove("sequence-caret");
  editor.querySelector('[data-position="'+caret+'"]')?.classList.add("sequence-caret");
  const end = editor.querySelector(".sequence-end-caret");
  if (end) end.textContent = caret === length ? "│" : "";
}

