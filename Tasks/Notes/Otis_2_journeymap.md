# Otis 2 — journey map

The decisions for Otis 2, closed in discussion, and the steps that lead there. The plans made earlier for later features are set aside until step 2 adjusts them.

## The journey

1. Get the plan for Otis 2 right.
2. Adjust all other plans accordingly.
3. Mark Otis 1 in git and make `main` Otis 2 — done.
4. Strip out the multi-user functionality, including its documentation.
5. Test and verify Otis 2.
6. Make Otis 2 restore Otis 1 Backups.

### Step 3: git

- The annotated tag `otis_1` marks commit `f59986d`, the commit the deployed Otis 1 was built from. A tag never moves, which matches an Otis 1 that is never released again. No fork.
- The tag is pushed to `origin` on GitHub.
- `main` continues as Otis 2.
- The separate folder for step 6 is `../Otis_1`, an independent clone at that tag. Its `origin` is this repository. It has no `node_modules`; step 6 starts with `npm ci` there. Deleting the folder afterwards leaves nothing to clean up.

```
git tag -a otis_1 f59986d -m "Otis 1"
git push origin otis_1
git clone --branch otis_1 <path to this repo> ../Otis_1
```

### Step 6: restoring Otis 1 Backups

- Otis 1 is checked out in a separate folder, at the tag.
- The Otis 1 Backup map records the layout of an Otis 1 Backup, the keys and object stores present, their shapes, and what they mean. The subject is the Backup, because the Backup is the converter's only input: the persisted storage minus the entries an Otis 1 Backup leaves out.
- The Otis 1 Backup map is derived from the Otis 1 writers at both upload commits, `8874c87` and `f59986d`. Otis 1 has no validators: the storage seam came after Otis 1, and Otis 1 reads stored data with casts. A value written under the first upload stays stored under the second, for example the theme id `pastel`, so a Backup can hold shapes of both uploads.
- `Tasks/Notes/persisted_shape_check.md` compares the writers of both uploads with the validators at `HEAD`.
- A commit after the second upload never ran in a browser and wrote no Backup, so the map does not consider it.
- The converter is built on the Otis 1 Backup map and verified against the checked-out Otis 1.
- Step 6 follows step 5 because the converter's output is the Otis 2 Backup format, which settles in steps 4 and 5.

## Otis 1 and Otis 2

- Otis 1 is the running application at `https://peopleoftheprompt.org/Thinking_Machines/`. It is never released again, and its stored data stays where it is.
- Otis 2 has no in-browser upgrade path and handles Otis 1 shapes only in the converter. It stays in this repository.
- Otis 2 is hosted at `https://peopleoftheprompt.org/Otis_Dio/`.
- "Thinking Machines" was a working title. Otis 2 carries it nowhere: not in code, documentation, or storage names.

## The name

The full name of Otis 2 is Otis Dio. "Otis" is the family name and "Dio" the given name, written family name first, as in Hungarian or Japanese. Technical documentation and code use "Otis 2". The documentation never presents Otis as having anything like a human family.

## Generations

- Each generation of Otis has its own path on `peopleoftheprompt.org` and its own storage names. Otis 1 is at `/Thinking_Machines/`, Otis 2 at `/Otis_Dio/`.
- A breaking change of a stored shape makes a new generation. Within a generation, no stored shape breaks.
- The previous generation stays hosted at its path. The person makes the Backup there and restores it in the new generation.

## Before the first upload

Until the first upload of Otis 2, no Otis 2 data exists that has to be kept. A change of an Otis 2 shape is therefore not a breaking change, and it needs no upgrade path. After a shape change, the dev database on localhost is cleared by hand.

## Storage on the shared origin

Both URLs belong to one origin, so Otis 1 and Otis 2 share one localStorage area and one set of IndexedDB databases. The separation comes from names: Otis 2 uses no storage name Otis 1 uses. Retiring "Thinking Machines" retires the `thinking_machines.` prefix and the `thinking_machines` and `thinking_machines_log` databases. The unprefixed Otis 1 names, such as `otis_logging_enabled`, are checked one by one.

Accepted consequences of the shared origin:

- Otis 1 and Otis 2 share one storage quota and one persistence grant.
- One "clear site data" removes the data of both.
- Any script on any page of the origin can read the storage of both.

## No multi-user support

Otis 2 has no users: one install is one person. From Otis's side there is never a user, only the person. Two people who share one computer use two OS user accounts. `Otis_Recommendations.md` recommends OS user accounts and does not mention browser profiles.

Reasons:

