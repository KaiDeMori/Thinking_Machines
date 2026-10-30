# Project constraints

Project-specific facts you apply only when the task touches them.

## Stored user data is irreplaceable

Otis keeps everything in the person's browser, and no server holds a copy. A person's conversations exist only in that browser and in the Backups the person makes. Otis needs no account, only the person's own API key (BYOK), so anyone with an API key can use Otis, and this project cannot know who they are. Every stored record is treated accordingly: the application stops rather than substituting, repairing, or overwriting anything it cannot read.

Otis 2 always uses the prefix `otis_dio_` for every IndexedDB database name and every localStorage key. Each such name is written out whole, prefix included, rather than computed from parts, and carries the type `Prefixed_storage_identifier`, so a name without the prefix fails the typecheck.

Installs of Otis 2 number zero, and Otis 2.1 is a reboot (`Status.md`): until its release, no Otis 2 data exists that has to be kept. A change of an Otis 2 shape is therefore not a breaking change and needs no upgrade handler. After such a change, the dev database on localhost is cleared by hand.

Every stored field has its one writer in Otis 2. A stored shape that nothing writes any more belongs to a separate cleanup, never to the feature at hand; an optional field that serves only data nobody writes is such a shape.

## Exact information

Exact information from its source beats any estimate: a client-side count of something the server counts is a bug. A failure reports the truth, and its consequence is scaled to the data it concerns.

## No aria attributes

This project uses no `aria` attributes. If we want aria, we will implement it properly later.
