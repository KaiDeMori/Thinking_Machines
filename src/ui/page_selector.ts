/**
 * The page selector, a fixed action in the bottom-right corner of the Conversation page: the
 * previous page, a dropdown with every page, "3 / 7", and the next page. It pages through the
 * complete turns from anywhere in the chat. The page drives it: `render` tells it the page in view
 * and the number of pages, `set_visible` follows the waiting state, and `on_select` asks for a page.
 */
export interface Page_selector {
  element: HTMLElement;
  // The page is counted from 1. A page count of 0 leaves the dropdown empty.
  render(page: number, page_count: number): void;
  set_visible(visible: boolean): void;
}

export function create_page_selector(config: {
  title: string;
  on_select: (page: number) => void;
}): Page_selector {
  const element = document.createElement("div");
  element.className = "page-selector";
  element.title = config.title;
  element.hidden = true;

  const previous_button = document.createElement("button");
  previous_button.type = "button";
  previous_button.textContent = "←";
  const select = document.createElement("select");
  select.className = "page-selector-select";
  const next_button = document.createElement("button");
  next_button.type = "button";
  next_button.textContent = "→";
  element.append(previous_button, select, next_button);

  let current_page = 0;
  let page_count = 0;

  previous_button.addEventListener("click", () => {
    if (current_page > 1) config.on_select(current_page - 1);
  });
  next_button.addEventListener("click", () => {
    if (current_page < page_count) config.on_select(current_page + 1);
  });
  select.addEventListener("change", () => {
    const page = Number(select.value);
    if (page >= 1 && page <= page_count && page !== current_page) config.on_select(page);
  });

  function render(page: number, next_page_count: number): void {
    if (next_page_count !== page_count) {
      select.replaceChildren();
      for (let n = 1; n <= next_page_count; n += 1) {
        const option = document.createElement("option");
        option.value = String(n);
        option.textContent = `${n} / ${next_page_count}`;
        select.append(option);
      }
    }
    page_count = next_page_count;
    current_page = page_count === 0 ? 0 : page;
    select.value = String(current_page);
    previous_button.disabled = current_page <= 1;
    next_button.disabled = current_page >= page_count;
  }

  return {
    element,
    render,
    set_visible(visible) {
      element.hidden = !visible;
    },
  };
}
