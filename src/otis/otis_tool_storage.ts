import {
  delete_notebook_page,
  read_notebook,
  write_notebook_page,
} from "../storage/notebook_store";
import {
  read_person_information,
  write_person_information as put_person_information,
} from "../storage/person_information_store";
import type { Notebook_effect } from "./notebook_tools";

// How the notebook and person-information tools reach storage. Every turn, a conversation turn and a meeting turn alike, hands its tools a `Turn_write_set` (turn_write_set.ts), which stages the writes. `direct_otis_tool_storage` reads and writes the stores at once; the write set reads the notebook through it.
export interface Otis_tool_storage {
  read_notebook_pages(): Promise<Record<string, string>>;
  apply_notebook_effect(effect: Notebook_effect): Promise<void>;
  read_person_information(): Promise<string>;
  write_person_information(content: string): Promise<void>;
}

export const direct_otis_tool_storage: Otis_tool_storage = {
  async read_notebook_pages() {
    const notebook = await read_notebook();
    return notebook?.pages ?? {};
  },
  async read_person_information() {
    return (await read_person_information()) ?? "";
  },
  async apply_notebook_effect(effect) {
    switch (effect.kind) {
      case "write":
        await write_notebook_page(effect.page_title, effect.content);
        return;
      case "delete":
        await delete_notebook_page(effect.page_title);
        return;
      case "none":
        return;
    }
  },
  async write_person_information(content) {
    await put_person_information(content);
  },
};
