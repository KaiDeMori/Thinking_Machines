// Every file directly in otis/soundscapes/repertoire/ is gathered at build time, so authoring a
// new source needs no registration here. Sorted by path for a stable, platform-independent order.
// Each file opens with a single "#" heading, so that heading grammar delimits sources once
// concatenated — no separators needed. The glob is flat and does not recurse.
const repertoire_files = import.meta.glob<string>("../../otis/soundscapes/repertoire/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export function assemble_repertoire(files: Record<string, string>): string {
  return Object.keys(files)
    .sort()
    .map((path) => files[path].trim())
    .join("\n\n");
}

export const soundscape_repertoire: string = assemble_repertoire(repertoire_files);
