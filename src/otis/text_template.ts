const placeholder_pattern = /\{\{(\w+)\}\}/g;

// A single-pass regex replace never re-scans substituted text, so a value that itself contains {{...}} is carried through verbatim rather than re-interpreted. Membership is the object's own property, so a placeholder named like an Object prototype member stays in the text.
export function fill_template(template: string, values: Record<string, string>): string {
  return template.replace(placeholder_pattern, (whole, name) => (Object.hasOwn(values, name) ? values[name] : whole));
}

// The key check: every placeholder a section's template uses must be one of that section's declared keys, and a section without keys takes none, so a misspelt placeholder fails at load instead of staying in the filled text.
export function assert_template_keys(
  sections: Readonly<Record<string, string>>,
  keys_by_section: Readonly<Record<string, readonly string[]>>,
  source_name: string,
): void {
  for (const [section_name, template] of Object.entries(sections)) {
    const keys = Object.hasOwn(keys_by_section, section_name) ? keys_by_section[section_name] : [];
    for (const match of template.matchAll(placeholder_pattern)) {
      const name = match[1];
      if (!keys.includes(name)) {
        throw new Error(
          `${source_name}: the '${section_name}' section uses the placeholder {{${name}}}, which is not one of its keys.`,
        );
      }
    }
  }
}
