import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { Backup_archive_error, Backup_format_version_error } from "./backup_archive";
import { replacement_intent_id, type Conversion_notice, type Otis_1_user_record } from "./otis_1_converter";
import { Persistence_schema_error } from "./persisted_state_transfer";
import { restore_from_backup_file } from "./restore_backup";

const backup_file_extension = ".zip";

/**
 * The restore button with its file picker and status line — one control shared by the backup page, the technical configuration page while no personal data is stored, and the restore page of the first startup.
 * An Otis 1 Backup asks its questions inside the control: the pick of the Otis 1 user record, and the conversion notice, which stays on the page while the overwrite question is asked.
 * A completed restore reloads the page: every in-memory cache is rebuilt from storage, and the app comes back exactly where the backup was taken.
 */
export function build_restore_backup_control(): HTMLElement {
  const text = current_UI_strings();

  const container = document.createElement("div");

  const file_input = document.createElement("input");
  file_input.type = "file";
  file_input.accept = backup_file_extension;
  file_input.hidden = true;

  const restore_button = document.createElement("button");
  restore_button.type = "button";
  restore_button.textContent = text.backup_restore.restore_from_file;
  restore_button.addEventListener("click", () => file_input.click());

  // The pick and the conversion notice render here, between the button and the status line, and leave with the restore's outcome.
  const dialog_area = document.createElement("div");

  const status_line = document.createElement("p");

  file_input.addEventListener("change", () => {
    const file = file_input.files?.[0];
    // Cleared at once, so picking the same file again still fires a change.
    file_input.value = "";
    if (file) void run_restore(file);
  });

  async function run_restore(file: File): Promise<void> {
    restore_button.disabled = true;
    status_line.textContent = text.backup_restore.restoring;
    try {
      const outcome = await restore_from_backup_file(file, {
        confirm_overwrite: (created_at) => confirm(text.backup_restore.confirm_overwrite(created_at)),
        pick_otis_1_user: (roster) => ask_otis_1_user_pick({ dialog_area, status_line, roster, text }),
        review_conversion_notice: (conversion_notice) =>
          ask_conversion_notice_review({ dialog_area, status_line, conversion_notice, text }),
      });
      if (outcome === "restored") {
        location.reload();
        return;
      }
      status_line.textContent = "";
    } catch (error) {
      status_line.textContent = describe_restore_failure(error, text);
    } finally {
      dialog_area.replaceChildren();
      restore_button.disabled = false;
    }
  }

  container.append(restore_button, file_input, dialog_area, status_line);
  return container;
}

// One button per named Otis 1 user record; the status line rests while the person decides and says "restoring" again once they have.
function ask_otis_1_user_pick(parts: {
  dialog_area: HTMLElement;
  status_line: HTMLElement;
  roster: readonly Otis_1_user_record[];
  text: UI_strings;
}): Promise<string | null> {
  const { dialog_area, status_line, roster, text } = parts;
  return new Promise((resolve) => {
    status_line.textContent = "";
    const question = document.createElement("p");
    question.textContent = text.backup_restore.otis_1_pick_question;
    const choices = document.createElement("div");
    for (const record of roster) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.textContent = record.username;
      choice.addEventListener("click", () => finish(record.user_id));
      choices.append(choice);
    }
    const cancel_button = document.createElement("button");
    cancel_button.type = "button";
    cancel_button.textContent = text.backup_restore.cancel;
    cancel_button.addEventListener("click", () => finish(null));
    dialog_area.replaceChildren(question, choices, cancel_button);

    function finish(answer: string | null): void {
      dialog_area.replaceChildren();
      status_line.textContent = text.backup_restore.restoring;
      resolve(answer);
    }
  });
}

// The notice stays on the page after Continue, so it stands above the overwrite question that follows.
function ask_conversion_notice_review(parts: {
  dialog_area: HTMLElement;
  status_line: HTMLElement;
  conversion_notice: Conversion_notice;
  text: UI_strings;
}): Promise<boolean> {
  const { dialog_area, status_line, conversion_notice, text } = parts;
  return new Promise((resolve) => {
    status_line.textContent = "";
    const heading = document.createElement("p");
    heading.textContent = text.backup_restore.otis_1_notice_heading;
    const lines = document.createElement("ul");
    for (const line of conversion_notice_lines(conversion_notice, text)) {
      const item = document.createElement("li");
      item.textContent = line;
      lines.append(item);
    }
    const continue_button = document.createElement("button");
    continue_button.type = "button";
    continue_button.textContent = text.common.continue;
    const cancel_button = document.createElement("button");
    cancel_button.type = "button";
    cancel_button.textContent = text.backup_restore.cancel;
    const buttons = document.createElement("div");
    buttons.append(continue_button, cancel_button);
    continue_button.addEventListener("click", () => {
      buttons.remove();
      status_line.textContent = text.backup_restore.restoring;
      resolve(true);
    });
    cancel_button.addEventListener("click", () => {
      dialog_area.replaceChildren();
      resolve(false);
    });
    dialog_area.replaceChildren(heading, lines, buttons);
  });
}

function conversion_notice_lines(conversion_notice: Conversion_notice, text: UI_strings): string[] {
  const lines = [text.backup_restore.otis_1_notice_username(conversion_notice.username)];
  for (const username of conversion_notice.usernames_left_behind) {
    lines.push(text.backup_restore.otis_1_notice_left_behind(username));
  }
  if (conversion_notice.unsent_draft !== null) {
    lines.push(text.backup_restore.otis_1_notice_unsent_draft(conversion_notice.unsent_draft));
  }
  for (const conversation of conversion_notice.conversations) {
    const name =
      conversation.title ??
      `${text.home.untitled_conversation} (${text.home.shelf_date(new Date(conversation.created_at))})`;
    if (conversation.never_answered_turn_count > 0 || conversation.failed_turn_count > 0) {
      lines.push(
        text.backup_restore.otis_1_notice_conversation_turns(
          name,
          conversation.never_answered_turn_count,
          conversation.failed_turn_count,
        ),
      );
    }
    if (conversation.replaced_intent_id !== null) {
      lines.push(
        text.backup_restore.otis_1_notice_conversation_intent(
          name,
          text.conversation_start.intent_questions[replacement_intent_id],
        ),
      );
    }
  }
  return lines;
}

function describe_restore_failure(error: unknown, text: UI_strings): string {
  if (error instanceof Backup_format_version_error) {
    return text.backup_restore.backup_format_mismatch(error.archive_version, error.supported_version);
  }
  if (error instanceof Backup_archive_error && error.failure === "unreadable") {
    return text.backup_restore.not_a_backup;
  }
  if (error instanceof Persistence_schema_error) return text.backup_restore.schema_mismatch;
  return text.backup_restore.restore_failed(error instanceof Error ? error.message : String(error));
}
