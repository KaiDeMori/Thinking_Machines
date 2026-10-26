import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { read_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_database_versions, run_version_change, type Database_versions } from "@src/storage/indexed_db";
import { read_unsent_prompt, save_unsent_prompt } from "@src/storage/unsent_prompt_store";
import { fixed_action_slot } from "@src/ui/fixed_actions";

import {
  button_labelled,
  capture_the_downloads,
  clean_up_after_the_test,
  create_mount_point,
  open_conversation_through_router,
  personal_data_database_name,
  prepare_a_fresh_browser,
  start_the_check,
  store_before_a_raise,
  UI_text,
  until_the_update_notice_is_shown,
  type Course_of_the_check,
} from "./helpers";

beforeEach(prepare_a_fresh_browser);

afterEach(clean_up_after_the_test);

// A database at the version above the version this build opens, with the object stores the app creates, as a later build would leave it: the open at `database_version` refuses it. The check is handed a raise from that version.
async function store_database_of_a_later_build(): Promise<Database_versions> {
  const later_version = (await read_database_versions()).opened_version + 1;
  await new Promise<void>((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, later_version);
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: later_version,
        record_failure_and_abort: (error) => reject(error),
      });
    };
    open_request.onsuccess = () => {
      open_request.result.close();
      resolve();
    };
    open_request.onerror = () => reject(open_request.error);
  });
  return { stored_version: later_version, opened_version: later_version + 1 };
}

describe("Fixed actions and inline controls", () => {
  test("When the Home fixed action clears the active conversation's id, the unsent prompt stays with its conversation", async () => {
    const { conversation_id } = await open_conversation_through_router();
    save_unsent_prompt(conversation_id, "A draft that is not sent.");

    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();

    expect({ active_id: read_active_conversation_id(), unsent_prompt: read_unsent_prompt(conversation_id) }).toEqual({
      active_id: null,
      unsent_prompt: "A draft that is not sent.",
    });
  });

  test('"Now" is removed after success and after failure', async () => {
    const after_pressing_now = async (versions: Database_versions) => {
      const check = start_the_check(create_mount_point(), versions);
      const now = await until_the_update_notice_is_shown();
      now.click();
      await check.ended;
      return {
        course: check.course(),
        now_in_the_document: now.isConnected,
        forward_steps_left: fixed_action_slot("bottom_right").childElementCount,
      };
    };
    capture_the_downloads();
    const after_success = await after_pressing_now(await store_before_a_raise());
    globalThis.indexedDB = new IDBFactory();
    capture_the_downloads(new Error("The browser of the test refused the download."));
    const after_a_failed_backup = await after_pressing_now(await store_before_a_raise());
    globalThis.indexedDB = new IDBFactory();
    capture_the_downloads();
    const after_a_failed_open = await after_pressing_now(await store_database_of_a_later_build());
    const removed = (course: Course_of_the_check) => ({ course, now_in_the_document: false, forward_steps_left: 0 });
    expect({ after_success, after_a_failed_backup, after_a_failed_open }).toEqual({
      after_success: removed("resolved"),
      after_a_failed_backup: removed("rejected"),
      after_a_failed_open: removed("rejected"),
    });
  });
});
