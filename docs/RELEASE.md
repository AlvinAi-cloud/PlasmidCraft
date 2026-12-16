# PlasmidCraft 0.6.1 release guide

The product name is **PlasmidCraft**. Production builds use `org.plasmidcraft.desktop`. The isolated macOS preview uses `org.plasmidcraft.preview06`, so local settings, recovery storage and AI sign-ins may start empty.

## Installers

For public builds, select the corresponding published package and compare its SHA-256 digest with the release checksums. Close the previous app after saving your work. A local preview can be run in place.

| System | Package | Installation |
| --- | --- | --- |
| macOS Apple Silicon | arm64 DMG | Drag PlasmidCraft to Applications |
| macOS Intel | x64 DMG | Drag PlasmidCraft to Applications |
| Windows x64 | NSIS setup executable | Run the per-user installer with WebView2 available |
| Debian or Ubuntu x86_64 | amd64 DEB | Open in the system package installer |

**Help → Check for Updates…** contacts GitHub on request and looks for a release with the expected platform package. Stable releases are the default. Use **View → Display and Recovery…** to include published previews. You decide when to open a download and install it.

## Native builds

Follow the prerequisites in the README. These are the build commands for each native target.

```sh
pnpm desktop:build --ci --target x86_64-apple-darwin --bundles app,dmg
pnpm desktop:build --ci --target aarch64-apple-darwin --bundles app,dmg
pnpm desktop:build --ci --target x86_64-pc-windows-msvc --bundles nsis
pnpm desktop:build --ci --target x86_64-unknown-linux-gnu --bundles deb
```

The Windows command normally runs on Windows with Visual Studio C++ Build Tools. macOS can cross-compile the Windows NSIS package using cargo-xwin, LLVM/LLD, llvm-rc, CMake, Ninja and NSIS; use `--runner cargo-xwin`. Using cargo-xwin requires accepting Microsoft's SDK/CRT license. Build-only SDK/compiler caches are not part of the GitHub source folder or application. See [Tauri's Windows installer guide](https://v2.tauri.app/distribute/windows-installer/) and [cargo-xwin](https://github.com/rust-cross/cargo-xwin).

Native macOS outputs are under `src-tauri/target/TARGET/release/bundle/macos/`; installers under `bundle/dmg/` or `bundle/nsis/`. A build without `--target` uses `src-tauri/target/release/`. An app ZIP is also usable for Mac testing. CI creates DMGs from signed app bundles using hdiutil with bounded retries and an Applications shortcut. Linux Debian packages are built on Ubuntu 22.04 and checked with a headless native startup test.

Use `pnpm desktop:build --ci --bundles app --config src-tauri/tauri.preview.conf.json` for an isolated Mac preview without installer images or document associations. **Launch PlasmidCraft.command** in the source checkout prefers the local preview bundle when present. Installed users open the application directly.

## Apple Developer ID signing and notarization

Obtain an Apple Developer account and Developer ID Application certificate, install it securely on the build Mac, and verify it with `security find-identity -v -p codesigning`. Configure `APPLE_SIGNING_IDENTITY` for Tauri. Configure notarization using the supported Apple ID/app-specific password/team ID or App Store Connect API-key variables in [Tauri's signing guide](https://v2.tauri.app/distribute/sign/macos/). Do not commit certificates, passwords or keys.

Rebuild **both architectures** with the signing/notarization configuration. Verify the resulting app with `codesign --verify --deep --strict --verbose=2`, check Gatekeeper with `spctl --assess --type execute --verbose=4`, and validate the notarization staple with `xcrun stapler validate`. Sign, notarize and staple a separately created DMG as its own artifact. Run `node scripts/verify-signing.mjs PlasmidCraft.app installer.dmg` on the final pair. The command requires valid developer signatures and stapled tickets. It rejects ad hoc local builds. Test a freshly downloaded artifact on another Mac. Generate new checksums after all signing/stapling changes.

## Windows publisher signing

Obtain a trusted code-signing certificate/service and configure Tauri's Windows signing options (certificate thumbprint and timestamp service, or a custom signing command for the chosen service). See [Tauri's Windows signing guide](https://v2.tauri.app/distribute/sign/windows/). Rebuild so both app and installer receive the intended signatures. Verify Authenticode and timestamp on Windows with `Get-AuthenticodeSignature` and the Windows SDK's `signtool verify /pa /v`. Run `node scripts/verify-signing.mjs plasmidcraft-desktop.exe installer.exe` on Windows to check both timestamps and publisher names. Store credentials in protected CI secrets. Recalculate checksums after signing. A signature does not guarantee immediate SmartScreen reputation.

## Before publishing

Verify the source inventory, version and application identifiers. Require the renderer tests, unit tests, native builds and platform acceptance checks for the same revision. Validate actual signatures separately. Local Mac previews use an ad hoc signature. Windows builds require a configured signing identity. Keep preview profiles out of production build commands.
