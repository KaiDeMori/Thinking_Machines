import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import { assemble_recall_context, build_recall_context } from "@src/otis/recall_context";
import { write_notebook_page } from "@src/storage/notebook_store";
import { write_person_information } from "@src/storage/person_information_store";
import { create_user } from "@src/storage/user_store";

describe("recall_context — assemble_recall_context", () => {
  it("maps the person information and every notebook page title through, with exactly two keys", () => {
    const context = assemble_recall_context("x", { notebook_id: "notebook", pages: { A: "1", B: "2" } });
    expect(context).toEqual({ person_information: "x", notebook_page_titles: ["A", "B"] });
    expect(Object.keys(context).sort()).toEqual(["notebook_page_titles", "person_information"]);
  });

  it("is all-null for no person information and no notebook", () => {
    expect(assemble_recall_context(null, null)).toEqual({ person_information: null, notebook_page_titles: null });
  });

  it("reports no page titles for an empty notebook, even with a notebook record present", () => {
    expect(assemble_recall_context(null, { notebook_id: "notebook", pages: {} })).toEqual({
      person_information: null,
      notebook_page_titles: null,
    });
  });
});

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("recall_context — build_recall_context", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await reset_database();
  });

  it("while a current user exists, with the person information and a notebook page stored, answers both", async () => {
    create_user("Robin");
    await write_person_information("x");
    await write_notebook_page("A", "1");

    expect(await build_recall_context()).toEqual({ person_information: "x", notebook_page_titles: ["A"] });
  });
});
