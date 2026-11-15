import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";

import { verify_api_key_connection } from "@src/anthropic/anthropic_client_seam";
import type { Connection_test_outcome } from "@src/anthropic/connection_outcome";
import type { Navigate, Route } from "@src/app_router";
import { is_any_personal_data_stored } from "@src/backup/personal_data_check";
import { determine_initial_route } from "@src/initial_route";
import type { Locale_id } from "@src/localisation/locale";
import { render_API_key_page } from "@src/pages/API_key_page";
import { render_first_startup_language_page } from "@src/pages/first_startup_language_page";
import { render_first_startup_question_page } from "@src/pages/first_startup_question_page";
import { set_active_conversation_id } from "@src/storage/active_conversation_id_store";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { set_onboarding_completion_flag } from "@src/storage/onboarding_completion_flag_store";
import { save_onboarding_resume_step } from "@src/storage/onboarding_resume_step_store";
import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { write_first_startup_language } from "@src/storage/technical_config_storage";
import { fixed_action_slot } from "@src/ui/fixed_actions";

import {
  become_onboarded_install,
  button_labelled,
  capture_the_downloads,
  clean_up_after_the_test,
  create_mount_point,
  let_pending_work_finish,
  page_of_route_is_shown,
  personal_data_database_name,
  prepare_a_fresh_browser,
  required_element,
  start_router,
  start_the_check,
  store_API_key,
  store_before_a_raise,
  store_conversation,
  type_into,
  UI_text,
  until,
  until_the_update_notice_is_shown,
  well_formed_API_key,
} from "./helpers";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const original = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...original, verify_api_key_connection: vi.fn() };
});

// Passes through to the real check unless a test installs an answer of its own, so a test can make the check fail.
vi.mock("@src/backup/personal_data_check", async (import_original) => {
  const original = await import_original<typeof import("@src/backup/personal_data_check")>();
  return { ...original, is_any_personal_data_stored: vi.fn(original.is_any_personal_data_stored) };
});

beforeEach(() => {
  prepare_a_fresh_browser();
  vi.mocked(verify_api_key_connection).mockReset();
  vi.mocked(is_any_personal_data_stored).mockReset();
});

afterEach(clean_up_after_the_test);

// The connection test's answer is the test's own data, as the model's is: the field is given a well-formed API key, Test is pressed, and the test ends in the outcome given.
function run_the_connection_test(mount_point: HTMLElement, outcome: Connection_test_outcome): void {
  vi.mocked(verify_api_key_connection).mockResolvedValueOnce(outcome);
  type_into(required_element<HTMLTextAreaElement>(mount_point, "#anthropic_api_key_input"), well_formed_API_key);
  button_labelled(mount_point, UI_text().technical_config.test).click();
}

// The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out: the routes it asks for once its connection test has passed, up to the one it enters after the preload.
async function routes_after_a_successful_test(
  render_page: (mount_point: HTMLElement, navigate: Navigate) => void,
): Promise<Route[]> {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_page(mount_point, navigate);
  await until(() => mount_point.querySelector("#anthropic_api_key_input") !== null, "the page holds the API key field");
  run_the_connection_test(mount_point, { status: "connection_ok" });
  await until(() => navigate.mock.calls.length >= 2, "the page has entered a route after the preload");
  mount_point.remove();
  return navigate.mock.calls.map(([route]) => route);
}

// The language page is rendered on its own, without the router, and the button labelled as given is pressed: the routes the page asks for are recorded, and none of them is carried out.
function choose_on_the_language_page(label: string): Route[] {
  const mount_point = create_mount_point();
  const navigate = vi.fn<Navigate>();
  render_first_startup_language_page(mount_point, navigate);
  button_labelled(mount_point, label).click();
  mount_point.remove();
  return navigate.mock.calls.map(([route]) => route);
}

// The page is entered through the router, so the fixed actions of its route are mounted as well; its folds are in once both stores have answered.
async function open_what_otis_keeps_through_router(): Promise<{ mount_point: HTMLElement }> {
  become_onboarded_install();
  const { mount_point, navigate } = start_router();
  navigate({ name: "what_otis_keeps" });
  await until(
    () => mount_point.querySelector(".what-otis-keeps__fold") !== null,
    "the page What Otis keeps has rendered its folds",
  );
  return { mount_point };
}

