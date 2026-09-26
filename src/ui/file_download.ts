const download_filename_prefix = "OTIS";

// The object URL outlives the click by a moment: browsers start the download asynchronously, and a URL revoked in the same task can leave the download with nothing to read.
const object_url_revoke_delay_ms = 10000;

/**
 * `OTIS_<what>_<YYYY-MM-DD>_<HH-mm>.<extension>` in local time — date first so files sort chronologically, hyphens only so every browser accepts the name as given.
 */
export function build_download_filename(what: string, extension: string, now: Date): string {
  const date_part = [now.getFullYear(), pad_two(now.getMonth() + 1), pad_two(now.getDate())].join("-");
  const time_part = [pad_two(now.getHours()), pad_two(now.getMinutes())].join("-");
  return `${download_filename_prefix}_${what}_${date_part}_${time_part}.${extension}`;
}

/**
 * Hands the content to the browser as a download under the given name — the one route every browser offers: whether a save dialog appears or the file lands in the downloads folder is the person's browser setting.
 */
export function trigger_file_download(filename: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), object_url_revoke_delay_ms);
}

function pad_two(value: number): string {
  return String(value).padStart(2, "0");
}
