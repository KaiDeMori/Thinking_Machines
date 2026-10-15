// The contract `UI_strings` is an interface, which has no runtime form. The order of its members and the names of its function parameters exist only in its text: a catalog's own parameter names are not the contract's, and the production build renames them. This module reads that text, which the caller hands over as a string, and answers what the contract declares.

export interface Declared_parameter {
  name: string;
  // The type as written in the contract, such as `Date`, `number` or `string`.
  type: string;
}

export type Declared_member =
  | { kind: "group"; members: Map<string, Declared_member> }
  | { kind: "function"; parameters: Declared_parameter[] }
  | { kind: "value" };

const opening_tokens = new Set(["(", "[", "{", "<"]);
const closing_tokens = new Set([")", "]", "}", ">"]);
const member_terminators = [";", ","];
const parameter_terminators = [","];

// Whitespace and comments are dropped. A string literal, `=>`, a word and any other single character are each one token.
function tokens_of(source: string): string[] {
  const token_pattern = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|=>|[\w$]+|\S/y;
  const tokens: string[] = [];
  for (let match = token_pattern.exec(source); match !== null; match = token_pattern.exec(source)) {
    if (!/^(\s|\/[/*])/.test(match[0])) tokens.push(match[0]);
  }
  return tokens;
}

// The group of the members the named interface declares, nested groups and function types included, in the order they stand in the text. A construct this reader does not know stops it with an error that quotes the place.
export function declared_contract(contract_source: string, interface_name: string): Declared_member {
  const tokens = tokens_of(contract_source);
  const interface_index = tokens.findIndex((token, index) => token === "interface" && tokens[index + 1] === interface_name);
  if (interface_index < 0) throw new Error(`The contract source declares no interface ${interface_name}.`);
  let position = interface_index + 2;

  function fail(expectation: string): never {
    const place = tokens.slice(Math.max(0, position - 4), position + 3).join(" ");
    throw new Error(`The contract ${interface_name} could not be read: expected ${expectation} at "${place}".`);
  }

  function take(): string {
    const token: string | undefined = tokens[position];
    if (token === undefined) fail("more of the contract");
    position += 1;
    return token;
  }

  function expect(expected: string): void {
    if (tokens[position] !== expected) fail(`"${expected}"`);
    position += 1;
  }

  // Skips a type up to a terminator that stands outside any brackets, or up to the bracket that closes the enclosing construct. Answers the type's text.
  function skip_type(terminators: readonly string[]): string {
    const start = position;
    let depth = 0;
    for (let token: string | undefined = tokens[position]; token !== undefined; token = tokens[position]) {
      if (depth === 0 && (terminators.includes(token) || closing_tokens.has(token))) break;
      if (opening_tokens.has(token)) depth += 1;
      else if (closing_tokens.has(token)) depth -= 1;
      position += 1;
    }
    return tokens.slice(start, position).join("");
  }

  function at_member_end(): boolean {
    const token = tokens[position];
    return token === undefined || member_terminators.includes(token) || token === "}";
  }

  function parse_parameters(): Declared_parameter[] {
    expect("(");
    const parameters: Declared_parameter[] = [];
    while (tokens[position] !== ")") {
      const name = take();
      if (!/^[A-Za-z_$][\w$]*$/.test(name)) {
        position -= 1;
        fail("a parameter name");
      }
      if (tokens[position] === "?") position += 1;
      expect(":");
      parameters.push({ name, type: skip_type(parameter_terminators) });
      if (tokens[position] === ",") position += 1;
    }
    expect(")");
    return parameters;
  }

  function parse_type(): Declared_member {
    if (tokens[position] === "{") {
      const members = parse_members();
      if (at_member_end()) return { kind: "group", members };
      // A list of groups or a union: not a group of texts.
      skip_type(member_terminators);
      return { kind: "value" };
    }
    if (tokens[position] === "(") {
      const parameters = parse_parameters();
      expect("=>");
      skip_type(member_terminators);
      return { kind: "function", parameters };
    }
    skip_type(member_terminators);
    return { kind: "value" };
  }

  function parse_members(): Map<string, Declared_member> {
    expect("{");
    const members = new Map<string, Declared_member>();
    while (tokens[position] !== "}") {
      if (tokens[position] === "readonly") position += 1;
      const name = take().replace(/^(["'])(.*)\1$/, "$2");
      if (tokens[position] === "?") position += 1;
      if (tokens[position] === "(") {
        // A method signature: `name(argument: Type): string`.
        const parameters = parse_parameters();
        expect(":");
        skip_type(member_terminators);
        members.set(name, { kind: "function", parameters });
      } else {
        expect(":");
        members.set(name, parse_type());
      }
      if (member_terminators.includes(tokens[position] ?? "")) position += 1;
    }
    expect("}");
    return members;
  }

  return { kind: "group", members: parse_members() };
}
