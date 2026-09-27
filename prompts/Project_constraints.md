# Project constraints

Project-specific facts you apply only when the task touches them.

## Stored user data is irreplaceable

Otis keeps everything in the person's browser, and no server holds a copy. A person's conversations exist only in that browser and in the Backups the person makes. Otis needs no account, only the person's own API key (BYOK), so anyone with an API key can use Otis, and this project cannot know who they are. Every stored record is treated accordingly: the application stops rather than substituting, repairing, or overwriting anything it cannot read (`documentation/platform/data_and_storage.md`, Unreadable stored data).

Otis 2 always uses the prefix `otis_dio_` for every IndexedDB database name and every localStorage key.

Until the release of Otis 2 (`Status.md`, Release of Otis 2), no Otis 2 data exists that has to be kept. A change of an Otis 2 shape is therefore not a breaking change and needs no upgrade path. After such a change, the dev database on localhost is cleared by hand.

## No aria attributes

This project uses no `aria` attributes. If we want aria, we will implement it properly later.
