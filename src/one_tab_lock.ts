import { current_UI_strings } from "./localisation/current_UI_strings";
import { apply_document_language } from "./localisation/document_language";

// The browser shares a lock name across the pages of one HTTP origin, and the HTTP origin serves more than this app, so the name carries the storage prefix.
const one_tab_lock_name = "otis_dio_one_tab";

/**
 * Makes this tab the one tab Otis runs in, or stops Otis in it.
 * The first tab takes the browser lock through the Web Locks API and keeps it until its page is gone. When that tab closes, the browser releases the lock, and a reload of another tab takes it.
 * Resolves in the tab that holds the lock, and at once in a browser without the Web Locks API, where the check is skipped.
 * In a tab that cannot take the lock, it renders one sentence in the mount point and never resolves, so the code after the `await` in the calling module does not run: no router, no database open, no API call.
 */
export async function become_the_one_tab(mount_point: HTMLElement | null): Promise<void> {
  if (await claim_one_tab_lock()) return;
  if (mount_point) render_open_in_another_tab(mount_point);
  await never_settling_promise();
}

// Answers whether this tab may run Otis: it took the lock, or there is no lock to ask for.
function claim_one_tab_lock(): Promise<boolean> {
  // The Web Locks API exists in a secure context only, so a page on plain HTTP outside localhost has none.
  if (typeof navigator.locks === "undefined") return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks
      .request(one_tab_lock_name, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        // The lock lasts while the promise this callback returns is pending, so the tab that got it never settles it.
        return lock === null ? undefined : never_settling_promise();
      })
      .catch((caught_error: unknown) => {
        // A browser that refuses the request cannot tell whether another tab is open, so the check is skipped, as in a browser without the API.
        console.warn(caught_error);
        resolve(true);
      });
  });
}

// The stored language is the one thing this function reads from storage, because the sentence is interface text.
function render_open_in_another_tab(mount_point: HTMLElement): void {
  // The router applies the document language on each navigation, and this tab starts no router.
  apply_document_language();
  const sentence = document.createElement("p");
  sentence.textContent = current_UI_strings().one_tab.open_in_another_tab;
  mount_point.replaceChildren(sentence);
}

function never_settling_promise(): Promise<never> {
  return new Promise<never>(() => {});
}
