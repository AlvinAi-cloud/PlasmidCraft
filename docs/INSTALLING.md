# Installing PlasmidCraft

Prepared by **Huiwang Ai at the University of Virginia with ChatGPT Codex**. Contact [huiwang.ai@virginia.edu](mailto:huiwang.ai@virginia.edu).

Visit [PlasmidCraft 0.6.0](https://github.com/AlvinAi-cloud/PlasmidCraft/releases/tag/v0.6.0) and choose the file for your system. Save your work and export library backups before changing versions.

| Computer | Package suffix |
| --- | --- |
| Apple Silicon Mac | `macOS-arm64.dmg` |
| Intel Mac | `macOS-x64.dmg` |
| Windows 10/11 x64 | `Windows-x64-setup.exe` |
| Debian/Ubuntu x86_64 | `Linux-amd64.deb` |

- On **macOS**, open the matching disk image and drag PlasmidCraft to Applications. The configured minimum is macOS 12.3. For a local preview, open the built app directly without replacing an installed version.
- On **Windows**, run the per-user installer. The WebView2 runtime may require a download.
- On **Debian or Ubuntu**, open the .deb in the package installer. It requires compatible WebKitGTK 4.1 libraries.

Check the provenance and checksum of downloaded files. Local Mac builds can have an ad hoc signature without Developer ID or notarization. Windows packages may be unsigned. See [Release checks](RELEASE.md) for signing details.

**Help → Check for Updates…** checks published releases when requested. **View → Display and Recovery…** defaults to stable releases. Choose **Stable and preview releases** to include prereleases. Review the available download and run the installer separately.

## File icons and default application

Installed packages register `.pcraft`, `.pcprotein`, `.gb`, `.gbk`, `.genbank`, `.fa`, `.fasta`, `.fna`, `.faa`, `.pep`, `.dna` and `.ab1`. The document icon uses the PlasmidCraft mark on a folded page. Double-clicked files open as documents, including files opened while the app is running on macOS. Generic `.txt` files are intentionally not registered; open them through File → Open Sequence.

- **macOS:** in Finder, select a supported file → Get Info → Open with → PlasmidCraft → Change All. Repeat for each format you want to associate. Finder uses the registered document icon; cached icons can take time to refresh. Existing custom icons or Quick Look thumbnails may take precedence.
- **Windows:** right-click a supported file → Open with → Choose another app → PlasmidCraft → Always. You can also use Settings → Apps → Default apps. The selected PlasmidCraft document type supplies its file icon. Installation adds choices without replacing existing defaults.
- **Linux:** right-click a file → Properties → Open With and select PlasmidCraft as default. The Debian package installs MIME definitions and document icons and refreshes the system databases. Linux file icons follow MIME types and the desktop icon theme, independently of the default app, so their appearance can vary.

These registrations are installed with the app; launching a development build alone does not install file associations. Reinstall an updated package to receive metadata changes.
