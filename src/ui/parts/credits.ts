// The credits of photos taken from Wikimedia Commons, from
// public/photos/CREDITS.md. vite.config.ts reads them at build time.

export interface Credit {
  author: string;
  licence: string;
  /** Absent for the public domain. */
  licenceUrl?: string;
  source: string;
}

const LINK = /^\[(.*)\]\((.*)\)$/;

/** The table's rows, by file name, each with the fingerprint of the photo it is for. */
export function parseCredits(text: string): Record<string, Credit & { fingerprint: string }> {
  const rows = text.split("\n").filter((l) => /^\| \S+\.(jpg|svg) \|/.test(l));
  return Object.fromEntries(rows.map((row) => {
    const [file, author, licence, source, fingerprint] = row.split(" | ").map((c) => c.replace(/^\| | \|$/g, "").trim());
    const linked = LINK.exec(licence);
    return [file, {
      author, licence: linked?.[1] ?? licence, licenceUrl: linked?.[2], source: LINK.exec(source)?.[2] ?? source, fingerprint,
    }];
  }));
}

/** Only for files that are still the credited ones: somebody's own photo in its place gets no credit. */
export function creditsFor(text: string, fingerprints: Record<string, string>): Record<string, Credit> {
  return Object.fromEntries(Object.entries(parseCredits(text)).flatMap(([file, { fingerprint, ...credit }]) =>
    fingerprints[file]?.startsWith(fingerprint) ? [[file.replace(/\.\w+$/, ""), credit]] : []));
}
