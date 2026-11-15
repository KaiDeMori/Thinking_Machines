# Prompt composition

The decisions behind how an Otis turn is assembled.

## One concern, one file

Each turn is assembled at send time from prose layers, messages and tool bundles, so each concern lives in its own file.

## Replay

A turn's stored messages are the literal list exchanged with the model, captured once when the turn commits.
Later requests replay them unchanged, so the prefix of every replayed thinking block is identical on every request.

## Activities enter through their tools

An activity reaches Otis through its tool alone, the way a realm enters through `read_realm`.
Otis learns of the ruse_generator from its tool description.

## The meeting's tools

The meeting carries fewer tool bundles than a conversation turn: a new person has no history yet, and the meeting is about the person.

## The manual

`documentation/Otis_Manual.md` is both the page the person opens, rendered at build into `Otis_Manual.html`, and the text Otis reads through `read_otis_manual`.
So the person and Otis read one file.
The text Otis reads has two chapters more, after the file's own.
The first holds the names of the pagemark glyphs, written from `pagemark_glyph_ids`, and the number of their colours; the interface shows a glyph as a picture only, so the names are for Otis.
The second holds the address the app was loaded from, read from the browser when Otis reads the manual, so each installation states its own.
The calm tools and the flow stream take the manual with both chapters as well.
