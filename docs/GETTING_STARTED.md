# Getting started with PlasmidCraft

PlasmidCraft is a local desktop workspace for plasmid viewing, editing, protein analysis and cloning design. These guides are included in the app and can be read offline. Internet access is needed only for optional external services such as connected AI and NCBI BLAST.

## Start with a real plasmid

The app opens the supplied **pET-21b(+)** plasmid (5,442 bp) by default. Its original file is `examples/pET-21b(+).dna` in the source distribution. Choose **Help → Open pET-21b(+) Example** to reopen it. This example has annotations but no saved primers.

Choose **File → Open…**, use the Open toolbar button, or drag a sequence file into the window. Supported inputs include GenBank, DNA FASTA/plain text, SnapGene `.dna`, Sanger `.ab1` and native `.pcraft` documents. Use **File → New from Pasted Protein…** for protein input. Multi-record sequence files can open several documents. After installing the app, you can also set PlasmidCraft as the default application for supported sequence files and open them by double-clicking. In Finder, use Get Info → Open with → PlasmidCraft → Change All for a format; on Windows use Open with → Choose another app → Always. Installed packages include a PlasmidCraft document icon. Linux file managers use MIME icons and the selected icon theme.

## Find your way around

- **Map** shows circular or linear DNA. Circular/Linear changes the current document topology as well as the map. The change takes effect immediately in searches, restriction analysis, primers/PCR, ORFs, alignment, annotation, AI context and exports, even before saving. It is remembered independently for each open document, marks the document unsaved and supports Undo/Redo. Save **.pcraft** to retain it when reopening or restarting the app. Old files with a separate saved map choice apply that choice once as an undoable topology change. The original source file stays untouched until an explicit save or export. Circular DNA has no free-end metadata; Undo restores the previous linear ends. Click a feature to inspect it; click the same feature again to clear the selection. **Tight map** keeps one ring. Click **Choose features** to search and toggle annotations for this view and its figures. Save the document as **.pcraft** to reopen it with the same map style and feature choices. Switch back to the standard map at any time to see all annotations.
- **Sequence** is a continuous, width-adaptive DNA display. CDS translations appear below DNA, with residue numbering every five amino acids. DNA and protein selections highlight together. Choose one-letter or three-letter protein notation in the sequence controls.
- The **sequence overview** below Map and Sequence lets you select annotated regions and navigate the document.
- **View** controls panels and lists. The Inspector describes the selection. Files shows open documents.
- **Edit** contains annotation and DNA changes, selection copying and undo/redo. Floating tool windows move by their title bars and resize from the lower-right corner. Text and controls scale down with the window, with scrolling available for long content. Focus the resize corner and use arrow keys to adjust size; double-click the corner to restore the normal size.
- **Tools** contains the analysis and design workflows, including feature-library management. Use **Analyze** for auto annotation, restriction/PCR analysis, alignment and protein analysis, and **Design** for primers, mutagenesis, cloning/assembly, codon optimization and protein-to-DNA. **AI** contains account setup and the connected AI workspace.

## Make space for the editor

Choose **View → Focus Editor** or use the four-corner button beside **Go to bases**. This temporarily hides the surrounding panels and toolbar. The open document tabs and Find remain available. **Exit focus** or Escape brings the panels back. Focus mode keeps pending AI work running.

Hover over an outside label to follow its line to the map. Tab focuses the labels. On a feature label, press Enter or Space to select it and press again to deselect it.

The + and − buttons below the map adjust magnification up to 300%. Drag an empty area of the enlarged map to pan. The target button restores the fitted map.

## Pick up where you left off

- **Search workspace** (⌘K on Mac or Ctrl+K on Windows and Linux) searches open documents, annotations, tools and commands. Use the arrow keys and Enter to choose a result. Use **Find** (⌘F or Ctrl+F) for matches inside the active document.
- Switch open documents with Ctrl+Tab or Ctrl+Shift+Tab. Each remembers its own view, zoom, scroll position, selections and searches while open. Use the arrows by Find or Alt+Left and Alt+Right to revisit a location.
- **Open tools** returns you to a tool and its document. Use **+** on an active alignment or assembly page to open an independent draft. The × hides a shortcut. Search the workspace to find a hidden draft. Save long-term work with **Save unfinished design**.
- Under **View → Display and Recovery…**, change the interface size, reset table widths and panel positions or choose the update channel. Use ⌘ or Ctrl with +, − and 0 to zoom the interface or return to 100%. The zoom control beneath a map affects the map alone.
- Click a sortable table heading to change the order. Drag its right edge to resize the column. Click the arrow beside an Inspector section to collapse it.

![Search across the workspace](screenshots/0.6/search.png)

## Make and save an edit

In Sequence, **Edit bases** starts at the current selection or the first visible row. An amber edge marks the editable area. Turn **Edit bases** off to return to reading.

Select DNA and choose **Edit → Insert, Replace or Delete DNA…**. Preview the result before applying it. Use Undo to return to an earlier state. In Features, check annotations and choose **Remove selected features** to remove them together. One Undo restores them. Full primer oligos are retained. Select a feature to edit its annotation; use Add Feature to annotate selected DNA or start auto annotation.

