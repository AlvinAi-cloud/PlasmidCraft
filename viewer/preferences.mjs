const sizes = [85,90,100,110,115,125,135,150];
function get(key, fallback = "") {
  try {return localStorage.getItem("pcraft." + key) ?? fallback;} catch {return fallback;}
}
function set(key,value) {localStorage.setItem("pcraft." + key,value);}
export const previewUpdates = () => get("updateChannel") === "preview";
const currentScale = () => sizes.includes(Number(get("scale"))) ? Number(get("scale")) : 100;

export function displayPreferences({platform,toast,modal,recovery}) {
  let scale = currentScale();
  async function resize(next, save=true) {
    if (!sizes.includes(next)) return;
    try {
      await platform.setInterfaceScale(next);
      scale = next;
      if (save) set("scale",String(next));
      const element = document.querySelector("#ui-scale");
      if (element) element.value = String(next);
    } catch (error) {toast(error.message || "Could not change interface size.",true);}
  }
  if (scale !== 100) resize(scale,false);
  function adjust(direction) {
    const i = sizes.indexOf(scale);
    return resize(direction === 0 ? 100 : sizes[i+direction]);
  }
  function open() {
    const service = recovery();
    const select = sizes.map(n => '<option value="' + n + '"' + (scale === n ? ' selected' : '') + '>' + n + '%</option>').join("");
    modal("Display and Recovery",
      '<div class="preferences-form"><label>Interface size<select id="ui-scale">' + select + '</select></label>' +
      '<p>Use Ctrl or ⌘ with +, − or 0 to resize or reset the interface.</p>' +
      '<label><input type="checkbox" id="auto-recovery" ' + (service.enabled ? 'checked' : '') + '> Keep local recovery copies</label>' +
      '<p>Unsaved work is backed up after a pause or every 30 seconds during continuous edits. Inactive copies expire after 14 days at the next recovery check. Turning this off removes the current session’s recovery copy.</p>' +
      '<label>Update channel<select id="update-channel"><option value="stable">Stable releases</option><option value="preview"' +
      (previewUpdates() ? ' selected' : '') + '>Stable and preview releases</option></select></label>' +
      '<p>Help → Check for Updates contacts GitHub only when requested. Preview builds may change before release.</p>' +
      '<button class="button" id="reset-workspace-layout">Reset table widths and panel positions</button></div>');
    const dialog = document.getElementById("modal");
    dialog.dataset.documentId = "";
    dialog.querySelector("#ui-scale").onchange = event => resize(Number(event.target.value));
    dialog.querySelector("#auto-recovery").onchange = async event => {
      const input = event.target;
      input.disabled = true;
      const prior = service.enabled;
      try {
        service.enabled = input.checked;
        set("recovery",service.enabled ? "on" : "off");
        if (service.enabled) service.schedule();
        else await service.clear();
      } catch (err) {
        input.checked = service.enabled = prior;
        try { set("recovery",prior ? "on" : "off"); } catch {}
        if (prior) service.schedule();
        toast("Could not update local recovery. " + err.message,true);
      } finally {input.disabled = false;}
    };
    dialog.querySelector("#update-channel").onchange = event => {
      try { set("updateChannel", event.target.value); }
      catch {toast("Could not save the update preference.",true);}
    };
    dialog.querySelector("#reset-workspace-layout").onclick = () => {
      window.dispatchEvent(new Event("reset-workspace-layout"));
      toast("Table widths and floating panels reset.");
    };
  }
  return {open,adjust};
}
