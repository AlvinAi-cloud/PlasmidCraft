// One continuous coordinate space. Large sequences render only nearby rows.
export const SEQUENCE_ROW_BASES = 60;
// A typical project already contains thousands of DOM cells per strand.
// Keep full-page layout only for small records. Prefetch a few rows in
// each direction, enough for a wheel gesture without a large insertion.
export const VIRTUAL_SEQUENCE_THRESHOLD = 2400;
export const virtualRows = (length, editing) =>
  length > VIRTUAL_SEQUENCE_THRESHOLD || (editing && length > 1200);

export function sequenceLineLength(
  width,
  { group = 10, baseWidth = 14, baseGap = 8, reserved = 150 } = {},
) {
  const available = Math.max(0, width - reserved);
  return Math.max(
    group,
    Math.floor((available + baseGap) / (group * baseWidth + baseGap)) * group,
  );
}

export function mountSequenceScroll(
  element,
  {
    length,
    offsets,
    renderRows,
    virtual = virtualRows(length, false),
    scrollTop = 0,
    target = null,
    targetAlign = "nearest",
    rowBases = SEQUENCE_ROW_BASES,
  },
) {
  let frame = 0;
  let start = -1,
    end = -1;
  const html = new Map();
  const rows = new Map();
  let window;
  function rowAt(pixel) {
    let low = 0,
      high = offsets.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (offsets[mid] <= pixel) low = mid;
      else high = mid - 1;
    }
    return Math.min(low, offsets.length - 2);
  }
  // Keep the native scrollbar below browser layout-height limits, even for
  // very large imports. Visible rows keep their normal, unscaled text size.
  let physicalHeight = virtual ? Math.min(offsets.at(-1), 7_999_976) : 0;
  const scale = () =>
    Math.max(
      1,
      (offsets.at(-1) + 24 - element.clientHeight) /
        Math.max(1, physicalHeight + 24 - element.clientHeight),
    );
  function draw(refresh = false) {
    if (!element.isConnected || !virtual) return;
    const factor = scale();
    const top = element.scrollTop, height = element.clientHeight;
    const visibleStart = rowAt(Math.max(0, top * factor - 12));
    const visibleEnd = rowAt(top * factor + height);
    // Refill only when the viewport nears the edge of its overscan window.
    // Position changes inside it cost no row layout in the common, 1:1 case.
    if (!refresh && start >= 0 && (start === 0 || visibleStart >= start+2) &&
        (end >= offsets.length-1 || visibleEnd < end-2)) {
      if (factor !== 1) window.style.top = (offsets[start] - top * (factor-1))+"px";
      return;
    }
    const first = Math.max(0, visibleStart - 3);
    const last = Math.min(offsets.length - 1, visibleEnd + 5);
    window.style.top = (offsets[first] - top * (factor-1))+"px";
    if (!refresh && first === start && last === end) return;
    start = first;
    end = last;
    // A refreshed model invalidates detached rows. Identical on-screen rows
    // retain their DOM even when edits move a neighbour or change its layout.
    if (refresh) for (const index of rows.keys()) {
      if (index < first || index >= last) {
        rows.delete(index);
        html.delete(index);
      }
    }
    let template;
    for (let row = first; row < last; ) {
      if (!refresh && rows.has(row)) {
        row++;
        continue;
      }
      const from = row;
      while (row < last && (refresh || !rows.has(row))) row++;
      const rendered = renderRows(from * rowBases, Math.min(length, row * rowBases), true);
      const changed = [];
      for (let i = from; i < row; i++) {
        const body = rendered[i-from];
        if (html.get(i) === body && rows.has(i)) continue;
        html.set(i,body);
        changed.push(body);
      }
      if (!changed.length) continue;
      template ??= element.ownerDocument.createElement("template");
      template.innerHTML = changed.join("");
      for (const node of template.content.children)
        rows.set(Number(node.dataset.sequenceRow), node);
    }
    for (const node of [...window.children]) {
      const row = Number(node.dataset.sequenceRow);
      if (row < first || row >= last || rows.get(row) !== node) node.remove();
    }
    let next = null;
    for (let row = last - 1; row >= first; row--) {
      const node = rows.get(row);
      if (node.parentNode !== window || node.nextSibling !== next)
        window.insertBefore(node, next);
      rows.delete(row);
      rows.set(row, node);
      next = node;
    }
    // Keep a small LRU of detached rows for smooth back-and-forth scrolling.
    for (const [row, node] of rows) {
      if (rows.size <= Math.max(80, last - first)) break;
      if (node.parentNode !== window) {rows.delete(row);html.delete(row);}
    }
  }
  function scroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }
  if (virtual) {
    element.innerHTML = `<div class="sequence-virtual-space" style="height:${physicalHeight}px"><div class="sequence-window"></div></div>`;
    window = element.querySelector(".sequence-window");
    element.addEventListener("scroll", scroll, { passive: true });
  }
  const resize = virtual ? new ResizeObserver(()=>draw()) : null;
  resize?.observe(element);
  element.scrollTop = scrollTop;
  if (virtual) draw();
  function focusPosition(target, targetAlign) {
    if (target == null) return;
    const position = Math.max(0, Math.min(length - 1, target));
    if (targetAlign === "start") {
      if (virtual) {
        element.scrollTop = offsets[Math.floor(position / rowBases)] / scale();
        draw();
      } else
        element
          .querySelector(`[data-position="${position}"]`)
          ?.scrollIntoView({ block: "start", inline: "nearest" });
    } else if (targetAlign === "center") {
      if (virtual) {
        const row = Math.floor(position / rowBases);
        element.scrollTop = Math.max(
          0,
          (offsets[row] - element.clientHeight / 2) / scale(),
        );
        draw();
      }
      const base = element.querySelector(`[data-position="${position}"]`);
      if (base) {
        const rect = base.getBoundingClientRect(),
          viewport = element.getBoundingClientRect();
        element.scrollTop +=
          (rect.top +
            rect.height / 2 -
            viewport.top -
            element.clientTop -
            element.clientHeight / 2) /
          (virtual ? scale() : 1);
        if (rect.left < viewport.left)
          element.scrollLeft -= viewport.left - rect.left;
        else if (rect.right > viewport.right)
          element.scrollLeft += rect.right - viewport.right;
      }
      if (virtual) draw();
    } else if (virtual) {
      const row = Math.floor(position / rowBases);
      if (
        offsets[row] < element.scrollTop * scale() ||
        offsets[row + 1] >
          element.scrollTop * scale() + element.clientHeight - 24
      )
        element.scrollTop = Math.max(0, (offsets[row] - 12) / scale());
      draw();
    } else
      element
        .querySelector(`[data-position="${position}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  focusPosition(target, targetAlign);
  return {
    focusPosition,
    invalidateDetached() {
      for (const [row, node] of rows) if (node.parentNode !== window) {
        rows.delete(row);
        html.delete(row);
      }
    },
    rebind(model) {
      if (!virtual || !model.virtual || model.rowBases !== rowBases)
        throw new Error("Incompatible sequence row model.");
      ({length, offsets, renderRows} = model);
      physicalHeight = Math.min(offsets.at(-1), 7_999_976);
      window.parentElement.style.height = physicalHeight+"px";
      draw(true);
    },
    anchor() {
      return (
        Math.max(0, rowAt(element.scrollTop * (virtual ? scale() : 1))) *
        rowBases
      );
    },
    destroy() {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      element.removeEventListener("scroll", scroll);
      rows.clear();
      html.clear();
      return element.scrollTop;
    },
  };
}
