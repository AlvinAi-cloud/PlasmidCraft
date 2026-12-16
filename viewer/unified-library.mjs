// The product catalog is assembled only from public, versioned inputs. Never
// serialize a user's library workspace into this package or a bundled export.
import { COMMON_FEATURE_LIBRARY as core } from "./common-features.mjs";
import { GENOLIB_ROWS, GENOLIB_SHA256 } from "./genolib-data.mjs";
import { normalizedAnnotationName } from "./annotation-matches.mjs";

const terms = {
  "SO:0000316": ["CDS", "Coding sequences", "#5e99ca"],
  "SO:0000167": ["promoter", "Promoters", "#80b991"],
  "SO:0000296": ["rep_origin", "Origins", "#ce995b"],
  "SO:0000141": ["terminator", "Terminators", "#ba819d"],
  "SO:0000147": ["exon", "Exons", "#67aead"],
  "SO:0000188": ["intron", "Introns", "#94ada7"],
  "SO:0000551": ["polyA_signal", "Polyadenylation", "#ba819d"],
};
const sourceURL = "https://doi.org/10.1093/nar/gkv272";
const license = "https://creativecommons.org/licenses/by/4.0/";
const publicReferences = GENOLIB_ROWS.map(([recordName, name, location, sequence, sequenceSha256]) => {
  const [type, category, color] = terms[location] || ["misc_feature", "Other elements", "#79a995"];
  const description = `GenoLIB S4 · ${recordName} · Adames et al. (2015) · CC BY 4.0`;
  return {
    id: "genolib-" + recordName, name, sequence, type, category, color,
    directional: true, description,
    qualifiers: { note: [description, sourceURL, license] },
    provenance: {
      kind: "GenoLIB S4 · CC BY 4.0", recordName, location, sourceURL,
      retrieved: "2026-12-15", recordSha256: GENOLIB_SHA256, sequenceSha256,
    },
  };
});

// Preserve the original ID, entry IDs and search precedence across upgrades.
export const COMMON_FEATURE_LIBRARY = {
  ...core, catalogVersion: 3, retrieved: "2026-12-15",
  features: [...core.features, ...publicReferences],
};

export const LIBRARY_PAGE_SIZE = 50;

export function libraryEntries(library, query = "", category = "") {
  const text = query.trim().toLowerCase();
  const rows = [];
  library.features.forEach((entry, index) => {
    if (category && category !== entry.category) return;
    const source = entry.provenance;
    if (text && ![entry.name, entry.description, entry.type, source?.accession,
      source?.peptide, source?.recordName, source?.recordName?.replaceAll("_", " ")]
      .some(value => value?.toLowerCase().includes(text))) return;
    rows.push({entry, index, library});
  });
  return rows;
}

// This is a read-only projection. Keep the original rows, including backing
// indices and source names, and never apply the single-file limit to the union.
export function browseLibraries(libraries, query, category) {
  const rows = libraries.flatMap(l => libraryEntries(l, query, category));
  if (libraries.length === 1) return rows;
  const unique = new Map();
  for (const row of rows) {
    const {entry} = row;
    const key = JSON.stringify([normalizedAnnotationName(entry), entry.type,
      entry.directional, entry.qualifiers?.codon_start || ["1"],
      entry.qualifiers?.transl_table || ["1"],
      [entry.sequence, ...(entry.alternateSequences || [])].sort()]);
    const prior = unique.get(key);
    if (prior) prior.sources.add(row.library.name);
    else unique.set(key, {...row, sources: new Set([row.library.name])});
  }
  return [...unique.values()];
}
