let manifest: Promise<Record<string, string>> | undefined;

/** A product's remoteEntry from this area's own manifest (served by this micro, wherever it runs). */
export async function resolveProductEntry(product: string): Promise<string | undefined> {
  manifest ??= fetch(new URL('/alpha.manifest.json', import.meta.url))
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
    .catch(() => ({}));
  return (await manifest)[product];
}
