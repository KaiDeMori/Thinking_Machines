# Terminology

The terms of the project, one word for one thing. Each entry fixes one term: the term, its identifier where the code carries one, and its definition. Code, documentation, notes, and prompts use a term defined here with exactly this meaning. Common abbreviations like BYOK, DB, JS need no definition.

## Deletion

A deliberate removal of text, code, or data.

## Origin

Always written with a qualifying word, such as "HTTP origin", because the word alone has no clear meaning. The git remote `origin`, written as an identifier, counts as qualified.

## Otis 1

The first release, marked by the git tag `otis_1` and hosted at `https://peopleoftheprompt.org/Thinking_Machines/`.

## Otis 2

The code in this repository, hosted at `https://peopleoftheprompt.org/Otis_Dio/`. Technical files name it "Otis 2".

## Referenced file

A file mentioned in a document other than by a link, for example `documentation/INDEX.md`. A link is a markdown link or an HTTP URL. The word "reference" is always written with a specifier that states which kind of reference is meant.

## Release

A build put on the server by hand, with its own version. Not every version is released, and the version number never moves back. The commit it comes from receives the annotated tag `otis_<version>` (`CLAUDE.md`, Releases), and the release of Otis 2 is recorded in `Status.md`, Release of Otis 2.

## Storage prefix, `otis_dio_`

The prefix of every IndexedDB database name and every localStorage key of Otis 2.
