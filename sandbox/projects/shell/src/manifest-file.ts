// Read before federation exists: this file must not import any shared library
// (they only resolve once initFederation has set up the import map).
export interface RemoteEntryMeta {
  readonly name: string;
  readonly entry: string;
  readonly path: string;
  readonly label: string;
  readonly order: number;
}

interface RoutesManifestFile {
  remotes: Record<string, { entry: string; path: string; label: string; order?: number }>;
}

/** Reads federation.manifest.json: the federation map plus what the shell needs for routes and menu. */
export async function readRoutesManifest(): Promise<{ federation: Record<string, string>; entries: RemoteEntryMeta[] }> {
  const file = (await (await fetch('federation.manifest.json')).json()) as RoutesManifestFile;
  const entries = Object.entries(file.remotes)
    .filter(([, r]) => /^[a-z][a-z0-9-]*$/.test(r.path) && r.label.trim() !== '')
    .map(([name, r]) => ({ name, entry: r.entry, path: r.path, label: r.label, order: r.order ?? 0 }))
    .sort((a, b) => a.order - b.order);
  return { federation: Object.fromEntries(entries.map((e) => [e.name, e.entry])), entries };
}
