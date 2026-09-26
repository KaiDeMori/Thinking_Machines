# Project constraints

Project-specific facts you apply only when the task touches them.

## Stored user data is irreplaceable

Otis keeps everything in the person's browser, and no server holds a copy. A person's conversations exist only in that browser and in the Backups the person makes. Otis needs no account, only the person's own API key (BYOK), so anyone with an API key can use Otis, and this project cannot know who they are. Every stored record is treated accordingly: the application stops rather than substituting, repairing, or overwriting anything it cannot read (`documentation/platform/data_and_storage.md`, Unreadable stored data).

Otis 2 always uses the prefix `otis_dio_` for every IndexedDB database name and every localStorage key.

Until the first upload of Otis 2 (`Status.md`, First upload of Otis 2), no Otis 2 data exists that has to be kept. A change of an Otis 2 shape is therefore not a breaking change and needs no upgrade path. After such a change, the dev database on localhost is cleared by hand.

From the first upload of Otis 2 on, a breaking change of a stored shape makes a new generation of Otis, with its own path and its own storage prefix. Data crosses to the new generation only through a Backup, as the data of Otis 1 crosses to Otis 2. A task that reaches a breaking change stops and surfaces it to the user. A new generation is its own piece of work and is never improvised inside another task.

## Git history is unreliable

Most git commit messages are written by a poor LLM and are either wrong or misleading. Do not rely on git history for insight. The documentation and the code are the only basis for understanding the project.

## No aria attributes

This project uses no `aria` attributes. If we want aria, we will implement it properly later.
