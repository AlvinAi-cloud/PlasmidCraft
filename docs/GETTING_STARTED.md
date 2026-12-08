# Getting started with PlasmidCraft

PlasmidCraft is a local desktop workspace for plasmid viewing, editing, protein analysis and cloning design. These guides are included in the app and can be read offline. Internet access is needed only for optional external services such as connected AI and NCBI BLAST.

## Start with a real plasmid

The app opens the supplied **pET-21b(+)** plasmid (5,442 bp) by default. Its original file is `examples/pET-21b(+).dna` in the source distribution. Choose **Help → Open pET-21b(+) Example** to reopen it. This example has annotations but no saved primers.

Choose **File → Open Sequence…**, use the Open toolbar button, or drag a sequence file into the window. Supported inputs include GenBank, DNA FASTA/plain text, SnapGene `.dna`, Sanger `.ab1` and native `.pcraft` documents. Use **File → New from Pasted Protein…** for protein input. Multi-record sequence files can open several documents. After installing the app, you can also set PlasmidCraft as the default application for supported sequence files and open them by double-clicking. In Finder, use Get Info → Open with → PlasmidCraft → Change All for a format; on Windows use Open with → Choose another app → Always. Installed packages include a PlasmidCraft document icon. Linux file managers use MIME icons and the selected icon theme.

## Find your way around

- **Map** shows circular or linear DNA. Circular/Linear changes the current document topology as well as the map. The change takes effect immediately in searches, restriction analysis, primers/PCR, ORFs, alignment, annotation, AI context and exports, even before saving. It is remembered independently for each open document, marks the document unsaved and supports Undo/Redo. Save **.pcraft** to retain it when reopening or restarting the app. Old files with a separate saved map choice apply that choice once as an undoable topology change. The original source file stays untouched until an explicit save or export. Circular DNA has no free-end metadata; Undo restores the previous linear ends. Click a feature to inspect it; click the same feature again to clear the selection. Tight map mode places labels along the circle and hides restriction-enzyme markings.
- **Sequence** is a continuous, width-adaptive DNA display. CDS translations appear below DNA, with residue numbering every five amino acids. DNA and protein selections highlight together. Choose one-letter or three-letter protein notation in the sequence controls.
- The **sequence overview** below Map and Sequence lets you select annotated regions and navigate the document.
- **View** controls panels and lists. The Inspector describes the selection; Files shows open documents.
- **Edit** contains annotation and DNA changes, selection copying and undo/redo. Floating tool windows move by their title bars and resize from the lower-right corner. Text and controls scale down with the window, with scrolling available for long content. Focus the resize corner and use arrow keys to adjust size; double-click the corner to restore the normal size.
- **Tools** contains the analysis and design workflows, including feature-library management. The toolbar provides two focused dropdowns: **Analyze** for auto annotation, restriction/PCR analysis, alignment and protein analysis, and **Design** for primers, mutagenesis, cloning/assembly, codon optimization and protein-to-DNA. **AI** contains account setup and the connected AI workspace.

Tool pages appear in the **Open tools** tab row above the workspace. Click Map, Sequence or another document to inspect it, then click the tool tab to return to its working document, draft settings, results and scroll position. The × closes the shortcut; tool drafts remain in memory until the app closes. Use **Save unfinished design** for a cloning draft you need after restarting.

## Make and save an edit

Select DNA and choose **Edit → Insert, Replace or Delete DNA…**. Preview the result before applying it. Use Undo to return to an earlier state. In Features, check annotations and choose **Remove selected features** to remove them together; one Undo restores them. Full primer oligos are retained. Select a feature to edit its annotation; use Add Feature to annotate selected DNA or start auto annotation.

Use **Save PlasmidCraft Document** to save `.pcraft`, which retains the supported document state, annotations, primers and saved analyses. Export GenBank, FASTA, SVG or **Export SnapGene format** for exchange. Exchange formats retain different subsets of information; keep a `.pcraft` master copy. There is no autosave or crash recovery.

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

Configure a connection through **AI → Accounts and Models…**. The AI Assistant accepts messages and uses supported local tools to create new unsaved documents with operation summaries and conversation history. Sending includes the current working document and retained attachments. Save resulting documents explicitly.


## Get more help

In **Sequence**, use the **Primers** and **Enzymes** checkboxes to show or hide the corresponding tracks. In **Enzymes**, **Select all in the table** adds the currently filtered enzymes to the map and sequence display set.

Use **Help → Check for Updates…** to check GitHub for a newer installer for your platform. If one is available, open its download and run the installer to update.

Choose **Help → User Guide and Search…** to search all bundled guides, browse topics and jump to sections. The guide window is movable and stays separate from editing dialogs. Links between bundled guides work offline. External reference URLs can be copied for use in a browser.

![Offline Help window](screenshots/0.36/help.png)

Review designed sequences, annotations, primer conditions and biological assumptions before laboratory use. See [Verification and limitations](VALIDATION.md).

## Rename a plasmid

Click the document name above the workspace or the name inside the Map. The name becomes an editable text field at that location. Press Enter to apply or Escape to cancel. Undo/Redo include renaming. Save the document to retain the new name; the existing disk filename does not change automatically.
