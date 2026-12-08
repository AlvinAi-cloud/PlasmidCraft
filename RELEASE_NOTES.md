# PlasmidCraft 0.5.1

Updated desktop plasmid viewer, editor and cloning design workspace.

- Click a selected annotation again to deselect it in Map, Sequence, Features and the Inspector.
- Open tools appear in a return-tab row. Inspect another view or plasmid, then return to the working document with draft settings, results and scroll position retained.
- Restriction fragments show their original source coordinates and length, including origin-crossing ranges, in preparation tables, fragment choices and construct order.
- Circular assemblies use the largest retained fragment as the numbering reference. Its original base 1 is preserved when retained; otherwise numbering starts at that fragment's beginning. Annotations and primer sites follow the new coordinates. This applies to restriction ligation, overlap assembly, Gibson/HiFi and Golden Gate design. Linear products retain their declared order.
- Removed the redundant text below the digest-fragment selector. The selected fragment's coordinates and length remain in the selector.
- Saved unfinished cloning designs retain restriction-enzyme and fragment choices. Fragment source numbering is preserved in native .pcraft files and edit history.

Prepared by Huiwang Ai at the University of Virginia with ChatGPT Codex. Contact: huiwang.ai@virginia.edu.

Downloads include Mac Apple Silicon and Intel DMGs, Windows x64 NSIS, Debian/Ubuntu amd64 .deb, matching source and checksums. The app name remains PlasmidCraft. Mac bundles are ad-hoc signed without Apple notarization; Windows packages are unsigned.

Users of 0.5 can use Help → Check for Updates. Users upgrading from 0.41 or 0.42 should install 0.5.1 manually once because those earlier update checkers compare the version numbers differently.

Feature lists can be imported from an existing SnapGene installation; instructions are in Help → Feature Libraries and File Formats. Vendor databases are not bundled. Keep .pcraft master documents, save unfinished cloning work as .pcdesign, and review designed constructs before experimental use. Tool tabs are kept for the current app session; there is no autosave or crash recovery.
