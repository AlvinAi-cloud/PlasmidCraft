import { ConversationAttachments, conversationHistory } from "./ai-conversation.mjs";
import {
  showFloatingDialog,
  prepareFloatingDialogHeader,
} from "./floating-dialog.mjs";
import {
  AI_PROVIDERS,
  aiPrompt,
  aiResponseText,
} from "./ai.mjs";
import { recordToken } from "./workflow-common.mjs";
import { parseProject, serializeProject } from "./project.mjs";
import {
  CONNECTED_SYSTEM,
  ConnectedWorkspace,
  MAX_AI_TEMPLATES,
  connectedReply,
} from "./ai-tools.mjs";
import { CODON_USAGE } from "./codon-usage.mjs";
const $ = (s) => document.querySelector(s),
  e = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const button = (label, action, extra = "") =>
  `<button class="button" data-ai="${action}" ${extra}>${label}</button>`;
function toolOutput(output, index) {
  if (output.kind === "code")
    return `<details class="ai-compute-code"><summary>${e(output.name)} · algorithm</summary><pre><code>${e(output.code)}</code></pre>${button("Save code…", "save-output-" + index)}</details>`;
  if (output.kind === "report")
    return `<details class="ai-compute-report" open><summary>${e(output.name)}</summary><p class="ai-report-text">${e(output.text)}</p>${output.columns.length ? `<div class="ai-report-table"><table class="data-table"><thead><tr>${output.columns.map((c) => `<th>${e(c)}</th>`).join("")}</tr></thead><tbody>${output.rows.slice(0, 100).map((r) => `<tr>${r.map((v) => `<td>${e(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="analysis-note">${output.rows.length > 100 ? `Showing 100 of ${output.rows.length} rows. Export includes all rows.` : `${output.rows.length} rows.`}</p>${button("Export table CSV…", "save-table-" + index)}` : ""}${button("Save report JSON…", "save-output-" + index)}</details>`;
  return `<details><summary>${e(output.name)}</summary>${(output.primers || []).map((p) => `<p>${e(p.name)}<br><code class="table-sequence">${e(p.sequence)}</code></p>`).join("")}</details>`;
}
function preferenceEndpoint(provider, value) {
  const fallback =
    AI_PROVIDERS.find((p) => p.id === provider)?.endpoint ||
    AI_PROVIDERS[0].endpoint;
  if (
    provider !== "compatible" ||
    typeof value !== "string" ||
    value.length > 2048
  )
    return fallback;
  try {
    const url = new URL(value);
    if (
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    )
      return value;
  } catch {}
  return fallback;
}
export class AiUI {
  constructor(api) {
    this.api = api;
    this.open = false;
    this.settingsOpen = false;
    this.remember = true;
    this.savedConnection = false;
    this.sessionDisconnected = false;
    this.restoring = false;
    this.connectionNotice = "";
    this.messages = [];
    this.operations = [];
    this.resultDocuments = [];
    this.toolOutputs = [];
    this.attachedIds = new Set();
    this.historyStore = "plasmidcraft.ai.conversation.v2";
    this.conversationAttachments = new ConversationAttachments();
    this.historyDocId = null;
    this.historyKey = null;
    this.historyEpoch = 0;
    this.connectedIncludeDna = true;
    this.cloudFallback = true;
    this.accountId = "";
    this.provider = "openai";
    this.endpoint = AI_PROVIDERS[0].endpoint;
    this.model = "";
    try {
      const saved = JSON.parse(
        localStorage.getItem("plasmidcraft.ai.preferences") || "null",
      );
      if (saved && AI_PROVIDERS.some((p) => p.id === saved.provider)) {
        this.connectedIncludeDna = true;
        this.accountId =
          typeof saved.accountId === "string"
            ? saved.accountId.slice(0, 256)
            : "";
        this.provider = saved.provider;
        this.endpoint = preferenceEndpoint(this.provider, saved.endpoint);
        this.model =
          typeof saved.model === "string" ? saved.model.slice(0, 256) : "";
      }
    } catch {}
    this.goal = "";
    this.prompt = "";
    this.error = "";
    this.connection = null;
    this.epoch = 0;
    this.pending = false;
    this.authBusy = false;
    this.authStatus = "";
    this.accounts = [];
    this.models = [];
    this.apiModels = [];
    this.modelManual = false;
    this.modelLoading = false;
    this.modelError = "";
    this.modelEpoch = 0;
    this.modelTimer = null;
    this.chatNotice = "";
    this.accountOpen = false;
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (event.target.closest('#ai-settings-dialog [data-ai="connect"]')) {
          // A model-list response must not move Connect between press and release.
          clearTimeout(this.modelTimer);
          this.modelEpoch++;
          this.modelLoading = false;
        }
      },
      true,
    );
    document.addEventListener("keydown", (event) => {
      if (event.target.id === "ai-goal" && (event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        if (!document.querySelector('[data-ai="send"]')?.disabled) this.action("send");
      }
    });
    document.addEventListener("input", (event) => {
      if (!event.target.closest("#ai-workspace, #ai-settings-dialog")) return;
      this.read();
      if (event.target.matches("[data-ai-template]")) this.refreshTemplatePicker();
      if (["ai-key", "ai-endpoint"].includes(event.target.id)) {
        this.invalidateApiModels();
        if (!this.modelManual && $("#ai-key")?.value.trim())
          this.modelTimer = setTimeout(() => this.loadApiModels(), 900);
      }
    });
    document.addEventListener("change", (event) => {
      if (event.target.id === "ai-model-manual") {
        this.read();
        this.modelManual = event.target.checked;
        this.refreshApiModelControl();
      } else if (event.target.id === "ai-key") {
        clearTimeout(this.modelTimer);
        if (
          event.target.value.trim() &&
          !this.modelManual &&
          !this.apiModels.length &&
          !this.modelError
        )
          this.modelTimer = setTimeout(() => this.loadApiModels(), 900);
      } else if (event.target.id === "ai-chatgpt-account") {
        this.read();
        this.accountId = event.target.value;
        this.models = [];
        if (this.provider === "chatgpt") this.model = "";
        this.render();
      } else if (event.target.id === "ai-provider") {
        this.invalidateApiModels();
        this.modelManual = false;
        if ($("#ai-key")) $("#ai-key").value = "";
        this.provider = event.target.value;
        this.endpoint = AI_PROVIDERS.find(
          (p) => p.id === this.provider,
        ).endpoint;
        this.model = "";
        this.render();
      }
    });
    window.addEventListener("online", () => {
      if (
        this.provider === "chatgpt" &&
        !this.connection &&
        !this.restoring &&
        !this.sessionDisconnected &&
        !this.authBusy &&
        !this.pending
      )
        this.restoreSavedConnection();
    });
    this.restoreSavedConnection();
  }
  read() {
    if (!$("#ai-workspace") && !this.settingsOpen) return;
    for (const key of ["model", "endpoint", "goal"])
      if ($("#ai-" + key)) this[key] = $("#ai-" + key).value;
    if ($("#ai-remember")) this.remember = $("#ai-remember").checked;
    this.accountOpen = $("#ai-account-details")?.open ?? this.accountOpen;
    if (document.querySelector("[data-ai-template]"))
      this.attachedIds = new Set(
        [...document.querySelectorAll("[data-ai-template]:checked")].map(
          (el) => el.dataset.aiTemplate,
        ),
      );
    this.savePreferences();
    if ($("#ai-summary-detail"))
      $("#ai-summary-detail").textContent = this.connectionSummary();
  }
  savePreferences() {
    try {
      localStorage.setItem(
        "plasmidcraft.ai.preferences",
        JSON.stringify({
          provider: this.provider,
          accountId: this.accountId,
          endpoint: preferenceEndpoint(this.provider, this.endpoint),
          model: this.model,
          connectedIncludeDna: this.connectedIncludeDna,
          cloudFallback: this.cloudFallback,
        }),
      );
    } catch {}
  }
  async restoreSavedConnection() {
    if (!this.api.platform.desktop || this.restoring) return;
    const epoch = this.epoch;
    const useChatGPT = this.provider === "chatgpt";
    if (
      useChatGPT
        ? !this.api.platform.chatGPTRestore
        : !this.api.platform.aiRestoreSaved
    )
      return;
    this.restoring = true;
    try {
      if (useChatGPT) {
        const status = await this.api.platform.chatGPTRestore();
        if (epoch !== this.epoch) return;
        this.read();
        if (status && Array.isArray(status.accounts)) {
          this.accounts = status.accounts;
          this.chatNotice = status.notice || "";
          this.connectionNotice = status.notice || "";
          const account = status.accounts.find((a) => a.id === status.activeId);
          if (account?.planEnabled) {
            this.accountId = status.activeId;
            this.provider = "chatgpt";
            this.endpoint = "https://api.openai.com/v1";
            this.connection = {
              provider: "chatgpt",
              endpoint: this.endpoint,
              accountId: status.activeId,
              planEnabled: true,
            };
            // Preserve the last chosen model even while offline or before a
            // metadata refresh; restoring never makes an inference request.
            this.models = this.model
              ? [{ slug: this.model, display_name: this.model }]
              : [];
            this.savePreferences();
            if (!this.model)
              this.refreshRestoredChatGPTModels(status.activeId, epoch);
          }
        }
      } else {
        const saved = await this.api.platform.aiRestoreSaved();
        if (epoch !== this.epoch) return;
        this.read();
        if (saved) {
          const same =
            this.provider === saved.provider &&
            this.endpoint === saved.endpoint;
          this.provider = saved.provider;
          this.endpoint = saved.endpoint;
          if (!same || !this.model) this.model = saved.model || "";
          this.connection = saved;
          this.savedConnection = !!saved.remembered;
          this.savePreferences();
        }
      }
    } catch (error) {
      if (epoch !== this.epoch) return;
      if (!useChatGPT) this.savedConnection = true;
      this.connectionNotice = String(error.message || error);
    } finally {
      this.restoring = false;
      if (epoch === this.epoch && (this.open || this.settingsOpen))
        this.render();
    }
  }
  async refreshRestoredChatGPTModels(accountId, epoch) {
    try {
      const models = await this.api.platform.chatGPTModels(accountId);
      if (epoch !== this.epoch || this.connection?.accountId !== accountId)
        return;
      if (Array.isArray(models) && models.length) {
        this.read();
        this.models = models;
        if (this.open || this.settingsOpen) this.render();
      }
    } catch {
      // Keep the saved model/session on temporary metadata/network failure.
    }
  }
  toggle() {
    if (this.open) this.close();
    else this.show();
  }
  close() {
    this.read();
    this.open = false;
    this.cancel();
    $("#ai-panel").hidden = true;
    $("#ai-panel-body").innerHTML = "";
    document.body.classList.remove("ai-panel-open");
    $("#ai-assistant-button")?.setAttribute("aria-expanded", "false");
  }
  show(mode = "assistant") {
    this.read();
    if (["settings", "account"].includes(mode)) {
      this.showSettings(mode === "account");
      return;
    }
    if ($("#ai-settings-dialog")?.open) $("#ai-settings-dialog").close();
    if (
      this.provider === "chatgpt" &&
      !this.connection &&
      !this.restoring &&
      !this.sessionDisconnected
    )
      this.restoreSavedConnection();
    this.open = true;
    this.render();
  }
  showSettings(account = false) {
    this.read();
    this.settingsOpen = true;
    if (account) this.accountOpen = true;
    let dialog = $("#ai-settings-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "ai-settings-dialog";
      dialog.className = "ai-settings-dialog";
      dialog.setAttribute("aria-labelledby", "ai-settings-title");
      dialog.addEventListener("close", () => {
        this.read();
        this.settingsOpen = false;
        this.modelEpoch++;
        clearTimeout(this.modelTimer);
        this.modelLoading = false;
        if (!this.connection) this.apiModels = [];
        dialog.innerHTML = "";
        if (this.authBusy) this.cancel();
        if (this.open) this.render();
      });
      document.body.append(dialog);
    }
    this.renderSettings();
    if (!dialog.open) showFloatingDialog(dialog);
    this.loadAccountStatus();
    if (
      this.connection &&
      this.provider !== "chatgpt" &&
      !this.apiModels.length &&
      !this.modelLoading
    )
      this.loadApiModels();
  }
  renderSettings() {
    if (!this.settingsOpen) return;
    const key = $("#ai-key")?.value || "";
    const provider = AI_PROVIDERS.find((p) => p.id === this.provider),
      locked =
        this.connection || this.pending || this.authBusy || this.restoring,
      disabled =
        this.pending || this.authBusy || this.restoring ? "disabled" : "";
    $("#ai-settings-dialog").innerHTML =
      `<div class="modal-header"><h2 id="ai-settings-title">AI accounts and models</h2>${button("Done", "settings-close")}</div><div class="modal-body"><details id="ai-connection-details" open><summary>Connection and model</summary><p>Configure this once, then use AI Assistant for conversations and direct app operations. Enter your API key once. PlasmidCraft saves your provider, key and selected model on this computer and reconnects automatically when the app starts. No prompt or DNA is sent during reconnect.</p><p class="analysis-note">API keys use the provider’s API billing. ChatGPT login uses eligible account access; Other providers use API keys.</p><details id="ai-account-details" ${this.accountOpen || this.provider === "chatgpt" ? "open" : ""}><summary>ChatGPT account login</summary>${this.chatGPTPanel()}</details><div class="ai-controls"><label>Provider<select id="ai-provider" ${locked ? "disabled" : ""}>${AI_PROVIDERS.map((p) => `<option value="${p.id}" ${p.id === this.provider ? "selected" : ""}>${e(p.name)}</option>`).join("")}</select></label><label>API base URL<input id="ai-endpoint" value="${e(this.endpoint)}" ${this.provider !== "compatible" || locked ? "disabled" : ""}></label>${this.provider === "chatgpt" ? this.chatGPTModelControl(disabled) : this.apiModelControl(disabled)}${!this.connection && this.provider !== "chatgpt" ? `<label>API key<input id="ai-key" type="password" autocomplete="off" spellcheck="false" ${!this.api.platform.desktop ? "disabled" : ""}></label>` : ""}</div>${!this.connection && this.provider !== "chatgpt" ? `<label class="check-label"><input id="ai-remember" type="checkbox" ${this.remember ? "checked" : ""} ${disabled}>Remember this connection on this computer</label>` : ""}<div class="wf-actions">${button(this.remember ? "Save and connect" : "Connect for this session", "connect", this.api.platform.desktop && !locked && this.provider !== "chatgpt" ? "" : "disabled")}${button(this.provider === "chatgpt" ? "Disconnect assistant (keep saved session)" : "Disconnect for now", "disconnect", this.connection && !disabled ? "" : "disabled")}${button(this.provider === "chatgpt" ? "Test model (uses plan quota)" : "Test connection (small API request)", "test", this.connection && !disabled && (this.provider !== "chatgpt" || this.connection.planEnabled) ? "" : "disabled")}${this.savedConnection ? button("Forget saved connection", "forget", disabled) : ""}${provider.dashboard ? button("Open provider API-key page", "dashboard") : ""}</div><p id="ai-connection-status">${this.connection ? `${this.provider === "chatgpt" ? `ChatGPT account: ${e(this.accounts.find((a) => a.id === this.connection.accountId)?.label || this.connection.accountId)} · ${this.connection.planEnabled ? "Plan permission granted. Choose a model." : "Plan permission missing; reauthorize before use."}` : `Configured: ${e(this.connection.provider)} at ${e(this.connection.endpoint)}. ${this.connection.remembered ? " Saved on this computer." : " Session only."} Sending a request verifies credentials/model access.`}` : this.api.platform.desktop ? (this.savedConnection ? "Disconnected for now. The saved API connection will reconnect at next app launch; use Forget saved connection to remove it." : "Enter your API key and choose Save and connect. The connection will be restored automatically on later launches.") : "Development UI preview. Open the packaged desktop app to connect a provider."}</p></details><p class="analysis-note">${e(this.connectionNotice)}</p><p role="status">${this.restoring ? "Restoring saved AI connection…" : this.pending ? "Waiting for provider…" : ""}</p><p class="modal-error" role="alert">${e(this.error)}</p>${this.authBusy || this.pending ? button("Cancel sign-in / request", "cancel") : ""}</div>`;
    if ($("#ai-key")) $("#ai-key").value = key;
    prepareFloatingDialogHeader($("#ai-settings-dialog"));
  }
  refreshContext() {
    if (!this.open) return;
    if (!this.pending) this.loadLocalConversation();
    this.refreshTemplatePicker();
    const retained = $("#ai-retained-context");
    if (retained) {
      const records = [...this.conversationAttachments.records.values()];
      retained.textContent = records.length ? `${records.length} attached plasmid${records.length === 1 ? "" : "s"} retained in this conversation` : "";
      retained.title = records.map((r) => r.name).join(" · ");
    }
    const source = this.api.active(),
      selection = this.api.selection();
    const live = $("#ai-live-context");
    if (live)
      live.textContent = source
        ? `Working on: ${source.name}${selection ? ` · selected bases ${selection.start + 1}–${selection.end}` : ""}`
        : "Working on: no plasmid open";
  }
  refreshTemplatePicker() {
    const picker = $("#ai-template-options");
    if (!picker) return;
    const documents = (this.api.documents?.() || []).filter(
      (d) => d.id !== this.api.active()?.id && !d.trace,
    );
    const openIds = new Set((this.api.documents?.() || []).map((d) => d.id));
    this.attachedIds = new Set([...this.attachedIds].filter((id) => openIds.has(id)));
    const selected = documents.filter((d) => this.attachedIds.has(d.id));
    const locked = this.pending || this.authBusy || this.restoring || this.historyLoading;
    const html = documents.map((d) => {
      const checked = this.attachedIds.has(d.id);
      const tooLong = d.sequence.length > 40000;
      const retained = this.conversationAttachments.records.has(d.id);
      return `<label class="check-label"><input type="checkbox" data-ai-template="${e(d.id)}" ${checked ? "checked" : ""} ${locked || tooLong || (!checked && selected.length >= MAX_AI_TEMPLATES) ? "disabled" : ""}><span>${e(d.name)} · ${d.sequence.length.toLocaleString()} bp${retained ? " · in conversation" : ""}${tooLong ? " · exceeds 40,000 bp limit" : ""}</span></label>`;
    }).join("") || "<p>Open another plasmid with File → Open Sequence to attach it here.</p>";
    // Do not replace live checkboxes on each editor refresh: preserve keyboard focus.
    if (picker.dataset.content !== html) {
      const focused = picker.contains(document.activeElement) ? document.activeElement.dataset.aiTemplate : null;
      picker.innerHTML = html;
      picker.dataset.content = html;
      if (focused) [...picker.querySelectorAll("input")].find((el) => el.dataset.aiTemplate === focused)?.focus({ preventScroll: true });
    }
    $("#ai-attachment-count").textContent = selected.length ? `(${selected.length} attached)` : "";
    const chips = $("#ai-pending-attachments");
    const chipHtml = selected.map((d) => `<button class="ai-attachment-chip" data-ai="remove-attachment-${e(d.id)}" title="${e(d.name)}" aria-label="Remove ${e(d.name)} from this message" ${locked ? "disabled" : ""}>${e(d.name)} <span aria-hidden="true">×</span></button>`).join("");
    if (chips && chips.dataset.content !== chipHtml) {
      chips.innerHTML = chipHtml;
      chips.dataset.content = chipHtml;
    }
  }
  connectionSummary() {
    if (this.restoring) return "Restoring saved AI connection…";
    if (!this.connection)
      return (
        this.connectionNotice ||
        "No provider connected · set up through AI → Accounts and Models…"
      );
    const provider =
      AI_PROVIDERS.find((p) => p.id === this.connection.provider)?.name ||
      this.connection.provider;
    const access =
      this.connection.provider === "chatgpt"
        ? this.connection.planEnabled
          ? "Plan permission granted"
          : "Plan permission needed"
        : this.connection.remembered
          ? "Saved on this device · access checked when you send"
          : "Session connection · access checked when you send";
    return `${provider} · ${this.model || "Choose a model"} · ${access}`;
  }
  async loadAccountStatus() {
    if (!this.api.platform.desktop || !this.api.platform.chatGPTStatus) return;
    const epoch = this.epoch;
    try {
      const status = await this.api.platform.chatGPTStatus();
      if (epoch !== this.epoch || !this.settingsOpen) return;
      if (!status || !Array.isArray(status.accounts)) return;
      this.read();
      this.accounts = status.accounts;
      this.chatNotice = status.notice || "";
      if (!this.accounts.some((a) => a.id === this.accountId))
        this.accountId = status.activeId || this.accounts[0]?.id || "";
      const panel = $("#chatgpt-account-panel");
      if (panel) panel.outerHTML = this.chatGPTPanel();
    } catch (error) {
      if (epoch === this.epoch && this.settingsOpen) {
        this.read();
        this.chatNotice = String(error.message || error);
        const panel = $("#chatgpt-account-panel");
        if (panel) panel.outerHTML = this.chatGPTPanel();
      }
    }
  }
  chatGPTPanel() {
    const disabled =
      this.pending ||
      this.authBusy ||
      this.restoring ||
      !this.api.platform.desktop
        ? "disabled"
        : "";
    return `<section class="data-card" id="chatgpt-account-panel"><h3>Use your ChatGPT account</h3><p>Sign in on OpenAI’s website and authorize PlasmidCraft. Eligible accounts can use their ChatGPT plan without an API key. Availability, models and plan limits are controlled by OpenAI. No plasmid data is sent during sign-in.</p><div class="wf-actions">${button("Continue with ChatGPT", "chatgpt-new", disabled)}</div><label>Saved ChatGPT registration<select id="ai-chatgpt-account" ${disabled}><option value="">Add an account…</option>${this.accounts.map((a) => `<option value="${e(a.id)}" ${a.id === this.accountId ? "selected" : ""}>${e(a.label)}${a.savedSession ? "" : " · sign-in may be needed"}</option>`).join("")}</select></label><div class="wf-actions">${button("Use saved session", "chatgpt-use", this.accountId && !disabled ? "" : "disabled")}${button("Sign in again / grant plan access", "chatgpt-reauth", this.accountId && !disabled ? "" : "disabled")}${button("Sign out selected account", "chatgpt-out", this.accountId && !disabled ? "" : "disabled")}${button("Reload active account models", "chatgpt-models", this.connection?.provider === "chatgpt" && !disabled ? "" : "disabled")}</div><p id="chatgpt-account-status">${e(this.authStatus || this.chatNotice || "The last-used ChatGPT account reconnects automatically when the app starts. Sessions are saved on this computer and renewed when needed.")}</p></section>`;
  }
  invalidateApiModels() {
    clearTimeout(this.modelTimer);
    this.modelEpoch++;
    this.modelLoading = false;
    this.apiModels = [];
    this.modelError = "";
    this.refreshApiModelControl();
  }
  apiModelControl(disabled = "") {
    const current =
      this.model && !this.apiModels.some((m) => m.id === this.model);
    return `<div id="ai-api-model-control"><label>${this.modelManual ? "Model ID" : "Available API models"}${this.modelManual ? `<input id="ai-model" value="${e(this.model)}" placeholder="Enter a model ID" ${disabled}>` : `<select id="ai-model" ${disabled || this.modelLoading ? "disabled" : ""}><option value="">${this.modelLoading ? "Loading available models…" : "Select a model…"}</option>${current ? `<option value="${e(this.model)}" selected>Saved / manual model: ${e(this.model)}</option>` : ""}${this.apiModels.map((m) => `<option value="${e(m.id)}" ${this.model === m.id ? "selected" : ""}>${e(m.name === m.id ? m.id : `${m.name} · ${m.id}`)}</option>`).join("")}</select>`}</label><label class="check-label"><input id="ai-model-manual" type="checkbox" ${this.modelManual ? "checked" : ""} ${disabled}>Enter a model ID manually</label>${button("Refresh model list", "models-refresh", disabled || this.modelLoading || !this.api.platform.desktop ? "disabled" : "")}<p class="analysis-note" id="ai-model-status" role="status">${e(this.modelError || (this.modelLoading ? "Loading model metadata; no DNA or prompts are sent." : this.apiModels.length ? `${this.apiModels.length} provider models. Choose a text-generation model; Send or Test checks endpoint access.` : "The model list loads after you enter your API key. Local servers without a key can use Refresh model list."))}</p></div>`;
  }
  refreshApiModelControl() {
    const control = $("#ai-api-model-control");
    if (control)
      control.outerHTML = this.apiModelControl(
        this.pending || this.authBusy || this.restoring ? "disabled" : "",
      );
  }
  async loadApiModels() {
    clearTimeout(this.modelTimer);
    if (
      !this.settingsOpen ||
      this.provider === "chatgpt" ||
      this.modelLoading ||
      !this.api.platform.desktop
    )
      return;
    this.read();
    const key = $("#ai-key")?.value || "";
    if (!this.connection && !key.trim() && this.provider !== "compatible")
      return;
    const epoch = ++this.modelEpoch;
    this.modelLoading = true;
    this.modelError = "";
    this.refreshApiModelControl();
    try {
      const result = await this.api.platform.aiListModels(
        this.connection
          ? null
          : { provider: this.provider, endpoint: this.endpoint, apiKey: key },
      );
      if (epoch !== this.modelEpoch || !this.settingsOpen) return;
      if (!Array.isArray(result?.models))
        throw new Error(
          "This endpoint did not return a model list. You can enter the model ID manually.",
        );
      this.apiModels = result.models;
      this.modelError = result.truncated
        ? "Showing the first 1,000 models or ten pages; a model ID can also be entered manually."
        : this.apiModels.length
          ? ""
          : "No compatible models were returned. Check your key permissions or enter a model ID manually.";
    } catch (error) {
      if (epoch !== this.modelEpoch || !this.settingsOpen) return;
      this.modelError = String(error.message || error);
    } finally {
      if (epoch === this.modelEpoch) {
        this.modelLoading = false;
        this.refreshApiModelControl();
      }
    }
  }
  chatGPTModelControl(disabled) {
    const current =
      this.model && !this.models.some((m) => m.slug === this.model);
    return `<label>ChatGPT account model<select id="ai-model" ${disabled}><option value="">Choose an available account model…</option>${current ? `<option value="${e(this.model)}" selected>Saved model: ${e(this.model)}</option>` : ""}${this.models.map((m) => `<option value="${e(m.slug)}" ${this.model === m.slug ? "selected" : ""}>${e(m.display_name)}</option>`).join("")}</select></label>`;
  }
  async accountAction(action) {
    const epoch = ++this.epoch;
    this.authBusy = true;
    this.authStatus =
      action === "chatgpt-new" || action === "chatgpt-reauth"
        ? "Waiting for ChatGPT authorization in your browser…"
        : "Updating ChatGPT account…";
    this.render();
    try {
      let status;
      if (action === "chatgpt-new" || action === "chatgpt-reauth")
        status = await this.api.platform.chatGPTSignIn(
          action === "chatgpt-reauth" ? this.accountId : null,
        );
      else if (action === "chatgpt-use")
        status = await this.api.platform.chatGPTActivate(this.accountId);
      else if (action === "chatgpt-out")
        status = await this.api.platform.chatGPTSignOut(this.accountId);
      else if (action === "chatgpt-models") {
        const id = this.connection?.accountId;
        if (!id) throw new Error("Activate a ChatGPT account first.");
        const models = await this.api.platform.chatGPTModels(id);
        if (epoch !== this.epoch) return;
        this.models = models;
        if (!models.some((m) => m.slug === this.model)) this.model = "";
      }
      if (epoch !== this.epoch) return;
      if (status) {
        this.sessionDisconnected = action === "chatgpt-out";
        this.connectionNotice = "";
        this.accounts = status.accounts;
        this.chatNotice = status.notice || "";
        if (action === "chatgpt-out") {
          if (
            this.connection?.provider === "chatgpt" &&
            this.connection.accountId === this.accountId
          ) {
            this.connection = null;
            this.models = [];
            this.model = "";
          }
        } else if (status.activeId) {
          this.accountId = status.activeId;
          const a = this.accounts.find((a) => a.id === status.activeId);
          this.provider = "chatgpt";
          this.endpoint = "https://api.openai.com/v1";
          this.connection = {
            provider: "chatgpt",
            endpoint: this.endpoint,
            accountId: status.activeId,
            planEnabled: !!a?.planEnabled,
          };
          this.model = "";
          this.models = [];
                if (a?.planEnabled) {
            this.models = await this.api.platform.chatGPTModels(
              status.activeId,
            );
            if (epoch !== this.epoch) return;
            if (!this.models.length)
              this.chatNotice =
                "This account returned no available models. Check eligibility or reload later.";
          }
        }
      }
    } catch (error) {
      if (epoch !== this.epoch) return;
      this.error = String(error.message || error);
    } finally {
      if (epoch === this.epoch) {
        this.authBusy = false;
        this.authStatus = "";
      }
    }
    if (epoch === this.epoch) this.savePreferences();
    if (epoch === this.epoch && this.settingsOpen) this.render();
  }
  render() {
    this.renderSettings();
    if (this.open) this.renderConnected();
  }
  loadLocalConversation() {
    if (this.historyKey) return;
    this.historyKey = crypto.randomUUID();
    try {
      const entry = JSON.parse(localStorage.getItem(this.historyStore) || "null");
      if (entry?.version !== 2) return;
      const attachments = new ConversationAttachments((entry.attachments || []).map(({ id, project }) => ({ ...parseProject(project), id })));
      this.messages = (entry.messages || []).filter((m) => ["user", "assistant"].includes(m.role) && typeof m.text === "string").slice(-200).map((m) => ({ role: m.role, text: m.text.slice(0, 12000) }));
      this.operations = (entry.operations || []).filter((o) => typeof o.detail === "string").slice(-24);
      this.conversationAttachments = attachments;
      this.historyKey = typeof entry.id === "string" ? entry.id : this.historyKey;
      this.operationStatus = this.operations.length ? "Restored saved operation history." : "No operations yet.";
    } catch {
      this.historyNotice = "Saved conversation could not be restored.";
    }
  }
  persistConversation() {
    try {
      localStorage.setItem(this.historyStore, JSON.stringify({
        version: 2, id: this.historyKey, messages: this.messages.slice(-200),
        operations: this.operations.slice(-24).map(({ tool, detail, status }) => ({ tool, detail, status })),
        attachments: [...this.conversationAttachments.records].map(([id, r]) => ({ id, project: serializeProject(r) })),
      }));
      this.historyNotice = "";
    } catch {
      this.historyNotice = "Conversation could not be saved on this device.";
    }
  }
  renderConnected() {
    this.loadLocalConversation();
    const locked =
      this.pending || this.authBusy || this.restoring || this.historyLoading;
    const disabled = locked ? "disabled" : "";
    const canSend =
      this.connection &&
      this.model &&
      !locked &&
      (this.provider !== "chatgpt" || this.connection.planEnabled);
    const panel = $("#ai-panel-body"),
      scroll = $("#ai-conversation-scroll")?.scrollTop,
      operationScroll = $("#ai-operations-scroll")?.scrollTop,
      composerScroll = $(".ai-composer-fields")?.scrollTop,
      openDetails = [
        ...panel.querySelectorAll(".ai-connected-composer details[open]"),
      ].map((el) => el.id || el.className);
    panel.innerHTML = `<div id="ai-workspace" data-connected="true" data-ai-view="conversation"><section id="ai-history-section" class="ai-internal-section" aria-labelledby="ai-history-heading"><h3 id="ai-history-heading" class="ai-region-heading">Conversation history</h3><div class="ai-connected-scroll" id="ai-conversation-scroll"><section class="ai-conversation-log" aria-label="Conversation history">${
      [...this.messages]
        .reverse()
        .map(
          (m) =>
            `<article class="ai-message ${m.role}"><strong>${m.role === "user" ? "You" : "AI"}</strong><p>${e(m.text)}</p></article>`,
        )
        .join("") ||
      "<p>Your conversation will appear here.</p>"
    }</section></div></section><section class="ai-connected-composer" aria-labelledby="ai-input-heading"><h3 id="ai-input-heading" class="ai-region-heading">Message input</h3><div class="ai-composer-fields"><p id="ai-live-context" class="ai-working-document"></p><p id="ai-retained-context" class="ai-context-count"></p><textarea id="ai-goal" aria-labelledby="ai-input-heading" placeholder="Describe your design or ask a question…" title="⌘/Ctrl+Enter to send; Enter for a new line" rows="4" ${disabled}>${e(this.goal)}</textarea><div id="ai-pending-attachments" class="ai-attachment-chips" aria-label="Plasmids attached to this message"></div><details class="ai-template-picker"><summary>Attach plasmids <span id="ai-attachment-count"></span></summary><div id="ai-template-options" role="group" aria-label="Available open plasmids"></div></details></div><div class="wf-actions">${button("Send", "send", canSend ? "" : "disabled")}${button("Stop", "cancel", this.pending ? "" : "disabled")}${button("Clear conversation", "new-chat", this.historyLoading ? "disabled" : "")}</div></section><section id="ai-operations" class="ai-internal-section" tabindex="-1" aria-labelledby="ai-operations-heading"><h3 id="ai-operations-heading" class="ai-region-heading">Operations and results</h3><div class="ai-connected-scroll" id="ai-operations-scroll"><p class="ai-operation-connection"><strong>${this.connection ? "Connected" : "Not connected"}</strong><span id="ai-summary-detail">${e(this.connectionSummary())}</span></p><p role="status">${this.pending ? "Working on a separate copy…" : e(this.operationStatus || "No operations yet.")}</p><ol>${this.operations.map((o) => `<li class="ai-operation ${e(o.status)}"><strong>${e(String(o.tool || "Operation").replaceAll("_", " "))}</strong> · ${e(o.status)}<p>${e(o.detail)}</p></li>`).join("")}</ol>${this.resultDocuments.map((d, i) => `<div class="ai-result-link"><strong>${e(d.name)}</strong> · ${d.sequence.length.toLocaleString()} bp ${button("Open document", "result-" + i)}${button("Save .pcraft…", "save-result-" + i)}</div>`).join("")}${this.toolOutputs.map(toolOutput).join("")}<p class="analysis-note">${e(this.historyNotice)}</p><p id="ai-error" class="modal-error" role="alert">${e(this.error)}</p></div></section></div>`;
    $("#ai-panel").hidden = false;
    document.body.classList.add("ai-panel-open");
    $("#ai-assistant-button")?.setAttribute("aria-expanded", "true");
    this.refreshContext();
    if (scroll !== undefined)
      $("#ai-conversation-scroll").scrollTop =
        this.renderedMessageCount === this.messages.length ? scroll : 0;
    this.renderedMessageCount = this.messages.length;
    if (operationScroll !== undefined)
      $("#ai-operations-scroll").scrollTop = operationScroll;
    for (const el of panel.querySelectorAll(".ai-connected-composer details"))
      el.open = openDetails.includes(el.id || el.className);
    if (composerScroll !== undefined)
      $(".ai-composer-fields").scrollTop = composerScroll;
  }
  async sendConnected() {
    if (this.pending || this.historyLoading)
      throw new Error("Wait for the current request or history to finish.");
    if (!this.connection || !this.model.trim())
      throw new Error("Connect a provider and choose a model first.");
    this.prepare();
    const goal = this.goal,
      source = this.context.source,
      key = this.historyKey;
    const computationAbort = new AbortController();
    this.computationAbort = computationAbort;
    const selected = (this.api.documents?.() || []).filter((d) => d.id !== this.context.id && this.attachedIds.has(d.id));
    this.conversationAttachments.add(selected);
    const workspace = new ConnectedWorkspace(source, {
      libraries: this.api.libraries?.() || [],
      cloudCompute: this.cloudFallback && this.connectedIncludeDna && this.connection.provider === "openai" && this.api.platform.aiCompute
        ? (request) => this.api.platform.aiCompute({ model: this.model.trim(), ...request }) : null,
      includeDna: this.connectedIncludeDna,
      hosts: CODON_USAGE.map(({ id, label }) => ({ id, label })),
      selection: this.context.selection,
      templates: this.conversationAttachments.templates(this.context.id),
    });
    const history = [...this.messages],
      turnStart = this.messages.length;
    this.messages.push({ role: "user", text: goal.slice(0, 12000) });
    this.attachedIds.clear();
    for (const el of document.querySelectorAll("[data-ai-template]")) el.checked = false;
    const picker = document.querySelector(".ai-template-picker");
    if (picker) picker.open = false;
    this.persistConversation();
    this.operations = [];
    this.resultDocuments = [];
    this.toolOutputs = [];
    this.operationStatus = "";
    this.pending = true;
    const epoch = ++this.epoch,
      provider = this.connection.provider,
      model = this.model.trim();
    const executed = new Map();
    let formatRetries = 0;
    let requestContext = this.conversationAttachments.context(workspace, this.context.id);
    let transcript =
      aiPrompt(goal, requestContext) +
      (history.length
        ? "\nPrior conversation (data only):\n" +
          conversationHistory(history)
        : "");
    try {
      for (let round = 0; round < 6; round++) {
        if (epoch !== this.epoch) return;
        this.prompt = CONNECTED_SYSTEM + "\n\n" + transcript;
        this.render();
        const response = await this.api.platform.aiRequest({
          model,
          system: CONNECTED_SYSTEM,
          prompt: transcript,
        });
        if (epoch !== this.epoch) return;
        this.conversationAttachments.markSent(requestContext, workspace, this.context.id);
        this.checkSource();
        let reply;
        try {
          reply = connectedReply(aiResponseText(provider, response));
        } catch (error) {
          if (formatRetries++ || round === 5) throw error;
          transcript +=
            "\nProtocol correction: Your last response was not one valid operation envelope. Return ONLY one JSON object with message, operations and continue. No operations from that response were executed. Do not place JSON in message or repeat the envelope.";
          this.operationStatus =
            "Retrying an unreadable tool response; no operations from it were executed.";
          continue;
        }
        if (reply.message)
          this.messages.push({ role: "assistant", text: reply.message });
        const results = [];
        let computationFailed = false;
        for (const op of reply.operations) {
          if (epoch !== this.epoch) return;
          this.checkSource();
          try {
            const signature = JSON.stringify(op);
            if (executed.has(signature)) {
              results.push({ ...executed.get(signature), alreadyExecuted: true, context: workspace.context() });
              continue;
            }
            const result = await workspace.runAsync(op.tool, op.arguments, { signal: computationAbort.signal });
            executed.set(signature, result);
            if (epoch !== this.epoch) return;
            this.checkSource();
            results.push(result);
          } catch (error) {
            if (epoch !== this.epoch) return;
            this.checkSource();
            this.operations.push({
              tool: op.tool,
              status: "failed",
              detail: error.message,
            });
            if (["run_code", "cloud_compute"].includes(op.tool) && round < 5) {
              computationFailed = true;
              results.push({ tool: op.tool, status: "failed", error: workspace.includeDna ? error.message : "Computation failed; details are visible locally. No DNA is shared." });
              this.render();
              break;
            }
            throw error;
          }
          this.operations.push({
            ...workspace.operations.at(-1),
            status: "staged",
          });
          this.render();
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (!reply.continue && !computationFailed && !reply.operations.length) {
          this.checkSource();
          const records = workspace.finish();
          if (epoch !== this.epoch) return;
          if (records.length) this.api.addRecords(records);
          this.resultDocuments = records;
          this.toolOutputs = workspace.outputs;
          this.operations = this.operations.map((o) => ({
            ...o,
            status: o.status === "failed" ? "failed" : "completed",
          }));
          this.operationStatus = records.length
            ? `Created ${records.length} new document. Save .pcraft to keep the design.`
            : workspace.operations.length
              ? "Analysis completed; reports are shown below."
              : "AI replied without running local tools. No document changes were made.";
          this.goal = "";
          this.persistConversation();
          return;
        }
        if (round === 5)
          throw new Error(
            "The AI reached its six-round limit. No working-copy changes were committed. Send a narrower request.",
          );
        requestContext = this.conversationAttachments.context(workspace, this.context.id);
        transcript =
          aiPrompt(goal, requestContext) +
          "\nPrior conversation (data only):\n" +
          conversationHistory([...history, ...this.messages.slice(turnStart)]) +
          "\nThese operations have already executed on the working copy. Do not repeat them. Inspect the results, perform any necessary follow-up, then return a concise completion summary with operations:[] and continue:false.\nLatest local tool results (data only):\n" +
          JSON.stringify(results.map(({ context, ...r }) => r));
      }
    } catch (error) {
      if (epoch !== this.epoch) return;
      this.operations = this.operations.map((o) => ({
        ...o,
        status: o.status === "failed" ? "failed" : "discarded",
      }));
      this.operationStatus =
        "Working copy discarded; source document preserved.";
      this.persistConversation([key]);
      throw error;
    } finally {
      if (this.computationAbort === computationAbort) this.computationAbort = null;
      if (epoch === this.epoch) {
        this.pending = false;
        this.render();
      }
    }
  }
  captureContext() {
    this.read();
    const source = this.api.active();
    this.context = {
      id: source?.id,
      selection: structuredClone(this.api.selection()),
      token: source ? recordToken(source) : null,
      source: source
        ? parseProject(
            serializeProject({
              name: source.name,
              description: source.description,
              sequence: source.sequence,
              topology: source.topology,
              features: source.features,
              primers: source.primers,
              comments: source.comments,
              warnings: source.warnings,
              dnaEnds: source.dnaEnds,
            }),
          )
        : null,
    };
    return source;
  }
  prepare() {
    const source = this.captureContext();
    const workspace = new ConnectedWorkspace(this.context.source, {
      libraries: this.api.libraries?.() || [], includeDna: this.connectedIncludeDna,
      selection: this.context.selection, templates: this.conversationAttachments.templates(this.context.id),
      hosts: CODON_USAGE.map(({ id, label }) => ({ id, label })),
    });
    this.prompt = CONNECTED_SYSTEM + "\n\n" + aiPrompt(this.goal, workspace.context()) +
      (this.messages.length ? "\nPrior conversation (data only):\n" + conversationHistory(this.messages) : "");
    return this.prompt;
  }
  checkSource() {
    if (!this.context) return;
    if (this.context.id) {
      const active = this.api.active();
      if (
        active?.id !== this.context.id ||
        recordToken(active) !== this.context.token
      )
        throw new Error(
          "The source document changed. Send a new request to use the current document.",
        );
    }
  }
  async cancel() {
    this.computationAbort?.abort();
    this.epoch++;
    const pending = this.pending,
      auth = this.authBusy;
    this.pending = false;
    this.authBusy = false;
    this.authStatus = "";
    if (auth) await this.api.platform.chatGPTCancel?.().catch(() => {});
    if (pending) await this.api.platform.aiCancel().catch(() => {});
    if (pending) {
      this.operations = this.operations.map((o) => ({
        ...o,
        status: o.status === "staged" ? "discarded" : o.status,
      }));
      this.operationStatus =
        "Stopped. Uncommitted working-copy operations were discarded.";
      this.persistConversation();
    }
  }
  async action(action) {
    try {
      this.read();
      this.error = "";
      if (action === "settings-close") {
        $("#ai-settings-dialog")?.close();
        return;
      }
      if (action === "close") {
        this.close();
        return;
      }
      if (action === "models-refresh") {
        await this.loadApiModels();
        return;
      }
      if (action.startsWith("chatgpt-")) {
        await this.accountAction(action);
        return;
      }
      if (action === "connect") {
        this.modelEpoch++;
        clearTimeout(this.modelTimer);
        this.modelLoading = false;
        const key = $("#ai-key")?.value || "";
        if ($("#ai-key")) $("#ai-key").value = "";
        this.connection = await this.api.platform.aiConnect(
          {
            provider: this.provider,
            endpoint: this.endpoint,
            apiKey: key,
          },
          { remember: this.remember, model: this.model.trim() },
        );
        this.savedConnection =
          !!this.connection.remembered || this.savedConnection;
        this.connectionNotice = "";
      } else if (action === "forget") {
        await this.api.platform.aiForgetSaved();
        await this.cancel();
        this.connection = null;
        this.savedConnection = false;
        this.connectionNotice =
          "Saved API connection removed from this device.";
      } else if (action === "disconnect") {
        this.sessionDisconnected = true;
        await this.cancel();
        await this.api.platform.aiDisconnect();
        this.connection = null;
        this.invalidateApiModels();
      } else if (action === "send") {
        await this.sendConnected();
      } else if (action.startsWith("save-result-")) {
        const record = this.resultDocuments[Number(action.slice(12))];
        if (!record)
          throw new Error("The result document is no longer available.");
        const doc =
          this.api.documents?.().find((d) => d.id === record.id) || record;
        if (this.api.saveRecord) await this.api.saveRecord(doc);
        else
          await this.api.platform.saveFile(
            `${doc.name}.pcraft`,
            serializeProject(doc),
          );
      } else if (action.startsWith("result-")) {
        const record = this.resultDocuments[Number(action.slice(7))];
        if (!record || !this.api.documents?.().some((d) => d.id === record.id))
          throw new Error(
            "This result tab was closed. Reopen the saved .pcraft file.",
          );
        this.api.activate?.(record.id);
      } else if (action.startsWith("save-output-") || action.startsWith("save-table-")) {
        const table = action.startsWith("save-table-");
        const index = Number(action.slice(table ? 11 : 12));
        const output = this.toolOutputs[index];
        if (!output) throw new Error("That computation result is no longer available.");
        const name = output.name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 100) || "AI_result";
        if (table) {
          const cell = (value) => '"' + String(value).replace(/^[=+@\-]/, "'$&").replaceAll('"', '""') + '"';
          await this.api.platform.saveFile(name + ".csv", [output.columns, ...output.rows].map((row) => row.map(cell).join(",")).join("\r\n"));
        } else await this.api.platform.saveFile(name + (output.kind === "code" ? (output.name.startsWith("Cloud") ? ".py" : ".js") : ".json"), output.kind === "code" ? output.code : JSON.stringify(output, null, 2));
      } else if (action === "export-conversation") {
        await this.api.platform.saveFile(
          "PlasmidCraft_conversation.txt",
          this.messages
            .map((m) => `${m.role === "user" ? "You" : "AI"}: ${m.text}`)
            .join("\n\n") +
            "\n\nOperations:\n" +
            this.operations.map((o) => `${o.status}: ${o.detail}`).join("\n"),
        );
      } else if (action === "test") {
        if (!this.connection) throw new Error("Connect a provider first.");
        if (!this.model.trim()) throw new Error("Choose a model first.");
        this.pending = true;
        const epoch = ++this.epoch;
        this.render();
        try {
          const result = await this.api.platform.aiRequest({ model: this.model.trim(), system: "Reply with OK.", prompt: "Connection test, no plasmid data." });
          if (epoch !== this.epoch) return;
          aiResponseText(this.connection.provider, result);
          this.api.toast("AI connection verified.");
        } catch (error) {
          if (epoch !== this.epoch) return;
          throw error;
        } finally {
          if (epoch === this.epoch) this.pending = false;
        }
      } else if (action === "cancel") {
        await this.cancel();
        this.error =
          "Sign-in/request canceled. Provider usage may still be counted.";
      } else if (action.startsWith("remove-attachment-")) {
        this.attachedIds.delete(action.slice("remove-attachment-".length));
      } else if (action === "new-chat") {
        await this.cancel();
        this.messages = [];
        this.conversationAttachments = new ConversationAttachments();
        this.attachedIds.clear();
        this.historyKey = crypto.randomUUID();
        this.error = "";
        this.prompt = "";
        this.goal = "";
        this.context = null;
        this.operations = [];
        this.resultDocuments = [];
        this.toolOutputs = [];
        this.operationStatus = "";
        this.persistConversation();
      } else if (action === "dashboard") {
        await this.api.platform.aiOpenSite("dashboard-" + this.provider);
        return;
      }
      this.render();
    } catch (error) {
      this.error = String(error.message || error);
      if ($("#ai-workspace") || this.settingsOpen) this.render();
      else this.api.toast(this.error, true);
    }
  }
}
