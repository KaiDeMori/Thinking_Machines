# Project constraints

Project-specific facts you apply only when the task touches them.

## Stored user data is irreplaceable

The application is deployed and publicly reachable. Testers use it daily, and since each person brings their own API key, people unknown to this project may use it too. The conversations in all those browsers are real data that no one can reconstruct, and every stored record is treated accordingly: the application stops rather than substituting, repairing, or overwriting anything it cannot read (`documentation/platform/data_and_storage.md`, Unreadable stored data).

This governs every change to a stored shape. A breaking change obliges three things together — a version bump, an upgrade path for the data in a browser, and an upgrade path for the archives written under the older version. No upgrade path is implemented, so a bump of the database version on an install that already holds data refuses to open and halts the application rather than changing anything (`documentation/platform/data_and_storage.md`, Schema versions and breaking changes).

A task that reaches a breaking change therefore stops and surfaces it to the user. Designing the upgrade mechanism is its own piece of work and is never improvised inside another task.

## Git history is unreliable

Most git commit messages are written by a poor LLM and are either wrong or misleading. Do not rely on git history for insight. The documentation and the code are the only basis for understanding the project.

## No aria attributes

This project uses no `aria` attributes. If we want aria, we will implement it properly later.
