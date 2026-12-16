# Privacy in PlasmidCraft 0.6.1

The desktop app keeps ordinary document work on your computer. Opening a file, editing it and exporting a figure do not contact external services. There is no analytics service or automatic cloud document synchronization. File and folder permissions on this computer still matter, particularly on a shared account.

## Documents and recovery

The app uses files selected in system dialogs, dropped into the window or opened by the operating system. Native project saves check the open file against its last known contents before replacing it. A project stores a random document identifier to keep local conversation links distinct across restarts. Saving an existing project to a different path generates a new identifier. Feature libraries, workspace settings and display preferences can remain in the local application profile.

Local recovery is enabled by default. Unsaved documents, draft inputs and copies of required source documents may contain complete sequences and notes. The app stores them in the local WebView profile using IndexedDB, separately from project files and chat storage. These snapshots have no separate app-level encryption. Recovery does not save account credentials or overwrite the original document.

A successful normal exit removes the current recovery copy. After an interruption, **File → Recover Workspace…** lets you restore a copy or discard it. **View → Display and Recovery…** can disable automatic backups and removes the current recovery copy when switched off. Discard older snapshots separately. The app removes inactive snapshots older than 14 days on subsequent recovery checks. They can remain on disk while the app is closed. Snapshots are limited to 128 MB per session and the available local storage.

## AI accounts and saved conversations

AI is optional. A remembered API connection stores its provider, endpoint, model and key as local JSON at `api/connection.json` under the app configuration folder. The file has no separate app-level encryption. On Unix systems the app restricts access to the current user. Uncheck **Remember this connection on this computer** to connect for this session alone. **Disconnect for now** leaves the saved connection in place. **Forget saved connection** removes it and prevents reimport of an older Mac Keychain item. That older item remains available to older versions.

ChatGPT account sessions are stored under `chatgpt/sessions/` with account choices in `chatgpt/accounts.json`. The active account can reconnect and refresh its session. Sign out to remove that saved session. Previously stored Keychain entries can be imported without a prompt if access is available. Account files are separate from project files and exports.

ChatGPT and remembered API profiles store their own messages, operation summaries, result references and attachment snapshots locally in IndexedDB. Session-only API conversations stay in memory. Local histories rely on the computer's user account for access control. Clear the current chat with **Clear conversation** or remove saved chats across all profiles with **AI → Accounts and Models… → Delete local chats…**. Removing credentials by itself does not erase stored chats.

## When information leaves the computer

- **Send** shares your message, relevant recent conversation, the working document and retained attachment context with your chosen service. The service can receive full sequences through supported tools. Removing a retained attachment affects future context. Earlier messages or provider records may still contain its data.
- Signing in, refreshing an account, discovering available models and testing a connection contact the configured provider. Requests can incur charges. Check your provider’s terms for retention and access.
- **Help → Check for Updates…** requests release information from GitHub. Opening an external link uses the system browser.
- **BLAST** sends the reviewed query and normal request metadata to NCBI only after submission. Results open in the system browser.

AI/provider responses cannot execute host commands or read arbitrary files. Custom JavaScript runs in a bounded local interpreter without host APIs. Optional OpenAI API cloud computation sends the working-copy JSON and attached templates only when cloud fallback and DNA sharing are enabled. Cloud usage may incur charges. Downloaded results are validated locally. Connected AI can invoke a bounded set of validated local design tools on a copy after you click Send. Successful designs open as new unsaved documents; original documents are preserved. Do not send confidential context to an external service without deciding that its terms fit your work.

## Development and testing

The source package includes a public example, synthetic documents and test-only credentials. Renderer checks can use downloaded, checksum-pinned reference fixtures. The package builder excludes local profiles, developer caches and test output.
