import "../styles/what_otis_keeps_page.css";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import { notebooks_store_name } from "../storage/indexed_db";
import { put_record } from "../storage/seam/database_seam";
import { read_notebook, validate_stored_notebook } from "../storage/notebook_store";
import { read_person_information } from "../storage/person_information_store";

/** Shows the person what Otis keeps about them, the notebook and the person information. The page reads both and writes nothing. */
export function render_what_otis_keeps_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.what_otis_keeps.page_heading;

  const explanation = document.createElement("p");
  explanation.textContent = text.what_otis_keeps.explanation;

  const notebook_section = document.createElement("div");
  notebook_section.className = "what-otis-keeps__notebook";

  const person_information_section = document.createElement("div");
  person_information_section.className = "what-otis-keeps__person-information";

  mount_point.append(page_heading, explanation, notebook_section, person_information_section);
  void fill_sections(notebook_section, person_information_section, text);
}

// The sections are in the page before the reads answer, so the reads of a page the person has already left fill sections that are no longer in the document.
async function fill_sections(
  notebook_section: HTMLElement,
  person_information_section: HTMLElement,
  text: UI_strings,
): Promise<void> {
  const [notebook, person_information] = await Promise.all([read_notebook(), read_person_information()]);
  // THROWAWAY BREAK 4: a put of the notebook after the read, with the very value that was read.
  if (notebook !== null) {
    await put_record({ store_name: notebooks_store_name, record: notebook, validate: validate_stored_notebook });
    console.log("BREAK 4: the identical put of the notebook has landed");
  }

  const pages = Object.entries(notebook?.pages ?? {});
  if (pages.length === 0) {
    notebook_section.append(build_empty_line(text.what_otis_keeps.notebook_empty));
  } else {
    for (const [page_title, markdown] of pages) {
      notebook_section.append(build_notebook_page_fold(page_title, markdown, text));
    }
  }

  // The meeting creates the person information empty, so an empty text is shown as none stored.
  if (person_information === null || person_information.trim() === "") {
    person_information_section.append(build_empty_line(text.what_otis_keeps.person_information_empty));
  } else {
    person_information_section.append(build_person_information_fold(person_information, text));
  }
}

function build_notebook_page_fold(page_title: string, markdown: string, text: UI_strings): HTMLElement {
  return build_fold(page_title, (body) => {
    body.replaceChildren(
      markdown.trim() === ""
        ? build_empty_line(text.what_otis_keeps.notebook_page_empty)
        : build_rendered_markdown(markdown),
    );
  });
}

// Every opening shows the warning first, also after the text was shown, so the person information is read only on the person's own Show me.
function build_person_information_fold(person_information: string, text: UI_strings): HTMLElement {
  return build_fold(text.what_otis_keeps.person_information_header, (body, header) => {
    const warning = document.createElement("p");
    warning.textContent = text.what_otis_keeps.person_information_warning;

    const reveal_button = document.createElement("button");
    reveal_button.type = "button";
    reveal_button.className = "what-otis-keeps__reveal";
    reveal_button.textContent = text.what_otis_keeps.reveal_button;
    reveal_button.addEventListener("click", () => {
      // Show me leaves together with the warning, so focus goes to the fold's header rather than staying on a button that is gone.
      header.focus({ preventScroll: true });
      body.replaceChildren(build_rendered_markdown(person_information));
    });

    body.replaceChildren(warning, reveal_button);
  });
}

/**
 * A fold looks and works like a category fold of the shelf on Home, but nothing remembers it: every fold starts closed.
 * `fill_body` runs on every opening, before the body shows, so each opening shows what that opening calls for.
 */
function build_fold(title: string, fill_body: (body: HTMLElement, header: HTMLButtonElement) => void): HTMLElement {
  const fold = document.createElement("div");
  fold.className = "what-otis-keeps__fold";

  const header = document.createElement("button");
  header.type = "button";
  header.className = "what-otis-keeps__fold-header";
  // The header cuts a long title with an ellipsis; the tooltip carries the whole of it.
  header.title = title;
  const marker = document.createElement("span");
  marker.className = "what-otis-keeps__fold-marker";
  marker.textContent = "▾";
  const title_element = document.createElement("span");
  title_element.className = "what-otis-keeps__fold-title";
  title_element.textContent = title;
  header.append(marker, title_element);

  const body = document.createElement("div");
  body.className = "what-otis-keeps__fold-body";

  const apply_folded = (now_folded: boolean): void => {
    header.toggleAttribute("data-folded", now_folded);
    body.hidden = now_folded;
  };
  apply_folded(true);

  header.addEventListener("click", () => {
    const now_folded = !header.hasAttribute("data-folded");
    if (now_folded) {
      // The page never leaves focus on an element it hides.
      if (body.contains(document.activeElement)) header.focus({ preventScroll: true });
    } else {
      fill_body(body, header);
    }
    apply_folded(now_folded);
  });

  fold.append(header, body);
  return fold;
}

function build_rendered_markdown(markdown: string): HTMLElement {
  const container = document.createElement("div");
  container.className = "otis-reply";
  container.innerHTML = render_markdown_to_safe_html(markdown);
  return container;
}

function build_empty_line(line: string): HTMLParagraphElement {
  const empty_line = document.createElement("p");
  empty_line.className = "what-otis-keeps__empty-line";
  empty_line.textContent = line;
  return empty_line;
}