function fold_header_titled(root: ParentNode, title: string): HTMLButtonElement {
  const match = Array.from(root.querySelectorAll<HTMLButtonElement>(".what-otis-keeps__fold-header")).find(
    (header) => header.querySelector(".what-otis-keeps__fold-title")?.textContent === title,
  );
  if (match === undefined) throw new Error(`No fold is titled "${title}".`);
  return match;
}

async function stored_version_in_the_browser(): Promise<number | undefined> {
  return (await indexedDB.databases()).find((database) => database.name === personal_data_database_name)?.version;
}

describe("The pages and the router", () => {
  test("Nothing on What Otis keeps writes: the notebook and the person information are exactly as stored after folding, Show me and leaving through Home", async () => {
    // The pages are stored out of alphabetical order and each text ends in a line break, so a write that sorts the pages or trims a text shows in what is read back.
    const stored_pages: [string, string][] = [
      ["Plans for the autumn", "A walk along the coast, with the good camera.\n"],
      ["Garden notes", "The **tomatoes** need more sun than the beans.\n\n- water on Mondays\n- compost in May\n"],
    ];
    const stored_person_information = "Curious about everything, and fond of long walks.\n\nPrefers short answers.\n";
    for (const [page_title, markdown] of stored_pages) await write_notebook_page(page_title, markdown);
    await write_person_information(stored_person_information);
    // A write that puts back exactly what it read leaves the stored state as it was, so the comparison at the end cannot see it; the spy records every transaction the app opens from here on and lets the real one run.
    const transaction_spy = vi.spyOn(IDBDatabase.prototype, "transaction");
    const { mount_point } = await open_what_otis_keeps_through_router();
    const [first_page_title] = stored_pages[0];

    // One notebook fold is opened and closed, the person information's fold is opened and Show me is pressed, and the person leaves through Home.
    const first_page_header = fold_header_titled(mount_point, first_page_title);
    first_page_header.click();
    first_page_header.click();
    fold_header_titled(mount_point, UI_text().what_otis_keeps.person_information_header).click();
    button_labelled(mount_point, UI_text().what_otis_keeps.reveal_button).click();
    button_labelled(fixed_action_slot("top_left"), UI_text().common.home).click();
    // A write the page started on the way gets the time to land before the stores are read.
    await let_pending_work_finish();

    expect({
      notebook_pages: Object.entries((await read_notebook())?.pages ?? {}),
      person_information: await read_person_information(),
    }).toEqual({ notebook_pages: stored_pages, person_information: stored_person_information });
    // The app opened no transaction in the mode `readwrite`. The spy is restored by `vi.restoreAllMocks()` in `afterEach`.
    expect(transaction_spy.mock.calls.filter(([, mode]) => mode === "readwrite")).toEqual([]);
  });

  test('Until "Now" is pressed, the check does not resolve and the stored version is unchanged', async () => {
    capture_the_downloads();
    const versions = await store_before_a_raise();
    // With `database_version` at 1 an open at it would leave the stored version as it is; an open that names a version is what raises it, so each one is recorded. The spy lets every open run, and `vi.restoreAllMocks()` in `afterEach` restores it.
    const open_spy = vi.spyOn(IDBFactory.prototype, "open");
    const check = start_the_check(create_mount_point(), versions);
    const now = await until_the_update_notice_is_shown();
    await let_pending_work_finish();
    const before_now = {
      course: check.course(),
      stored_version: await stored_version_in_the_browser(),
      opens_naming_a_version: open_spy.mock.calls.filter(
        ([name, version]) => name === personal_data_database_name && version !== undefined,
      ),
    };
    now.click();
    await check.ended;
    expect({ before_now, once_pressed: check.course() }).toEqual({
      before_now: { course: "waiting", stored_version: versions.stored_version, opens_naming_a_version: [] },
      once_pressed: "resolved",
    });
  });

  test("`determine_initial_route` decides the entry: no API key and no per-install language stored, the language page; no API key stored, the API key page; no personal data stored, the question page; the onboarding completion flag not set, onboarding at the saved resume step or at the appearance step if none is saved; an active conversation stored, that conversation; otherwise Home", async () => {
    // Each start finds only the state written for it, through the stores. Each state meets one rule with the rules before it out of the way, and the second and the fourth show that the two rules on a missing API key come before the rules after them. The saved resume step is a step other than the appearance step, so the entry shows which of the two it is.
    const entry_of_a_start_with = async (write_stored_state: () => void | Promise<void>): Promise<Route> => {
      globalThis.indexedDB = new IDBFactory();
      localStorage.clear();
      await write_stored_state();
      return await determine_initial_route();
    };

    expect({
      a_fresh_browser: await entry_of_a_start_with(() => {}),
      an_onboarded_install_in_a_conversation_without_an_API_key_or_a_per_install_language: await entry_of_a_start_with(
        async () => {
          set_onboarding_completion_flag();
          set_active_conversation_id(await store_conversation());
        },
      ),
      a_per_install_language_alone: await entry_of_a_start_with(() => write_first_startup_language("deutsch")),
      an_onboarded_install_in_a_conversation_with_a_per_install_language_but_no_API_key: await entry_of_a_start_with(
        async () => {
          write_first_startup_language("deutsch");
          set_onboarding_completion_flag();
          set_active_conversation_id(await store_conversation());
        },
      ),
      an_API_key_alone: await entry_of_a_start_with(store_API_key),
      an_API_key_and_a_stored_conversation: await entry_of_a_start_with(async () => {
        store_API_key();
        await store_conversation();
      }),
      an_API_key_and_a_saved_resume_step: await entry_of_a_start_with(() => {
        store_API_key();
        save_onboarding_resume_step("welcome");
      }),
      an_onboarded_install_in_a_conversation: await entry_of_a_start_with(async () => {
        become_onboarded_install();
        set_active_conversation_id(await store_conversation());
      }),
      an_onboarded_install: await entry_of_a_start_with(become_onboarded_install),
    }).toEqual({
      a_fresh_browser: { name: "first_startup_language" },
      an_onboarded_install_in_a_conversation_without_an_API_key_or_a_per_install_language: { name: "first_startup_language" },
      a_per_install_language_alone: { name: "API_key" },
      an_onboarded_install_in_a_conversation_with_a_per_install_language_but_no_API_key: { name: "API_key" },
      an_API_key_alone: { name: "first_startup_question" },
      an_API_key_and_a_stored_conversation: { name: "onboarding", step: "appearance" },
      an_API_key_and_a_saved_resume_step: { name: "onboarding", step: "welcome" },
      an_onboarded_install_in_a_conversation: { name: "conversation" },
      an_onboarded_install: { name: "home" },
    });
  });

  test("In `determine_initial_route`, the check for stored personal data is `is_any_personal_data_stored`. A failed check counts as personal data stored", async () => {
    // A browser with the API key and nothing else stored, where the real check would find no personal data; each start's check answers what the test installs. Past the question page, such a start enters onboarding at the appearance step.
    store_API_key();
    const check = vi.mocked(is_any_personal_data_stored);

    check.mockResolvedValueOnce(false);
    const when_the_check_finds_none = await determine_initial_route();
    check.mockResolvedValueOnce(true);
    const when_the_check_finds_some = await determine_initial_route();
    check.mockRejectedValueOnce(new Error("The check of the test failed."));
    const when_the_check_fails = await determine_initial_route();

    expect({ when_the_check_finds_none, when_the_check_finds_some, when_the_check_fails }).toEqual({
      when_the_check_finds_none: { name: "first_startup_question" },
      when_the_check_finds_some: { name: "onboarding", step: "appearance" },
      when_the_check_fails: { name: "onboarding", step: "appearance" },
    });
  });

  test("A choice on the language page writes the per-install language, `otis_dio_first_startup_language`, and opens the API key page", () => {
    // Each choice is made on a fresh browser, and the per-install language is read raw under its stored name, so a renamed key fails here.
    const after_choosing = (label: string): { per_install_language: string | null; routes_asked_for: Route[] } => {
      localStorage.clear();
      const routes_asked_for = choose_on_the_language_page(label);
      return { per_install_language: localStorage.getItem("otis_dio_first_startup_language"), routes_asked_for };
    };

    expect({
      English: after_choosing("English"),
      Deutsch: after_choosing("Deutsch"),
      Español: after_choosing("Español"),
      Italiano: after_choosing("Italiano"),
    }).toEqual({
      English: { per_install_language: "english", routes_asked_for: [{ name: "API_key" }] },
      Deutsch: { per_install_language: "deutsch", routes_asked_for: [{ name: "API_key" }] },
      Español: { per_install_language: "espanol", routes_asked_for: [{ name: "API_key" }] },
      Italiano: { per_install_language: "italiano", routes_asked_for: [{ name: "API_key" }] },
    });
  });

  test("With the API key stored, the initial route is the question page only while no personal data is stored, so a browser that lost only its API key never sees the question page or the restore page", async () => {
    // On a fresh browser the API key page comes after the language page, so the choice made there is stored.
    choose_on_the_language_page("English");
    const on_a_fresh_browser = await routes_after_a_successful_test(render_API_key_page);
    // A browser that lost only its API key: an install that finished onboarding and keeps a conversation, without the API key the first start stored. Worked out once the API key is stored again, its initial route is Home.
    localStorage.clear();
    set_onboarding_completion_flag();
    await store_conversation({ turns: [{ user_prompt: "A question worth keeping.", reply_text: "A reply worth keeping." }] });
    const after_losing_only_the_API_key = await routes_after_a_successful_test(render_API_key_page);

    expect({ on_a_fresh_browser, after_losing_only_the_API_key }).toEqual({
      on_a_fresh_browser: [{ name: "preload" }, { name: "first_startup_question" }],
      after_losing_only_the_API_key: [{ name: "preload" }, { name: "home" }],
    });
  });

  test('"I\'m new here" writes the language preference, `otis_dio_language`, from the per-install language (English while none is stored) and enters onboarding at the appearance step. "I have a backup" opens the restore page', async () => {
    // Each button is pressed on the question page of a start of its own: the question page comes after the API key page, so an API key that passed the connection test is stored, and the per-install language given, if any. The page is rendered on its own, without the router, so that every navigation it asks for is recorded and none of them is carried out; the language preference is read raw under its stored name, so a renamed key fails here.
    const after_pressing = async (
      button: "new_here" | "has_backup",
      per_install_language?: Locale_id,
    ): Promise<{ language_preference: string | null; routes_asked_for: Route[] }> => {
      localStorage.clear();
      store_API_key();
      if (per_install_language !== undefined) write_first_startup_language(per_install_language);
      const mount_point = create_mount_point();
      const navigate = vi.fn<Navigate>();
      render_first_startup_question_page(mount_point, navigate);
      await until(() => page_of_route_is_shown({ name: "first_startup_question" }, mount_point), "the question page has rendered");
      // The page speaks the interface language, so the button is found by its label in that language.
      button_labelled(mount_point, UI_text().first_startup_question[button]).click();
      mount_point.remove();
      return {
        language_preference: localStorage.getItem("otis_dio_language"),
        routes_asked_for: navigate.mock.calls.map(([route]) => route),
      };
    };
    const at_the_appearance_step = [{ name: "onboarding", step: "appearance" }];

    expect({
      I_am_new_here_with_the_per_install_language_english: await after_pressing("new_here", "english"),
      I_am_new_here_with_the_per_install_language_deutsch: await after_pressing("new_here", "deutsch"),
      I_am_new_here_with_the_per_install_language_espanol: await after_pressing("new_here", "espanol"),
      I_am_new_here_with_the_per_install_language_italiano: await after_pressing("new_here", "italiano"),
      I_am_new_here_while_no_per_install_language_is_stored: await after_pressing("new_here"),
      I_have_a_backup: (await after_pressing("has_backup")).routes_asked_for,
    }).toEqual({
      I_am_new_here_with_the_per_install_language_english: {
        language_preference: "english",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_with_the_per_install_language_deutsch: {
        language_preference: "deutsch",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_with_the_per_install_language_espanol: {
        language_preference: "espanol",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_with_the_per_install_language_italiano: {
        language_preference: "italiano",
        routes_asked_for: at_the_appearance_step,
      },
      I_am_new_here_while_no_per_install_language_is_stored: {
        language_preference: "english",
        routes_asked_for: at_the_appearance_step,
      },
      I_have_a_backup: [{ name: "first_startup_restore" }],
    });
  });
});
