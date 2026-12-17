# PlasmidCraft 0.6.2

**This update fixes missing feature labels when you insert a Tight map SVG into Microsoft Word or open it in Affinity Designer.** The default export draws curved names as vector outlines, so they stay sharp when you resize the figure. We verified the fix in Word for Mac and Affinity Designer 2.

## Exporting a map

- To fix an existing figure, export the map again and replace the picture in your document. Both the quick SVG command and **File → Export Figure…** use the new default.
- If your graphics editor supports text along a path and you want to edit individual letters, choose **On the circle** and enable **Keep curved labels as editable text**. Leave this option off for Word and Affinity.
- More precise letter spacing fits more names on crowded maps. The preview shows how many features still lack room for a label. Use **Choose features** to adjust the map.
- Names with characters outside the bundled alphabet use ordinary text. Your underlying document and feature coordinates stay unchanged.

## Installation

Save your work and choose the Apple Silicon or Intel Mac disk image, Windows x64 installer or Linux amd64 Debian package. See **INSTALLING.md** and **SHA256SUMS.txt** below. The Mac apps have ad hoc signatures and lack Apple notarization. The Windows installer is unsigned.

Prepared by **Huiwang Ai at the University of Virginia with ChatGPT Codex**. Contact [huiwang.ai@virginia.edu](mailto:huiwang.ai@virginia.edu).
