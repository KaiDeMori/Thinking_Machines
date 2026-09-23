import type { Message_param } from "../anthropic/anthropic_types";
import { meetings_store_name } from "./indexed_db";
import { read_record, type Storage_transaction_step } from "./seam/database_seam";
import {
  expect_array,
  expect_boolean,
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_array,
  expect_string,
  expectation_allowing_absence,
  expectation_allowing_null,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export type Meeting_kind = "meet_otis";

export interface Stored_meeting_turn {
  turn_id: string;
  user_message: string;
  wraps: boolean;
  created_at: string;
  // Optional because stored meetings may hold turns written without them; `commit_meeting_turn` always writes `messages` and `message_id`.
  messages?: Message_param[];
  message_id?: string | null;
}

export type Complete_meeting_turn = Stored_meeting_turn & { messages: Message_param[]; message_id: string | null };

export interface Stored_meeting {
  user_id: string;
  meeting_kind: Meeting_kind;
  wrapped: boolean;
  created_at: string;
  turns: Stored_meeting_turn[];
}

export function build_meeting_turn_record(
  user_message: string,
  wraps: boolean,
): Stored_meeting_turn {
  return {
    turn_id: crypto.randomUUID(),
    user_message,
    wraps,
    created_at: new Date().toISOString(),
  };
}

const meeting_kinds: readonly Meeting_kind[] = ["meet_otis"];

export const validate_stored_meeting_turn: Record_validator<Stored_meeting_turn> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const messages = expect_optional_array(record.messages, join_field_path(field_path_prefix, "messages")) as
    | Message_param[]
    | undefined;
  const message_id = expectation_allowing_absence(expectation_allowing_null(expect_string))(
    record.message_id,
    join_field_path(field_path_prefix, "message_id"),
  );
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    user_message: expect_string(record.user_message, join_field_path(field_path_prefix, "user_message")),
    wraps: expect_boolean(record.wraps, join_field_path(field_path_prefix, "wraps")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(messages === undefined ? {} : { messages }),
    ...(message_id === undefined ? {} : { message_id }),
  };
};

export const validate_stored_meeting: Record_validator<Stored_meeting> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const turns_path = join_field_path(field_path_prefix, "turns");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    meeting_kind: expect_one_of(record.meeting_kind, meeting_kinds, join_field_path(field_path_prefix, "meeting_kind")),
    wrapped: expect_boolean(record.wrapped, join_field_path(field_path_prefix, "wrapped")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    turns: expect_array(record.turns, turns_path).map((turn, index) =>
      validate_stored_meeting_turn(turn, `${turns_path}[${index}]`),
    ),
  };
};

export async function read_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
): Promise<Stored_meeting | null> {
  return read_record({
    store_name: meetings_store_name,
    key: [user_id, meeting_kind],
    validate: validate_stored_meeting,
  });
}

export function is_meeting_wrapped(meeting: Stored_meeting): boolean {
  return meeting.wrapped || meeting.turns.some((turn) => turn.wraps && turn.messages !== undefined);
}

function build_meeting_record(user_id: string, meeting_kind: Meeting_kind): Stored_meeting {
  return { user_id, meeting_kind, wrapped: false, created_at: new Date().toISOString(), turns: [] };
}

// The seam runs `change` on the record `create` returns and puts it, so the first successful turn creates the meeting record.
export function append_meeting_turn_step(parts: {
  user_id: string;
  meeting_kind: Meeting_kind;
  turn: Complete_meeting_turn;
  closes_meeting: boolean;
}): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.mutate_record<Stored_meeting>({
      store_name: meetings_store_name,
      key: [parts.user_id, parts.meeting_kind],
      validate: validate_stored_meeting,
      create: () => build_meeting_record(parts.user_id, parts.meeting_kind),
      change: (meeting) => {
        meeting.turns.push(parts.turn);
        if (parts.closes_meeting) {
          meeting.wrapped = true;
        }
        return "changed";
      },
      receive_outcome: () => continue_with(),
    });
  };
}
