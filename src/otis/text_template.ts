// A single-pass regex replace never re-scans substituted text, so a value that itself contains {{...}} is carried through verbatim rather than re-interpreted.
export function fill_template(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name) => (name in values ? values[name] : whole));
}
