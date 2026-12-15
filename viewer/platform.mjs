/** A narrow desktop bridge. Sequence processing is identical in both runtimes. */
export const FILE_LIMIT = 50 * 1024 * 1024;
export async function fingerprint(bytes, host = globalThis) {
  if (!host.crypto?.subtle) {
    const invoke = host.__TAURI__?.core?.invoke;
    if (invoke) {
      const digest = await invoke("document_fingerprint", bytes);
      if (typeof digest === "string" && /^[0-9a-f]{64}$/.test(digest)) return digest;
    }
    throw new Error("Cannot verify the file version. Reopen the desktop app before saving.");
  }
  const hash = new Uint8Array(await host.crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export const OPEN_FILTERS = [
  {
    name: "DNA, proteins, plasmids, and Sanger traces",
    extensions: [
      "pcraft",
      "pcprotein",
      "faa",
      "pep",
      "gb",
      "gbk",
      "genbank",
      "fa",
      "fasta",
      "fna",
      "dna",
      "ab1",
      "txt",
    ],
  },
];

export function createPlatform(host = globalThis) {
  const desktop = Boolean(host.__TAURI_INTERNALS__ || host.__TAURI__);
  const writes = new Set();
  let owners = () => [];
  // Ask the native file scope to resolve symlinks, native case and path aliases.
  async function projectKey(path) {
    const resolved = host.__TAURI_INTERNALS__?.invoke
      ? await api().core.invoke("resolved_project_path", { path }) : path;
    return /^[a-z]:[\\/]/i.test(resolved) || resolved.startsWith("\\\\")
      ? resolved.toLowerCase() : resolved;
  }
  const api = () => {
    const tauri = host.__TAURI__;
    if (!tauri?.dialog || !tauri?.fs || !tauri?.window) {
      throw new Error(
        "The desktop bridge is unavailable. Rebuild PlasmidCraft with its native plugins.",
      );
    }
    return tauri;
  };

  async function pickFiles({ filters = OPEN_FILTERS, multiple = true } = {}) {
    if (!desktop) return null;
    const tauri = api();
    const picked = await tauri.dialog.open({
      multiple,
      directory: false,
      filters,
    });
    if (!picked) return [];
    return readPaths(Array.isArray(picked) ? picked : [picked]);
  }

  async function readPaths(paths) {
    const tauri = api();
    const files = [];
    for (const sourcePath of paths) {
      const name = sourcePath.split(/[\\/]/).at(-1);
      try {
        const metadata = await tauri.fs.stat(sourcePath);
        if (metadata.size > FILE_LIMIT)
          throw new Error("The maximum file size is 50 MB.");
        const bytes = await tauri.fs.readFile(sourcePath);
        if (bytes.byteLength > FILE_LIMIT)
          throw new Error("The maximum file size is 50 MB.");
        files.push({
          name,
          sourcePath,
          size: bytes.byteLength,
          arrayBuffer: async () =>
            bytes.buffer.slice(
              bytes.byteOffset,
              bytes.byteOffset + bytes.byteLength,
            ),
        });
      } catch (error) {
        files.push({ name, sourcePath, error: String(error.message || error) });
      }
    }
    return files;
  }

  async function saveFile(
    filename,
    text,
    {
      type = "text/plain",
      extensions = [filename.split(".").at(-1)],
      currentPath = null,
      project = null,
      forkContents = null,
    } = {},
  ) {
    if (desktop) {
      const tauri = api();
      const target =
        currentPath ||
        (await tauri.dialog.save({
          defaultPath: filename,
          filters: [{ name: "PlasmidCraft export", extensions }],
        }));
      if (!target) return { saved: false, path: null };
      const key = await projectKey(target);
      if (writes.has(key)) throw new Error("Another save to this file is in progress.");
      const owner = owners().find((d) => d.projectKey === key || d.projectPath === target);
      if (owner && owner !== project)
        throw new Error("That project is already open in a different tab. Choose a different filename.");
      if (project && !/\.pcraft$/i.test(target))
        throw new Error("Save this project with a .pcraft extension.");
      if (currentPath && project?.projectKey && key !== project.projectKey)
        throw new Error("PROJECT_CONFLICT: The destination now points to a different file.");
      writes.add(key);
      try {
        // A new destination gets a separate persistent identity. Re-selecting
        // the current file retains its original identity and conflict check.
        if (forkContents && project?.projectKey && key !== project.projectKey)
          text = forkContents();
        const bytes =
          typeof text === "string"
            ? new TextEncoder().encode(text)
            : text instanceof Uint8Array
              ? text
              : text instanceof ArrayBuffer
                ? new Uint8Array(text)
                : null;
        if (!bytes) throw new Error("Export data must be text or binary bytes.");
        if (bytes.length > FILE_LIMIT)
          throw new Error("The document exceeds the 50 MB file limit.");
        const invoke = tauri.core?.invoke;
        if (!invoke)
          throw new Error(
            "The native save service is unavailable. Open the latest PlasmidCraft app.",
          );
        const encodedPath = btoa(
          Array.from(new TextEncoder().encode(target), (b) =>
            String.fromCharCode(b),
          ).join(""),
        );
        const headers = { "x-plasmidcraft-path": encodedPath };
        const baseline = project ? await fingerprint(bytes) : null;
        if (owner && project) {
          if (!project.baseline) throw new Error("PROJECT_CONFLICT: Original version unknown.");
          headers["x-plasmidcraft-baseline"] = project.baseline;
        }
        await invoke("save_file_atomic", bytes, { headers });
        return { saved: true, path: target, key, baseline };
      } finally {
        writes.delete(key);
      }
    }
    const url = host.URL.createObjectURL(new host.Blob([text], { type }));
    const link = host.document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    host.setTimeout(() => host.URL.revokeObjectURL(url), 1000);
    return { saved: true, path: null };
  }

  async function confirmDiscard(message) {
    if (!desktop) return host.confirm(message);
    return api().dialog.confirm(message, {
      title: "Unsaved changes",
      kind: "warning",
      okLabel: "Discard Changes",
      cancelLabel: "Keep Editing",
    });
  }

  async function copyText(text) {
    if (!desktop) return host.navigator.clipboard.writeText(text);
    const clipboard = host.__TAURI__?.clipboardManager;
    if (!clipboard) throw new Error("Native clipboard support is unavailable.");
    return clipboard.writeText(text);
  }

  async function setTitle(title) {
    if (desktop) await api().window.getCurrentWindow().setTitle(title);
  }

  async function install({ hasUnsavedChanges, onMenu, onFiles, beforeClose, onCloseFailure, onError = () => {} }) {
    if (!desktop) return () => {};
    const tauri = api(),
      window = tauri.window.getCurrentWindow();
    let closing = false;
    const unlistenClose = await window.onCloseRequested(async (event) => {
      if (!hasUnsavedChanges() && !beforeClose) return;
      event.preventDefault();
      if (closing) return;
      closing = true;
      try {
        if (
          beforeClose ? await beforeClose() : await confirmDiscard(
            "Save your PlasmidCraft documents and export any unsaved workspace libraries before quitting. Discard unsaved changes?",
          )
        ) {
          await window.destroy();
        }
      } catch (error) {
        onCloseFailure?.();
        onError(error);
      } finally {
        closing = false;
      }
    });
    const unlistenMenu = await tauri.event.listen(
      "plasmidcraft-menu",
      (event) => onMenu(event.payload),
    );
    let unlistenFiles = () => {};
    if (onFiles) {
      // Listen before draining: cold-start events stay queued until the UI is ready.
      // Serialize drains so repeated OS events cannot race document imports.
      let opening = Promise.resolve();
      const drain = () => {
        opening = opening.then(async () => {
          const paths = await tauri.core.invoke("take_open_documents");
          if (paths?.length) await onFiles(await readPaths(paths));
        }).catch(onError);
        return opening;
      };
      unlistenFiles = await tauri.event.listen("plasmidcraft-open-documents", drain);
      await drain();
    }
    return () => {
      unlistenClose();
      unlistenMenu();
      unlistenFiles();
    };
  }

  async function closeWindow() {
    if (desktop) await api().window.getCurrentWindow().close();
  }
  async function aiInvoke(command, args = {}) {
    if (!desktop)
      throw new Error(
        "AI connections require the current PlasmidCraft desktop app.",
      );
    const invoke = host.__TAURI__?.core?.invoke;
    if (!invoke)
      throw new Error(
        "The AI desktop bridge is unavailable. Open the latest preview app.",
      );
    return invoke(command, args);
  }
  return {
    desktop,
    projectKey,
    trackProjects(getDocuments) { owners = getDocuments; },
    isWriting(key) { return writes.has(key); },
    pickFiles,
    saveFile,
    confirmDiscard,
    copyText,
    setTitle,
    install,
    closeWindow,
    setInterfaceScale: async percent => {
      if (desktop && typeof host.__TAURI_INTERNALS__?.invoke === "function")
        return aiInvoke("set_interface_scale",{percent});
      // Isolated engine fixtures do not expose the native WebView zoom command.
      if (host.document) {
        const sheet = host.document.documentElement;
        sheet.style.zoom = String(percent / 100);
        host.document.body.style.height = (10000 / percent) + "vh";
      }
    },
    checkForUpdate: (includePrerelease = false) => aiInvoke("check_for_update", { includePrerelease }),
    openUpdateDownload: (version) => aiInvoke("open_update_download", { version }),
    blastSubmit: (query) => aiInvoke("blast_submit", { query }),
    blastOpenResults: (rid) => aiInvoke("blast_open_results", { rid }),
    aiConnect: (connection, { remember = true, model = "" } = {}) =>
      aiInvoke("ai_connect", { connection, remember, model }),
    aiListModels: (connection = null) =>
      aiInvoke("ai_list_models", { connection }),
    aiRestoreSaved: () => aiInvoke("ai_restore_saved"),
    aiForgetSaved: () => aiInvoke("ai_forget_saved"),
    aiDisconnect: () => aiInvoke("ai_disconnect"),
    aiCancel: () => aiInvoke("ai_cancel"),
    aiRequest: (request) => aiInvoke("ai_request", request),
    aiCompute: (request) => aiInvoke("ai_compute", request),
    chatGPTStatus: () => aiInvoke("chatgpt_status"),
    chatGPTRestore: () => aiInvoke("chatgpt_restore"),
    chatGPTSignIn: (registrationId) =>
      aiInvoke("chatgpt_sign_in", { registrationId: registrationId || null }),
    chatGPTCancel: () => aiInvoke("chatgpt_cancel"),
    chatGPTActivate: (registrationId) =>
      aiInvoke("chatgpt_activate", { registrationId }),
    chatGPTModels: (registrationId) =>
      aiInvoke("chatgpt_models", { registrationId }),
    chatGPTSignOut: (registrationId) =>
      aiInvoke("chatgpt_sign_out", { registrationId }),
    aiOpenSite: async (site) => {
      if (desktop) return aiInvoke("ai_open_site", { site });
      const sites = {
        chatgpt: "https://chatgpt.com/",
        codex: "https://chatgpt.com/codex",
        claude: "https://claude.ai/",
        gemini: "https://gemini.google.com/",
        "dashboard-openai": "https://platform.openai.com/api-keys",
        "dashboard-anthropic": "https://platform.claude.com/settings/keys",
        "dashboard-gemini": "https://aistudio.google.com/api-keys",
      };
      if (!Object.hasOwn(sites, site)) throw new Error("Unknown AI website.");
      host.open(sites[site], "_blank", "noopener,noreferrer");
    },
  };
}
