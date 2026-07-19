// Fill each {{name}} placeholder from the values map in a single pass, leaving unknown placeholders
// untouched and never re-scanning substituted text — so a value that itself contains {{...}} is
// carried through verbatim rather than re-interpreted.
export function fill_template(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name) => (name in values ? values[name] : whole));
}
