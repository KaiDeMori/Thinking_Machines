import type { Message_param } from "../anthropic/anthropic_types";
import { meetings_store_name } from "./indexed_db";
import { mutate_record, read_record, type Record_change_answer } from "./seam/database_seam";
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
  // Absent until the turn's reply is stored.
  messages?: Message_param[];
  message_id?: string | null;
}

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

export class Meeting_turn_absent_error extends Error {
  readonly user_id: string;
  readonly meeting_kind: Meeting_kind;
  readonly turn_id: string;

  constructor(parts: { user_id: string; meeting_kind: Meeting_kind; turn_id: string; operation: string }) {
    super(
      `The turn "${parts.turn_id}" is no longer in the "${parts.meeting_kind}" meeting of the user "${parts.user_id}", so ${parts.operation} wrote nothing.`,
    );
    this.name = "Meeting_turn_absent_error";
    this.user_id = parts.user_id;
    this.meeting_kind = parts.meeting_kind;
    this.turn_id = parts.turn_id;
  }
}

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

export async function append_meeting_turn(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn: Stored_meeting_turn,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    meeting.turns.push(turn);
    return "changed";
  });
}

// The wrapped flag and the closing reply are set in a single mutate call so both commit in one transaction.
// Setting them separately would allow a reload to land between the two writes, leaving the closing reply visible while the meeting still appears open.
export async function store_meeting_reply(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn_id: string,
  parts: { messages: Message_param[]; message_id: string | null },
  wraps_meeting: boolean = false,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    const turn = meeting.turns.find((candidate) => candidate.turn_id === turn_id);
    if (!turn) {
      throw new Meeting_turn_absent_error({ user_id, meeting_kind, turn_id, operation: "store_meeting_reply" });
    }
    turn.messages = parts.messages;
    turn.message_id = parts.message_id;
    if (wraps_meeting) {
      meeting.wrapped = true;
    }
    return "changed";
  });
}

// The meeting the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. The create callback covers the first turn of a meeting, which is written before any record for it exists.
async function mutate_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
  change: (meeting: Stored_meeting) => Record_change_answer,
): Promise<void> {
  await mutate_record({
    store_name: meetings_store_name,
    key: [user_id, meeting_kind],
    validate: validate_stored_meeting,
    create: () => ({
      user_id,
      meeting_kind,
      wrapped: false,
      created_at: new Date().toISOString(),
      turns: [],
    }),
    change,
  });
}