- The OS user account is the boundary for a person that already exists below the application, and the only one with a lock.
- Users without authentication give no privacy between people. In Otis 1, every person at a shared install sees the other usernames and can open or delete the other people's conversations.
- In Otis 1, a restore replaces the whole install, so one person's restore replaces another person's newer conversations.
- In Otis 1, every setting and every feature has to answer "per user or per install".
- No tester uses more than one Otis 1 user, and every tester has their own OS user account.

## The Backup as the only upgrade path

Otis 2 has Backup and restore. The restore recognises whether a Backup comes from Otis 1 or Otis 2 and converts an Otis 1 Backup before restoring it. The Backup is the only route by which data crosses from one generation to the next, and every later breaking change takes the same route: Backup, converter, restore. The in-browser upgrade path does not exist as a category.

Properties of the upgrade path:

- The input never changes. Otis 1 is never released again, so the Otis 1 Backup format is fixed.
- The input is a file the person holds, never live storage. There is no in-place upgrade, no half-upgraded database, and no upgrade code at boot. A failed conversion changes nothing, and the Backup is unchanged.
- The converter is a pure function: a Backup in, Otis 2 records out, without storage and without the DOM.
- The converted records run through the Otis 2 validators like the records of any Otis 2 Backup, so a converter defect is refused before anything is written.
- Otis 1 exists in exactly one module of Otis 2, the converter. The Otis 1 shapes that Otis 1 no longer writes, such as `awaiting_reply` turns and `resolved_status` turns, are handled there, once.
- Otis 1 needs no change: it writes Backups.

## Restoring an Otis 1 Backup

- An Otis 1 Backup holds a roster of Otis 1 user records. When it holds more than one user record with a username, the person picks one. User records without a username are dropped.
- Everything the converter does not carry across is named to the person. This is the highest priority of restoring an Otis 1 Backup.
- The intended flow: a person switches to Otis 2 before using it and takes the restore path (First startup).
- The whole Otis 1 usage ledger is restored together with the Otis 1 user record picked on the restore path. Otis 1 usage records carry no `user_id`, so the ledger of a Backup with several user records holds the usage of all of them.
- No Backup holds an API key, and Otis 2 does not read the API key Otis 1 stored. The person enters their API key in Otis 2; keeping it is the person's responsibility.
- Postponed, likely not needed: whether Otis 2 learns that restored notes and turns were written by Otis 1.

## The usage ledger

- Otis 2 keeps the usage ledger. A person who uses an API key someone else provides checks with it what their usage cost. The report is an estimate, and the estimate is sufficient for that purpose.
- The Otis 2 ledger lives in IndexedDB. It grows without a cap, and the Otis 1 entries stay in localStorage on the shared origin and take part of its quota.
- `otis.usage_report()` stays a console command. Otis 2 shows neither tokens nor cost in its UI: a person who does not look for them never meets them.

## First startup

1. The language picker is the first screen, and every screen after it is in the chosen language. In Otis 1, the Technical configuration page came before the language step.
2. A dedicated page offers exactly two choices: restore a Backup, or start new. A short paragraph explains the choice. A Backup from Otis 1 is one case of restoring; a person moving to another computer with an Otis 2 Backup takes the same path. The wording of the page is open.
3. The Technical configuration page asks for the API key and offers nothing else.
4. After a restore, Home; after starting new, onboarding.

The restore path is the language picker, the dedicated page, the restore, the Technical configuration page, and Home. It skips onboarding.

- A person who started new can restore a Backup later, through Backup and restore. The regular restore warning states that all current data is replaced.
- A restore replaces the language picked on the first screen with the language the Backup holds.

## The documents for the person and Otis

Four documents, each read by the person and by Otis. Otis reaches for the one whose subject matches the question, so each document can start small.

- `Otis_An_origin_story.md` — how Otis came to be, and the thoughts behind Otis as a whole.
- `Otis_Manual.md` — how the application works.
- `Otis_Recommendations.md` — what the person does around Otis.
- `Otis_A_well_researched_opinion_piece.md` — the reasoning behind design decisions.

The decision gate: every sentence has exactly one subject, and the subject decides the document.

- The application's behaviour goes into the manual.
- The person's actions go into the recommendations.
- The reason one specific part works the way it does goes into the opinion piece. A recommendation states itself; its reason lives in the opinion piece only.
- Why Otis exists at all goes into the origin story.

The opinion piece states that its design decisions rest on extensive research and names no sources. It says so in its own text, with the reason: findings change, and a person who wants to check a claim researches it at that time, with Otis. Otis therefore knows the sources are withheld on purpose and never presents a source it found as the research behind a decision.

The origin story is the one document that mentions other projects and websites. It is the exception to the rule that other projects stay out of Otis's notes and documentation.
