# Otis Manual — writing guidelines

The binding rules for writing `documentation/Otis_Manual.md`, the manual the person reads. They were settled with the user over several editing rounds and hold for every later edit.

## Audience and register

- The manual addresses a skilled person using the application.
- The register is strictly technical.
- The manual is English only and is never translated, although the interface is localised.

## What the manual covers

- Describe what the person cannot see: the rules, the invisible behaviour, and the reason behind a behaviour.
- Leave out what the page already shows.
- Write positive statements. A negation that merely names what was left out does not belong in the manual.
- Write no speculation.
- Write nothing about Otis's conduct, the internals, the development tooling, or the models.

## Vocabulary

- The manual's established vocabulary is binding, and the glossary is its source.
- Never introduce a new term in passing.
- The plain strong verb beats the softer phrase: `deletes`, not `is given up`.

## Typography and markup

- Interface labels and paths are inline code: `Configuration → Appearance`.
- Keys and key combinations are inline code: `Ctrl+Shift+F`.
- Sentences that appear on screen are quoted verbatim in double quotation marks.

## Structure

- Headings carry the structure.
- A list is used only where every item is an item.
- A glossary table closes the manual.

## Place in the repository

By the user's decision the manual is listed nowhere else, `documentation/INDEX.md` included.
