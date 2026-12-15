// UI port of RDataCraft R/ai_connections.R::pc_ai_connections_ui.
// Preserve its field order and conditional sections; native connection handlers
// remain in AIUI. Section spacing follows RDataCraft www/rdatacraft.css.
export function connectionSettings(vm, {e, button, providers}) {
  const account = vm.provider === 'chatgpt';
  const busy = vm.pending || vm.authBusy || vm.restoring;
  const disabled = busy ? 'disabled' : '';
  const locked = vm.connection || busy ? 'disabled' : '';
  const native = vm.api.platform.desktop;
  const status = vm.connection ? account
    ? `Connected to ChatGPT · ${vm.accounts.find(a=>a.id===vm.connection.accountId)?.label || vm.connection.accountId}${vm.connection.planEnabled ? ' · Plan permission granted' : ' · Grant plan access before use'}`
    : `Configured: ${vm.connection.provider} · ${vm.connection.remembered ? 'Saved on this computer' : 'Session only'}`
    : vm.savedConnection ? 'Disconnected for now. Your saved connection will reconnect next time.'
    : 'Choose a connection type and connect your account or service.';
  return `<div class="modal-header"><h2 id="ai-settings-title">Accounts and Models</h2></div>
  <div class="modal-body" id="ai_connection_dialog">
    <p>Connect your own account. Your connection is saved on this computer, separately from plasmid documents.</p>
    <div id="ai_connection_notice" role="status" aria-live="polite"><span id="ai-connection-status">${e(status)}</span>${vm.connectionNotice ? `<br>${e(vm.connectionNotice)}` : ''}</div>
    <fieldset class="ai-connection-types"><legend>Connection type</legend>
      <label><input type="radio" name="ai-connection-type" value="chatgpt" ${account ? 'checked' : ''} ${locked}>ChatGPT account</label>
      <label><input type="radio" name="ai-connection-type" value="api" ${!account ? 'checked' : ''} ${locked}>API or local service</label>
    </fieldset>
    <section id="ai-chatgpt-section" ${account ? '' : 'hidden'}>${vm.chatGPTPanel()}</section>
    <section id="ai-api-section" ${account ? 'hidden' : ''}><h3>API or local service</h3>
      <label>Provider<select id="ai-provider" ${locked}>${providers.filter(p=>p.id!=='chatgpt').map(p=>`<option value="${p.id}" ${p.id===vm.provider ? 'selected' : ''}>${e(p.name)}</option>`).join('')}</select></label>
      ${!vm.connection && !account ? `<label>API key<input id="ai-key" type="password" autocomplete="off" spellcheck="false" ${native ? '' : 'disabled'}></label>` : ''}
      <label ${vm.provider==='compatible' ? '' : 'hidden'}>API base URL<input id="ai-endpoint" value="${e(vm.endpoint)}" ${vm.provider!=='compatible'||locked ? 'disabled' : ''}></label>
      ${!vm.connection && !account ? `<label class="check-label"><input id="ai-remember" type="checkbox" ${vm.remember ? 'checked' : ''} ${disabled}>Remember this connection on this computer</label>` : ''}
      <div class="ai-connection-actions">${button(vm.remember ? 'Save and connect' : 'Connect for this session','connect',native&&!locked&&!account ? 'id="ai-connect-primary"' : 'disabled')}</div>
    </section>
    <section class="ai-settings-models">${account ? vm.chatGPTModelControl(disabled) + `<div class="ai-connection-actions">${button('Refresh model list','chatgpt-models',vm.connection?.provider==='chatgpt'&&!busy ? '' : 'disabled')}</div>` : vm.apiModelControl(disabled)}</section>
    <p class="analysis-note">Model discovery sends no plasmid data. Test connection makes a small AI request and may use quota or incur provider charges.</p>
    <div class="ai-connection-actions">${button('Test connection','test',vm.connection&&!busy&&(!account||vm.connection.planEnabled) ? '' : 'disabled')}${button('Disconnect for now','disconnect',vm.connection&&!busy ? '' : 'disabled')}${!account&&vm.savedConnection ? button('Forget saved API connection','forget',disabled) : ''}</div>
    <p class="analysis-note">Remembered API keys and ChatGPT sessions stay in this computer’s app settings. They are excluded from plasmid documents and exports.</p>
    <p role="status">${vm.restoring ? 'Restoring saved connection…' : vm.pending ? 'Waiting for provider…' : ''}</p>
    <p class="modal-error" role="alert">${e(vm.error)}</p>
  </div><div class="modal-footer">${button('Delete local chats…','manage-chats',busy || vm.historyLoading ? 'disabled' : '')}${button('Done','settings-close')}</div>`;
}

export function chatGPTAccountSection(vm, {e, button}) {
  const disabled=vm.pending||vm.authBusy||vm.restoring||!vm.api.platform.desktop ? 'disabled' : '';
  return `<div id="chatgpt-account-panel"><h3>ChatGPT account</h3>
    <p>Continue in your browser to sign in and grant access. Available models depend on your account and OpenAI eligibility.</p>
    <div class="ai-connection-actions">${button('Continue with ChatGPT','chatgpt-new',disabled)}${button('Cancel sign-in','cancel',vm.authBusy ? '' : 'disabled')}</div>
    <label>Saved ChatGPT account<select id="ai-chatgpt-account" ${disabled}><option value="">Add an account…</option>${vm.accounts.map(a=>`<option value="${e(a.id)}" ${a.id===vm.accountId ? 'selected' : ''}>${e(a.label)}${a.savedSession ? '' : ' · sign-in may be needed'}</option>`).join('')}</select></label>
    <div class="ai-connection-actions">${button('Use saved account','chatgpt-use',vm.accountId&&!disabled ? '' : 'disabled')}${button('Sign in again / grant plan access','chatgpt-reauth',vm.accountId&&!disabled ? '' : 'disabled')}${button('Sign out selected account','chatgpt-out',vm.accountId&&!disabled ? '' : 'disabled')}</div>
    <p id="chatgpt-account-status" role="status">${e(vm.authStatus||vm.chatNotice||'Saved sessions reconnect automatically when the app starts.')}</p></div>`;
}
