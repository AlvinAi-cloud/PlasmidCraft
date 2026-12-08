/** Track the original base 1 through fragment preparation, without guessing by sequence. */
export function cleanAssemblySource(value, sequenceLength) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof value.name !== "string" || value.name.length > 500 ||
      !Number.isSafeInteger(value.length) || value.length < 1 ||
      !(value.base1Offset === null ||
        (Number.isInteger(value.base1Offset) && value.base1Offset >= 0 && value.base1Offset < sequenceLength)))
    throw new Error("Invalid assembly source coordinates.");
  return { name: value.name, length: value.length, base1Offset: value.base1Offset };
}

export function assemblySourceRecord(record) {
  return {
    ...record,
    assemblySource: cleanAssemblySource(record.assemblySource || {
      name: record.name || "Source DNA", length: record.sequence.length, base1Offset: 0,
    }, record.sequence.length),
  };
}

export function mapAssemblySource(source, pieces, edit = null) {
  if (!source.assemblySource) return undefined;
  const info = cleanAssemblySource(source.assemblySource, source.sequence.length);
  const point = info.base1Offset;
  const piece = point === null ? null : pieces.find((p) => p.start <= point && point < p.end);
  const replacedInPlace = point !== null && edit && edit.start <= point && point < edit.end &&
    edit.insertLength === edit.end - edit.start;
  return {
    ...info,
    base1Offset: !piece ? (replacedInPlace ? point : null) : piece.reverse
      ? piece.offset + piece.end - 1 - point
      : piece.offset + point - piece.start,
  };
}
