# PlasmidCraft 0.6.2 verification

These checks cover the software. Experimental outcomes still require independent validation. See the build report and checksums attached to the release for package verification.

## Automated coverage

- Tight map checks compare on-screen names with the accessible names on the exported vector shapes. They exercise quick SVG export, editable curved text, hidden features, repeated names, the circular seam, Unicode lettering and PNG dimensions.
- The feature library checks verify 1,064 distinct public reference entries, record identifiers, source hashes and attribution. They cover combined browsing with saved imports, duplicate grouping, paging, filters, narrow windows and full-library exports.
- File handling checks cover repeated opens, Save As destinations, disk changes and deletions, symlinks, Unicode paths, permission failures, mixed imports, format migration and long GenBank identifiers and comments.
- Workspace checks cover independent document navigation, searches, zoom, restored scroll positions and drafts, reattached sources, numbering references after origin changes, and review views opened from View.
- Recovery checks exercise automatic snapshots, expiry, simultaneous windows, multiple interrupted sessions, read and deletion failures, cancelling a close, restoration and cleanup after a normal quit.
- Interface checks cover both Chromium and WebKit with local fixtures. They include narrow windows, Focus Editor, panning, floating tools, table widths, map labels and keyboard navigation, SVG and PNG output, visible selections and incremental editing. Scrolling tests compare all displayed positions against the original document and check that the scroll height remains stable.
- Assistant tests use simulated providers and test credentials. They check profile isolation, retained attachments, stopping a request, generated copy links, comparison and clearing local data. Native tests use local mock endpoints. Live eligibility, billing, provider service availability and sign-in remain separate checks.
- Existing regression coverage includes the file formats, report persistence and tool examples described in the individual guides. Cross-check imported annotations and any exchange file with an independent reader when accuracy matters.

## Performance measurements

Run `node scripts/benchmark-editor.mjs` to exercise synthetic documents with 5,400, 12,000 and 100,000 bases. Set `PLASMIDCRAFT_BROWSER=webkit` to test WebKit. The optional first argument points to another source tree for comparison. The script intercepts all requests locally. It checks that a selection appears and all 13 simulated keystrokes are displayed.

Selection, cursor and typing timings cover event handling and forced layout after one warm-up. The script records the median and 95th percentile of 12 samples. At this sample count, the latter is the slowest sample. Display paint and asynchronous decoration updates are excluded. Scroll figures are frame intervals during a fixed scroll. Different hardware, annotations, view settings and background tasks affect the results.

## Recovery and file limits

Recovery keeps one current snapshot per running session in the app profile. It is limited to 128 MB and available device storage. Inactive snapshots older than 14 days are removed at a subsequent check. Save after important changes. Work since the last checkpoint can be lost. Recovery restores copies and supported draft fields. Recreate temporary results and prepared parts. Save documents explicitly before a normal exit and keep separate backups of libraries.

The editor checks for changes to a native project just before replacement. This reduces lost edits from stale files. It cannot coordinate concurrent writes by unrelated programs. Use separate filenames for simultaneous work. Comparison summaries show a span that can include unchanged positions. Matching repeated names across unrelated documents can be ambiguous.

## Distribution limits

Mac test previews use an ad hoc signature. A public publisher identity, notarization, Windows signing and clean installation tests on each target require separate verification. See [installation and signing](RELEASE.md#installers).

## Acceptance checks

1. Install and launch the matching package on the target computer; confirm the example, version and native menus.
2. Open representative DNA/protein files, perform edits, save/reopen `.pcraft` and verify sequence, annotations, primers and saved map layout. Try canceled/invalid file dialogs and Unicode paths.
3. Save and reopen a **.pcraft** with only a few Tight map features visible. Check that the same features appear on a single ring and that the standard map retains every annotation. Confirm temporary annotation/ORF previews remain absent from saves until confirmation, duplicate cleanup has one-step Undo, and Circular/Linear changes update the document topology immediately, show unsaved state, affect tools before saving, survive tab switches/save/reopen and support Undo/Redo.
4. Review PCR, mutagenesis, assembly and alignment outputs against known examples; inspect exchanges in an independent reader.
5. Verify normal unsaved-change prompts, profile/library backups and optional network-service behavior. Test scaling, keyboard controls and the minimum window size.

Feature coverage is finite. Close matching has the limitations described in the [feature guide](FEATURE_CATALOG_AND_EXCHANGE.md). Exchange formats preserve only their supported fields. The app does not synchronize documents with a cloud service.
