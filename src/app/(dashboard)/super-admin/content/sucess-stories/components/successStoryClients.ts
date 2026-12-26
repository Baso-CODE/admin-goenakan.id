export type ClientData = { id: string; name: string };
export const CLIENT_SELECTION_LIMIT = 100;

/** Keep option identity exact, deduplicate only options from the master endpoint. */
export function decodeClientOptions(payload: unknown): ClientData[] {
  const wrapped = payload as { data?: unknown } | null;
  const list = wrapped?.data ?? payload;
  if (!Array.isArray(list)) throw new Error("Data klien tidak valid");
  const options = new Map<string, ClientData>();
  for (const entry of list) {
    if (typeof entry?.id === "string" && entry.id.trim() &&
        typeof entry.name === "string") {
      options.set(entry.id, { id: entry.id, name: entry.name || "-" });
    }
  }
  return [...options.values()];
}

const normalize = (text: string) => text.trim().toLocaleLowerCase();

export function filterClientOptions(options: readonly ClientData[], search: string): ClientData[] {
  const needle = normalize(search);
  return options.filter(client => normalize(client.name).includes(needle));
}

/** Initial labels survive failed master fetches; current master labels take precedence. */
export function clientLabelIndex(initial: readonly ClientData[], options: readonly ClientData[]): Map<string, string> {
  return new Map([...initial, ...options].map(client => [client.id, client.name]));
}

/** Duplicate names are disambiguated by ID, not collapsed into one option. */
export function duplicateClientNames(labels: ReadonlyMap<string, string>): Set<string> {
  const counts = new Map<string, number>();
  for (const name of labels.values()) {
    const key = normalize(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name));
}

export function describeClient(id: string, labels: ReadonlyMap<string, string>, duplicates: ReadonlySet<string>) {
  const label = labels.get(id);
  if (!label) return { name: "Klien tidak tersedia", identifier: id };
  return { name: label, identifier: duplicates.has(normalize(label)) ? id : undefined };
}

export function removeClientId(value: string[], id: string): string[] {
  return value.filter(selected => selected !== id);
}

/** First selected ID remains primary; removing it promotes the next selected ID.
 * Never infer, reorder, or drop existing IDs based on master availability.
 */
export function toggleClientId(value: string[], id: string, options: readonly ClientData[]): string[] {
  if (value.includes(id)) return removeClientId(value, id);
  if (value.length >= CLIENT_SELECTION_LIMIT || !options.some(option => option.id === id)) return value;
  return [...value, id];
}
