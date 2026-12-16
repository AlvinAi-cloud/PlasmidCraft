# Public common-feature catalog

See [catalog guide](../../docs/FEATURE_CATALOG_AND_EXCHANGE.md) for sources, matching limitations, licensing context and rebuilding. `curation.json` pins reviewed entries to 13 public INSDC record snapshots. `common-plasmid-features.pclib` is the 68-entry core library. The generated runtime module is `viewer/common-features.mjs`.

These public data records are redistributed under the [INSDC access/use policy](https://www.insdc.org/policy/), with scientific source attribution in each entry. PlasmidCraft code is MIT licensed; third-party sequence data and biological motifs retain their own provenance. No installed SnapGene feature-database content is included here.

Peptide tags group synonymous DNA pattern families in one entry. Myc has one entry containing eight patterns; matching covers all eight without duplicating the library row. Libraries with alternate patterns use `.pclib` format version 2 and retain all patterns in CSV exports.

## Expanded offline catalog

[Adames NR, Wilson ML, Fang G, Lux MW, Glick BS and Peccoud J. GenoLIB: a database of biological parts derived from a library of common plasmid features. Nucleic Acids Research 43 (2015), 4823–4832](https://doi.org/10.1093/nar/gkv272), Supplemental File S4, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The 996 additional entries come from the published [S4 archive](https://pmc-oa-opendata.s3.amazonaws.com/PMC4446419.1/supp_gkv272_nar-03388-h-2014-File009.zip). The importer verifies the SHA-256 of its combined SBOL document. It selects the families in `genolib-families.json`, keeps records of 25–10,000 bases, prefers existing core references and collapses repeated patterns across host lists and orientations. A family label omits the source variant suffix. The record ID and Sequence Ontology term remain in provenance. Labels, display categories, colors, attribution and checksums are supplied by PlasmidCraft. Source sequence letters are uppercased.

To rebuild, run `node scripts/build-common-features.mjs` followed by `python3 scripts/import-genolib.py /path/to/S4.zip`. The checked-in `viewer/genolib-data.mjs` makes those steps optional. The application combines both public inputs in `viewer/unified-library.mjs`. Select **Common plasmid features** and use **Export .pclib** for a portable copy of the complete public library. Saved imports are read at runtime and never used to build the public catalog.
