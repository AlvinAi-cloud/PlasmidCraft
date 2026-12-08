# PlasmidCraft 0.5.1 verification

Updated 4 November 2026 for v0.5. This is software verification, not experimental validation of designed constructs.

## Release checks

The release workflow requires successful JavaScript syntax/unit tests, the complete renderer UI suites in Chromium and WebKit, native Rust checks/builds on both Mac architectures and Windows, and Linux Debian package packaging/startup checks for the exact tagged source commit. It verifies the source inventory and required artifacts before publishing. BUILD_REPORT.txt beside the installers records the commit and CI run links; SHA256SUMS.txt identifies the downloaded files.

Local checks cover one authoritative editable document topology across unsaved tab switches, Undo/Redo, source-preview invalidation, circular-origin search/restriction analysis, GenBank/SnapGene exports and save/reopen in a fresh renderer, case-insensitive nested annotation definitions, longest-span retention, existing duplicate cleanup and undo/redo, close long-element matching, temporary Map/Sequence previews, confirmation/discard/save isolation, per-document source guards and compact ORF review. Local native Mac previews have been launched and their embedded renderer assets and signatures checked. User plasmids and imported vendor patterns used for local inspection are excluded from the public source and release.

The broader tests cover import/export, sequence/protein editing, annotation libraries, restriction enzymes, primers and PCR, mutagenesis, Sanger/whole-plasmid alignment, cloning/assembly, codon optimization, protein analysis, Help and simulated connected AI/native bridges. Public reference fixtures are checksum-pinned. Model tests include independent protein-property and enzyme reference values; no paid AI request or private plasmid upload is needed for the test suites.

## Distribution limits

Mac bundles carry ad-hoc signatures without Developer ID/notarization. Windows packages are unsigned. CI build/test success does not establish installation compatibility on every supported OS or hardware configuration. Older macOS versions, Windows installation/WebView2 behavior and distribution-specific Linux environments require device acceptance testing. Live ChatGPT eligibility and provider billing/availability are separate from local mock tests. See [installation](RELEASE.md#installers) and [signing](RELEASE.md).

## Acceptance checks

1. Install and launch the matching package on the target computer; confirm the example, version and native menus.
2. Open representative DNA/protein files, perform edits, save/reopen `.pcraft` and verify sequence, annotations, primers and saved map layout. Try canceled/invalid file dialogs and Unicode paths.
3. Confirm temporary annotation/ORF previews remain absent from saves until confirmation, duplicate cleanup has one-step Undo, and Circular/Linear changes update the document topology immediately, show unsaved state, affect tools before saving, survive tab switches/save/reopen and support Undo/Redo.
4. Review PCR, mutagenesis, assembly and alignment outputs against known examples; inspect exchanges in an independent reader.
5. Verify normal unsaved-change prompts, profile/library backups and optional network-service behavior. Test scaling, keyboard controls and the minimum window size.

Known limits include no autosave/crash recovery or collaborative cloud synchronization; finite feature-catalog coverage; close matching limited to ungapped full-reference substitutions; biological models that do not predict experimental success; and exchange formats that retain only their supported data subsets. Detailed limits are in the individual guides. All 13 guides are bundled for offline Help.

## v0.5.1 review

The annotation-only alignment copy is tested on a reverse-complemented circular query with an insertion and substitutions. Transferred feature coordinates are verified and no difference markers are added; the existing marked-copy behavior is retained. Both source molecules stay unchanged.

The AI workspace has one connected workflow. Checks cover device reconnection, model selection, multi-plasmid attachment snapshots, unchanged-DNA omission and local retrieval, persisted conversation history, source guards, tool execution, cancellation and conversation reset. Paid-provider inference is mocked in these checks. External AI panel, menu commands, website/file handoff and current-guide instructions have been removed.

The release gates require the full unit suite and both Chromium and WebKit UI suites, Rust formatting/native tests, and native builds for Apple Silicon, Intel Mac, Windows and Debian/Ubuntu. Exact CI results and source commit are recorded in BUILD_REPORT.txt with the published installers. Installation on other physical devices remains a separate acceptance check.

## v0.5.1 interface review

Checks cover renaming from the heading and circular/tight/linear map names, exact editor placement, Undo/Redo and Cancel; the revised account/API setup and model discovery; annotation review routing with empty or retained selections; aligned ligation settings at narrow widths; and movable/resizable panels with scaled content, keyboard resizing, reset, preserved input and reachable controls. Connected-provider tests use simulated transport rather than paid inference. The public release workflow publishes a regular release and marks it latest only after exact-commit native and renderer checks pass.

## 0.5.1 feedback checks

The regression checks exercise click-to-deselect in the map/overview, sequence annotations, Inspector and Features table; return tabs across Map/Sequence and document switches, including retained settings/results and scroll position; restriction-fragment labels and explicit dropdown selection; and removal of the redundant fragment-description text. Model tests cover retained or removed base 1, both physical orientations, multi-part ligation/overlap assembly, Gibson/Golden Gate designs, remapped annotations/primer sites, saved fragments and edit history. Saved cloning drafts retain restriction-enzyme and fragment choices. Source coordinates in labels are 1-based and inclusive.

Interface checks run in both Chromium and WebKit on an Intel Mac runner; Apple Silicon has its own native build/test job. Exact release results are recorded with the downloadable installers.
