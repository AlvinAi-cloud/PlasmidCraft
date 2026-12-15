// File decisions are modal. Ordinary inspection and editing panels stay modeless.
let pending = false;
export function choose({ title, message, items = [], actions }) {
  if (pending) return Promise.resolve("cancel");
  pending = true;
  const dialog = document.createElement("dialog");
  dialog.className = "decision-sheet";
  dialog.id = "file-decision";
  dialog.setAttribute("aria-labelledby", "decision-heading");
  const heading = document.createElement("h2");
  heading.id = "decision-heading";
  heading.textContent = title;
  const body = document.createElement("p");
  body.textContent = message;
  dialog.append(heading, body);
  if (items.length) {
    const list = document.createElement("ul");
    for (const item of items) {
      const line = document.createElement("li");
      line.textContent = item;
      list.append(line);
    }
    dialog.append(list);
  }
  const footer = document.createElement("div");
  footer.className = "decision-actions";
  for (const [id, label, kind = ""] of actions) {
    const button = document.createElement("button");
    button.className = "button " + kind;
    button.dataset.decision = id;
    button.textContent = label;
    if (kind === "primary") button.autofocus = true;
    button.addEventListener("click", () => {
      dialog.close(id);
      // Chromium queues the close event until a subsequent frame. Release the
      // command guard synchronously so an immediate next command still works.
      finish(id);
    });
    footer.append(button);
  }
  dialog.append(footer);
  document.body.append(dialog);
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  let finish;
  return new Promise((resolve) => {
    finish = value => {
      if (!dialog.isConnected) return;
      pending = false;
      dialog.remove();
      resolve(value);
    };
    dialog.addEventListener("close", () => finish(dialog.returnValue || "cancel"), { once: true });
    dialog.showModal();
  });
}
export function deciding() { return pending; }

export function askToSave(items, quit = false) {
  return choose({
    title: quit ? "Save changes before quitting?" : "Save changes before closing?",
    message: "The following work has unsaved changes.",
    items,
    actions: [
      ["discard", "Discard", "danger"],
      ["cancel", "Cancel"],
      ["save", items.length > 1 ? "Save All" : "Save", "primary"],
    ]
  });
}
