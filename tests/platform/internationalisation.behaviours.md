# documentation/platform/internationalisation.md

The behaviours below are the ones `documentation/platform/internationalisation.md` states, in its words.

## Shorthands

- language preference: The language preference `otis_dio_language`.
- per-install language: The per-install language `otis_dio_first_startup_language`, which the language page of the first startup writes.

## Internationalisation

- The app translates the interface, not the conversation.

## The seam

- A stored preference that names no locale reads as the default, English, and the per-install language is not read while a preference is stored.

## Locale-first startup

- "I'm new here" on the question page writes the language preference, `otis_dio_language`, from the per-install language, or English while none is stored, and onboarding starts at the appearance step.