An amber dot marks an edited document. Choose **File → Save** to keep a `.pcraft` master with annotations, primers, retained edit history and supported analyses. **File → Save As…** changes the active file and its tab name. Hover over the tab to check the path. Saving an existing project under a new filename gives the new project a separate identity for conversation links. Choose **File → Open as Copy…** to edit a separate, unsaved copy. Opening an already open project normally returns to its tab.

If another program changes a project on disk, choose a new filename when prompted. Review both copies before replacing either. When closing unsaved documents you can save, discard or cancel. Exchange exports such as GenBank, FASTA and SnapGene format preserve different subsets of the project.

**View → What Changed?** compares the active document with an available source, a saved or previous state, or another open document. Use **Show in Sequence** to inspect a changed span. **View → Edit History…** opens the graph of retained edits. Click **Compare** next to a state before restoring it. Use **Back to editor** to leave either review.

## Recover after an interruption

Local recovery is on by default. The app takes a snapshot after about three seconds of inactivity or every 30 seconds during continuous edits. After an unexpected shutdown, choose **Recover** at startup or **File → Recover Workspace…** later. Use **Next snapshot** if you have more than one recovery copy. **Later** keeps the snapshot available. Recovered documents open as unsaved copies. Check them and use Save As to keep them.

Recovery includes unsaved documents and supported draft settings with their source copies. Check draft inputs and regenerate temporary previews or prepared parts. Unsubmitted dialog changes, running calculations and unsent chat text may be lost. The current recovery copy is removed on a normal exit, including when you choose Discard. Save important work explicitly. See [Verification and limitations](VALIDATION.md) for size and retention limits.

## Export a map figure

Choose **File → Export Figure…** to preview the map independently of screen zoom. Use SVG for a scalable illustration or choose a PNG width. Toggle labels, details, sites, document name and background as needed. **On the circle** uses your Tight map feature choices. Check the feature count before exporting a crowded map. The export excludes temporary previews and selection highlighting.

For Word, PowerPoint or Affinity, use the default SVG settings. PlasmidCraft draws curved feature names as vector outlines so the lettering stays visible when you resize the image. Names with characters outside the bundled alphabet use standard text. If you need to edit the names in a program that supports text along a path, choose **On the circle** and enable **Keep curved labels as editable text**. To update an older figure in a document, export it again and replace the inserted picture.

## Choose a workflow

| Task | Where to begin | Guide |
| --- | --- | --- |
| Compare complete plasmids | Open both documents; Tools → Align Whole Plasmids… | [Editing and alignment](SEQUENCE_VERIFICATION.md) |
| Align Sanger or DNA reads | Tools → Align Sanger / DNA Reads… | [PCR and assembly](WORKFLOWS.md) |
| Design ordinary or mutagenic primers | Tools → Primer Design… or Mutagenic Primer Design… | [Mutagenic primers](MUTAGENESIS.md) |
| Design Gibson / HiFi or Golden Gate cloning | Tools → Design Gibson/HiFi Cloning… or Design Golden Gate Cloning… | [Cloning design](CLONING_DESIGN.md) |
| Optimize an annotated coding sequence | Right-click a CDS → codon optimization | [Codon optimization](CODON_OPTIMIZATION.md) |
| Analyze a protein or submit BLAST | Right-click a CDS → protein analysis or protein BLAST | [Protein analysis and BLAST](PROTEIN_ANALYSIS_AND_BLAST.md) |
| Import features or auto-annotate | Tools → Feature Libraries… or Auto Annotation… | [Feature libraries and exchange](FEATURE_CATALOG_AND_EXCHANGE.md) |
| Ask connected AI to work on a copy | AI → Accounts and Models… once; then AI Assistant… | [AI connections and operations](AI_ASSISTANT.md) |

## Try the workflow examples

Choose **Help → Load Workflow Examples** for synthetic tutorial inputs demonstrating PCR, read alignment, Gibson and Golden Gate workflows. They are practice data, not experimentally validated constructs. The supplied pET-21b(+) startup plasmid is separate from these tutorials.

## Use AI deliberately

Configure a connection through **AI → Accounts and Models…**. The AI Assistant accepts messages and uses supported local tools to create new unsaved documents with operation summaries and conversation history. Sending includes the current working document and retained attachments. Use the conversation menu to return to another chat. The + starts a separate conversation and keeps this one. **Clear conversation** removes the current conversation and its retained attachments. Choose **Compare** next to a generated copy to review the changes. Save resulting documents explicitly.


## Get more help

In **Sequence**, use the **Primers** and **Enzymes** checkboxes to show or hide the corresponding tracks. In **Enzymes**, **Select all in the table** adds the currently filtered enzymes to the map and sequence display set.

Use **Help → Check for Updates…** to check GitHub for a newer installer for your platform. If one is available, open its download and run the installer to update.

Choose **Help → User Guide and Search…** to search all bundled guides, browse topics and jump to sections. The guide window is movable and stays separate from editing dialogs. Links between bundled guides work offline. External reference URLs can be copied for use in a browser.

![Preview a figure before export](screenshots/0.6/figure.png)

Review designed sequences, annotations, primer conditions and biological assumptions before laboratory use. See [Verification and limitations](VALIDATION.md).

## Rename a plasmid

Click the document name above the workspace or the name inside the Map. The name becomes an editable text field at that location. Press Enter to apply or Escape to cancel. Undo/Redo include renaming. Save the document to retain the new name; the existing disk filename does not change automatically.
