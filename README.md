# PlasmidCraft 0.6.2

PlasmidCraft is a desktop editor for plasmid maps, DNA and protein sequences. Work locally on macOS, Windows or Linux. Connected AI and online searches are optional.

Prepared by **Huiwang Ai at the University of Virginia with ChatGPT Codex**. Contact [huiwang.ai@virginia.edu](mailto:huiwang.ai@virginia.edu).

![PlasmidCraft map and Inspector](docs/screenshots/0.6/map.png)

## What's new in 0.6.2

**Tight map labels now stay visible in Word and Affinity Designer.** SVG exports draw curved names as vector outlines by default. For a figure already in a document, export the map again and replace the old picture. Choose **File → Export Figure… → On the circle** and enable **Keep curved labels as editable text** only if your graphics editor supports text along a path.

Improved letter spacing fits more names on crowded maps. SVG and PNG exports use the same feature choices. The preview tells you how many visible features still lack space for a name.

## Offline feature library

**Tools → Feature Libraries** includes 1,064 offline reference entries across 388 feature names. The catalog combines the original 68 entries with 996 selected sequence variants from [GenoLIB](https://doi.org/10.1093/nar/gkv272). No import is required.

Use **Search all libraries** to browse your saved imports alongside the built-in catalog. Identical entries share a row with their sources. Filters search all pages. Export saves the full active library. See [Feature libraries](docs/FEATURE_CATALOG_AND_EXCHANGE.md) for details and attribution.

## Highlights from 0.6

- Switch documents without losing your position. Search across open files, annotations, draft tools and commands with ⌘K or Ctrl+K. Back and Forward return to earlier locations.
- Keep independent alignment and assembly tabs. Hidden drafts remain searchable during the session.
- Open projects as copies, check the destination after Save As, and catch disk changes before overwriting an open project. Recover unsaved work locally after a crash.
- Save as **.pcraft** to reopen the same Tight map with the features you chose. Your full annotation list stays available.
- Choose **View → Focus Editor** for more room. Adjust interface size, resize tables and collapse Inspector sections. Follow a label to the map by hovering over it. Preview SVG and PNG figures before export.
- Review changes on demand with **View → What Changed?** and **View → Edit History…**. AI results also offer a direct comparison with their source.
- Keep named assistant conversations separate by connection, inspect what Send will share and remove retained attachments individually.

[Download PlasmidCraft 0.6.2](https://github.com/AlvinAi-cloud/PlasmidCraft/releases/tag/v0.6.2) for macOS, Windows or Linux. See [Getting started](docs/GETTING_STARTED.md), [installation](docs/INSTALLING.md) and [verification](docs/VALIDATION.md).

## Features

- Circular/Linear updates the current document topology immediately across maps, analysis, design, AI context and exports. Unsaved changes survive document/tab switches, support Undo/Redo and persist in `.pcraft` saves. Older separate map preferences migrate to the current topology with Undo support.
- Auto annotation merges case-insensitive overlapping names, retaining the longest definition. Long-element close matches appear separately for review; Select all and movable review panels show temporary Map/Sequence annotations until confirmation. The Features page can merge existing duplicates in one undo step.
- ORF review defaults to 80 aa and supports a compact movable batch-selection panel with temporary Map/Sequence previews.

- Circular/linear maps with a single-ring Tight map and searchable feature visibility controls for map figures, a Common enzymes group with optional custom Map selections, a width-adaptive continuous scrolling Sequence view with CDS residue numbering every five residues with strand-specific primer letters, mismatch highlights, separate 5′ tails, codon blocks and optional reading frames in one-letter or three-letter notation, a clickable annotation overview pinned below Map and Sequence, centered annotation navigation, packed non-overlapping CDS lanes, linked DNA/protein selection with copy/FASTA choices, feature/primer lists, restriction sites, six-frame translation, ORFs, direct sequence editing and branching undo history.
- GenBank, DNA FASTA/text, SnapGene `.dna`, Sanger `.ab1`, native `.pcraft` documents and protein FASTA/text/`.pcprotein` import. Protein-only imports are available under File → New from Pasted Protein and Tools → Protein Documents.
- Offline feature library with 1,064 reference entries across 388 names, including sequence variants. Search built-in and imported libraries together, inspect sources and review matches before applying them.
- 407 enzyme entries from checked NEB and Thermo Fisher tables; 377 modeled double-strand cleavage patterns and 18 Golden Gate sequence-design choices. The Common enzymes group matches the map priority list; select the common set explicitly or clear custom map selections independently of digest prediction. No enzymes are preselected; the default map uses an automatic single-cutter display. Special enzymes remain recognition-only where cleavage is not modeled.
- Mutagenic primer design within Primer Design for base/residue substitutions, insertions and deletions, exact amino-acid option pools or expanded degenerate codons with explicit diversity/stop reporting, oligo exports, Gibson/HiFi overlap or inverse-PCR/KLD procedure options, and separate linear PCR/circular mutant DNA designs.
- Create editable primers directly from selected DNA, including substitutions, insertions, deletions, reverse orientation and 5′ tails, with gapped alignment and exact 3′-match review.
- Primer design, PCR candidate simulation with default 3′-anchored extension or full-region matching, Sanger alignment/trace evidence and consensus, and whole-plasmid alignment with circular-origin shifts and reverse-complement search.
- Gibson and Golden Gate design, primer tails, prepared backbones/modules, junction previews, sequence validation and saved design drafts.
- Single/dual-host codon optimization, protein-to-DNA conversion, and local protein molecular weight, pI, residue composition and A280 estimates.
- Feature matching can search all libraries at once and merge equivalent hits while retaining source names and aliases.
- Optional NCBI BLAST submission and a docked AI assistant beside the inspector, for connected AI. Connected AI accepts direct requests, displays newest conversation messages first, and runs validated local tools on copies and opens new unsaved designs, with operation summaries and locally saved conversation history. Configure accounts through AI → Accounts and Models…; provider/model preferences are remembered locally, and API-key entry loads a provider model picker automatically. Review your message and attached plasmids before sending. API connections are saved in the app’s local configuration by default and reconnect automatically after restarting; ChatGPT sessions remember the last-used account/model and reconnect automatically, with renewal when needed. Account access depends on provider eligibility and has not been validated against a live account for this release.
- `.pcraft` saves preserve full supported document state. GenBank/FASTA/SVG and a basic, independently implemented SnapGene-compatible `.dna` exporter provide exchange formats. The `.dna` exporter has explicit limitations; it is not vendor certified.

Use **Save** for a permanent project file. The app writes to a temporary file before replacing a selected destination. It checks open projects against their last known contents and offers a new destination on conflict. Local recovery snapshots stay separate from source files and are removed on a normal exit. Use **File → Recover Workspace…** to revisit earlier snapshots.

## Start designing

The app opens the supplied **pET-21b(+)** plasmid (5,442 bp) by default. Its source file is in `examples/pET-21b(+).dna`.

Open a sequence using **File → Open…**. Use **View** for panels/lists, **Edit** for annotation and DNA changes, and **Tools** for all analysis and design workflows. The toolbar provides focused **Analyze** and **Design** dropdowns; Analyze starts with Auto Annotation. To compare plasmids, open both and choose **Tools → Align Whole Plasmids**. Right-click a CDS for protein analysis, codon optimization or protein BLAST. Load synthetic workflow examples from Help to try PCR, Gibson and Golden Gate.

Click a plasmid name in the heading or on its map to rename it. Floating tools move by their title bars and resize from the lower-right corner; text scales with the panel and a double-click on that corner restores its size.

The same guides are bundled offline under **Help → User Guide and Search…**, with full-text topic search, section navigation and direct Help menu shortcuts. **Getting Started** explains the example plasmid, layout, file handling and workflow entry points.

![Search across the workspace](docs/screenshots/0.6/search.png)

See the guides on [mutagenic primers](docs/MUTAGENESIS.md), [editing and alignment](docs/SEQUENCE_VERIFICATION.md), [PCR and assembly](docs/WORKFLOWS.md), [cloning design](docs/CLONING_DESIGN.md), [codon optimization](docs/CODON_OPTIMIZATION.md), [protein analysis and BLAST](docs/PROTEIN_ANALYSIS_AND_BLAST.md), [feature catalogs and exchange](docs/FEATURE_CATALOG_AND_EXCHANGE.md), [AI connections](docs/AI_ASSISTANT.md).

## Privacy and scientific limits

Local viewing and editing keep documents on this computer. Sending an AI request shares the active document, conversation context and retained attachments with the configured service. Sign-in, model discovery, update checks and BLAST contact their respective services. Read [Privacy](PRIVACY.md) before using external services or a shared computer.

Sequence-level models do not predict experimental success, expression yield, reaction kinetics, methylation effects or every proprietary file detail. Inspect enzyme conditions, primers, annotations, alignments and designed DNA before laboratory use. Detailed limits and scientific references are in the individual guides.

## Develop and test

Install Node.js 24 LTS (minimum 22.13), Rust stable (minimum 1.90), and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS. On macOS complete Xcode license/first-launch setup yourself. Then:

```sh
npm install --global pnpm@11.25.0
pnpm install --frozen-lockfile --ignore-scripts
pnpm help:build
pnpm check
pnpm test
cargo test --locked --manifest-path src-tauri/Cargo.toml --lib
pnpm desktop:dev
```

For a directly launchable local Mac preview, run `pnpm desktop:build --debug --bundles app`. Double-click **Launch PlasmidCraft.command**; it opens an available local preview or release bundle, then a debug app if none exists. This builds a preview app bundle without installer images.

For renderer checks:

```sh
pnpm exec playwright install chromium webkit
pnpm test:ui
```

Run a second pass with environment variable `PLASMIDCRAFT_BROWSER=webkit` (PowerShell: `$env:PLASMIDCRAFT_BROWSER='webkit'`). UI tests start and stop a localhost-only development server and download checksum-pinned public Biopython fixtures into `test-results/`. They use simulated native/network services, without sending biology queries to AI or NCBI. `PLASMIDCRAFT_REFERENCE_DIR` can point at an already downloaded fixture directory for offline testing. The server is an internal test harness, not a distributed browser product.

Run `node scripts/benchmark-editor.mjs` for a local benchmark with synthetic documents of three sizes. Set `PLASMIDCRAFT_BROWSER=webkit` for WebKit. See the [validation notes](docs/VALIDATION.md) for how the timings are measured.

Build native packages with `pnpm desktop:build --ci`. See [installation and signing](docs/RELEASE.md) for platform packages and signatures.

Feature lists from an existing local SnapGene installation can be imported under **Tools → Feature Libraries → Import**. See the [step-by-step feature import instructions](docs/FEATURE_CATALOG_AND_EXCHANGE.md#import-features-from-an-existing-snapgene-installation).

## License and data

Application code: [MIT](LICENSE). Third-party libraries and data retain their licenses and scientific provenance; see [notices](THIRD_PARTY_NOTICES.txt), [public feature sources](data/common-features/README.md) and [enzyme sources](data/restriction-enzymes/README.md). No proprietary SnapGene feature database, Microsoft SDK, user sequence files or account credentials are included. Supplier names identify supported formats and data sources.
