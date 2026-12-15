// Modeless tool windows leave the underlying sequence workspace interactive.
const installed = new WeakMap();
const windows = new Map();
function remember(dialog) {
  const config = installed.get(dialog);
  if (!config?.title || !dialog.open) return;
  const rect = dialog.getBoundingClientRect();
  windows.set(config.title,{
    left:rect.left, top:rect.top,
    width:config.original && rect.width, height:config.original && rect.height, original:config.original,
  });
}
window.addEventListener("reset-workspace-layout",()=>{
  windows.clear();
  for (const dialog of document.querySelectorAll("dialog.floating-dialog[open]")) {
    resetSize(dialog);
    const box = dialog.getBoundingClientRect();
    dialog.style.left = Math.max(8, (innerWidth-box.width)/2) + "px";
    dialog.style.top = Math.max(8, (innerHeight-box.height)/2) + "px";
  }
});
function sizeDialog(dialog, width, height) {
  const controller = installed.get(dialog);
  const rect = dialog.getBoundingClientRect();
  controller.original ||= { width: rect.width, height: rect.height };
  width = Math.min(innerWidth-16,Math.max(280, Math.min(width, innerWidth - Math.max(8,rect.left) - 8)));
  height = Math.min(innerHeight-16,Math.max(200, Math.min(height, innerHeight - Math.max(8,rect.top) - 8)));
  const scale = Math.max(0.8, Math.min(1, width / controller.original.width, height / controller.original.height));
  dialog.classList.add('user-sized-dialog');
  dialog.style.width = `${width}px`;
  dialog.style.height = `${height}px`;
  dialog.style.setProperty('--floating-scale', scale);
  dialog.style.setProperty('--floating-logical-height', `${height / scale}px`);
}
function resetSize(dialog) {
  dialog.classList.remove('user-sized-dialog');
  dialog.style.width = '';
  dialog.style.height = '';
  dialog.style.removeProperty('--floating-scale');
  dialog.style.removeProperty('--floating-logical-height');
  const controller = installed.get(dialog);
  if (controller) { controller.original = null; controller.clamp(); }
}
export function prepareFloatingDialogHeader(dialog) {
  const header = dialog.querySelector(".modal-header");
  if (!header) return;
  header.tabIndex = 0;
  header.title =
    "Drag to move this window, or focus this bar and use arrow keys.";
  header.setAttribute("aria-label", "Move tool window with arrow keys");
  if (!header.querySelector(".dialog-move-hint")) {
    const hint = document.createElement("span");
    hint.className = "dialog-move-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = "Drag to move · corner to resize";
    header.querySelector("h2")?.after(hint);
  }
  if (!dialog.querySelector('.dialog-resize-handle')) {
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'dialog-resize-handle';
    handle.setAttribute('aria-label', 'Resize tool window');
    handle.title = 'Drag to resize; arrow keys adjust size; double-click to restore';
    handle.textContent = '◢';
    dialog.append(handle);
  }
}
export function showFloatingDialog(dialog) {
  dialog.classList.add("floating-dialog");
  dialog.setAttribute("aria-modal", "false");
  if (!installed.has(dialog)) {
    let drag = null, resize = null, resizeClickAt = 0;
    const move = (left, top) => {
      const rect = dialog.getBoundingClientRect();
      dialog.style.left = `${Math.max(8, Math.min(left, innerWidth - rect.width - 8))}px`;
      dialog.style.top = `${Math.max(8, Math.min(top, innerHeight - rect.height - 8))}px`;
    };
    installed.set(dialog, {
      title: "",
      clamp() {
        if (!dialog.open) return;
        const rect = dialog.getBoundingClientRect();
        move(rect.left, rect.top);
      },
    });
    dialog.addEventListener("pointerdown", (event) => {
      if (event.button === 0 && event.target.closest('.dialog-resize-handle')) {
        event.target.closest('.dialog-resize-handle').focus({ preventScroll: true });
        const rect = dialog.getBoundingClientRect();
        resize = { x:event.clientX, y:event.clientY, width:rect.width, height:rect.height };
        resizeClickAt = performance.now();
        dialog.setPointerCapture(event.pointerId);
        event.preventDefault();
        return;
      }
      if (
        event.button !== 0 ||
        !event.target.closest(".modal-header") ||
        event.target.closest("button,input,select,textarea,a")
      )
        return;
      const rect = dialog.getBoundingClientRect();
      drag = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      dialog.setPointerCapture(event.pointerId);
      dialog.classList.add("dialog-dragging");
      event.preventDefault();
    });
    dialog.addEventListener("pointermove", (event) => {
      if (resize) {
        if (Math.abs(event.clientX-resize.x)+Math.abs(event.clientY-resize.y)>3) resizeClickAt=0;
        sizeDialog(dialog, resize.width + event.clientX - resize.x, resize.height + event.clientY - resize.y);
      }
      if (drag) move(event.clientX - drag.x, event.clientY - drag.y);
    });
    const stop = () => {
      if (drag || resize) remember(dialog);
      drag = null;
      resize = null;
      dialog.classList.remove("dialog-dragging");
    };
    dialog.addEventListener("pointerup", stop);
    dialog.addEventListener("lostpointercapture", stop);
    dialog.addEventListener("pointercancel", stop);
    dialog.addEventListener('dblclick', event => {
      if (event.target.closest('.dialog-resize-handle') || (resizeClickAt && performance.now()-resizeClickAt<500)) { resetSize(dialog); remember(dialog); }
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.target.closest('.dialog-resize-handle') && event.key.startsWith('Arrow')) {
        event.preventDefault(); event.stopPropagation();
        const rect = dialog.getBoundingClientRect(), step = event.shiftKey ? 40 : 10;
        sizeDialog(dialog, rect.width + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0), rect.height + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0));
        remember(dialog);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dialog.close();
      } else if (
        event.target.matches(".modal-header") &&
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
      ) {
        event.preventDefault();
        const rect = dialog.getBoundingClientRect(),
          step = event.shiftKey ? 40 : 10;
        move(
          rect.left +
            (event.key === "ArrowLeft"
              ? -step
              : event.key === "ArrowRight"
                ? step
                : 0),
          rect.top +
            (event.key === "ArrowUp"
              ? -step
              : event.key === "ArrowDown"
                ? step
                : 0),
        );
        remember(dialog);
      }
    });
    window.addEventListener("resize", () => {
      if (dialog.open) {
        const rect = dialog.getBoundingClientRect();
        move(rect.left, rect.top);
      }
    });
    new ResizeObserver(() => {
      if (!dialog.open) return;
      const rect = dialog.getBoundingClientRect();
      move(rect.left, rect.top);
    }).observe(dialog);
  }
  prepareFloatingDialogHeader(dialog);
  const wasOpen = dialog.open;
  if (!dialog.open) dialog.show();
  const controller = installed.get(dialog);
  const title = dialog.id + ":" + (dialog.querySelector("h2")?.textContent || "");
  if (!wasOpen || controller.title !== title) {
    resetSize(dialog);
    const rect = dialog.getBoundingClientRect();
    const saved = windows.get(title);
    dialog.style.left = Math.max(8, saved ? Math.min(saved.left,innerWidth - 288) : (innerWidth-rect.width)/2) + "px";
    dialog.style.top = Math.max(8, saved ? Math.min(saved.top,innerHeight - 208) : (innerHeight-rect.height)/2) + "px";
    if (saved?.original) {
      controller.original = saved.original;
      sizeDialog(dialog, saved.width, saved.height);
    }
  }
  controller.title = title;
  dialog.scrollTop = 0;
  dialog.scrollLeft = 0;
  // Callers add their size class after rendering. The final size can equal the
  // previous frame's size, so ResizeObserver alone cannot catch this change.
  requestAnimationFrame(() => controller.clamp());
}
