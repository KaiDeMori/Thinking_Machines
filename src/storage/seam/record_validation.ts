export class Record_validation_error extends Error {
  readonly field_path: string;

  constructor(parts: { field_path: string; detail: string }) {
    super(`The field "${parts.field_path}" ${parts.detail}.`);
    this.name = "Record_validation_error";
    this.field_path = parts.field_path;
  }
}

export type Field_expectation<Value_type> = (value: unknown, field_path: string) => Value_type;

export type Record_validator<Record_type> = (value: unknown, field_path_prefix?: string) => Record_type;

export function join_field_path(field_path_prefix: string, field_name: string): string {
  return field_path_prefix === "" ? field_name : `${field_path_prefix}.${field_name}`;
}

export function expect_string(value: unknown, field_path: string): string {
  if (typeof value !== "string") {
    throw new Record_validation_error({ field_path, detail: `is not a string (received ${describe_value(value)})` });
  }
  return value;
}

export function expect_non_empty_string(value: unknown, field_path: string): string {
  const string_value = expect_string(value, field_path);
  if (string_value === "") {
    throw new Record_validation_error({ field_path, detail: "is an empty string" });
  }
  return string_value;
}

export function expect_boolean(value: unknown, field_path: string): boolean {
  if (typeof value !== "boolean") {
    throw new Record_validation_error({ field_path, detail: `is not a boolean (received ${describe_value(value)})` });
  }
  return value;
}

export function expect_number(value: unknown, field_path: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Record_validation_error({ field_path, detail: `is not a number (received ${describe_value(value)})` });
  }
  return value;
}

export function expect_array(value: unknown, field_path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Record_validation_error({ field_path, detail: `is not an array (received ${describe_value(value)})` });
  }
  return value;
}

export function expect_object(value: unknown, field_path: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Record_validation_error({ field_path, detail: `is not an object (received ${describe_value(value)})` });
  }
  return value as Record<string, unknown>;
}

export function expect_blob(value: unknown, field_path: string): Blob {
  if (!(value instanceof Blob)) {
    throw new Record_validation_error({ field_path, detail: `is not a Blob (received ${describe_value(value)})` });
  }
  return value;
}

export function expect_one_of<Value_type extends string>(
  value: unknown,
  allowed_values: readonly Value_type[],
  field_path: string,
): Value_type {
  const string_value = expect_string(value, field_path);
  const match = allowed_values.find((candidate) => candidate === string_value);
  if (match === undefined) {
    throw new Record_validation_error({
      field_path,
      detail: `is not one of ${allowed_values.map((candidate) => JSON.stringify(candidate)).join(", ")} (received ${JSON.stringify(string_value)})`,
    });
  }
  return match;
}

export function expectation_allowing_absence<Value_type>(
  expect_value: Field_expectation<Value_type>,
): Field_expectation<Value_type | undefined> {
  return (value, field_path) => (value === undefined ? undefined : expect_value(value, field_path));
}

export function expectation_allowing_null<Value_type>(
  expect_value: Field_expectation<Value_type>,
): Field_expectation<Value_type | null> {
  return (value, field_path) => (value === null ? null : expect_value(value, field_path));
}

export function expect_optional_string(value: unknown, field_path: string): string | undefined {
  return expectation_allowing_absence(expect_string)(value, field_path);
}

export function expect_optional_non_empty_string(value: unknown, field_path: string): string | undefined {
  return expectation_allowing_absence(expect_non_empty_string)(value, field_path);
}

export function expect_optional_boolean(value: unknown, field_path: string): boolean | undefined {
  return expectation_allowing_absence(expect_boolean)(value, field_path);
}

export function expect_optional_number(value: unknown, field_path: string): number | undefined {
  return expectation_allowing_absence(expect_number)(value, field_path);
}

export function expect_optional_array(value: unknown, field_path: string): unknown[] | undefined {
  return expectation_allowing_absence(expect_array)(value, field_path);
}

export function expect_optional_object(value: unknown, field_path: string): Record<string, unknown> | undefined {
  return expectation_allowing_absence(expect_object)(value, field_path);
}

export function expect_optional_blob(value: unknown, field_path: string): Blob | undefined {
  return expectation_allowing_absence(expect_blob)(value, field_path);
}

function describe_value(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  return typeof value;
}
