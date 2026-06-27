// The single source of truth for every translatable interface string. Each field's doc-comment
// is its context note — where and how the string appears — and is the translator's brief; the
// notes live here only, in English, and are never translated (see planning/internationalisation.md).
// Every locale catalog is declared `satisfies UI_strings`, so a missing key fails the build.
// Strings that take a runtime value are typed functions, so interpolation is checked at the call
// site rather than parsed from placeholders.
export interface UI_strings {
  home: {
    /** Heading on the hub page: the app/persona name. A proper name — usually left as "Otis". */
    page_heading: string;
    /** Button on the hub that opens the configuration area. */
    configuration: string;
    /** Button on the hub that begins a new Topic. */
    start_new_topic: string;
    /** Heading above the shelf of the user's earlier Topics. */
    previous_topics_heading: string;
    /** Fallback shelf title for a Topic that has none yet (started from an abandoned draft). */
    untitled_topic: string;
    /** One shelf row: the Topic's title followed by its locale-formatted creation date. */
    shelf_entry: (title: string, created_at: Date) => string;
  };
}
