# Data loss prevention — the real fix

The concept for a storage seam, to be designed and built in a session dedicated to it. Nothing here is implemented.

The companion document `data_loss_prevention_analysis.md` lists the individual defects and their current state. This document explains why fixing them one at a time is the wrong shape of work, and what to build instead.

## The problem with the findings list

The analysis found thirteen defects and named one root cause. Thirteen defects sharing one root cause is a statement about the architecture, not a queue of work items. Four have been repaired individually. Repairing the remaining nine the same way would leave the architecture that produced them intact, and the next nine would arrive the same way.

Two of the repairs already made are worth reading as evidence:

- C2 was closed by validating one argument. The same defect exists unrepaired on four read paths, because the validation was added at one call site rather than made structural.
- H5 was closed in two shared helpers. The correct behaviour was already present in `src/backup/persistence_sweep.ts`, written correctly once and never stated as a contract, so the two helpers everything else uses were written the other way.

Both are the same failure: a rule that lives in a person's head instead of in the code.

## Why reasoning about the current code is not sufficient

`getAll(user_id)` cannot be understood by reading it. Its behaviour depends on the runtime type of an argument that the type system claims is always a `string`:

- `getAll(undefined)` matches every record in the index.
- `delete(undefined)` throws.

Adjacent lines in the same function, opposite failure modes, nothing in the source naming either rule. Establishing what the code actually did required running it in a browser.

This is the property that has to be removed. Code whose behaviour is not determined by the code is code that cannot be reviewed, and no amount of testing converts it back into something reasonable. The goal of this work is that the storage layer can be read and trusted without an experiment.

## Where it started

Two decisions, each defensible on its own, which together produced every finding.

### The casts at the storage boundary

```ts
const parsed = JSON.parse(raw) as Stored_user[];
```

This is where the type system stopped describing reality. After it, `user_id: string` is an assertion nothing checks. C2 is not a defect in the deletion code; it is this cast surfacing four modules away.

The same cast appears throughout the IndexedDB stores, because structured clone returns whatever was stored with no type checking:

```ts
store.get(user_id) as IDBRequest<Stored_notebook | undefined>
index.getAll(user_id) as IDBRequest<Stored_conversation[]>
get_request.result as Stored_conversation | undefined
```

Every one of these is the same statement: trust that the bytes on disk match a type, without looking. A stored record whose shape has drifted is therefore indistinguishable from a correct one until something dereferences a field that is not there.

### Raw storage APIs spread across every module

Ten modules each hand-write request plumbing, key ranges, `onsuccess` chaining and transaction lifecycle. Ten modules is ten opportunities to get a subtle rule wrong, and no single place to correct one when it is found.

## What the seam is

One layer that owns all contact with `IndexedDB` and `localStorage`. Store modules above it express intent. The seam provides mechanics. Nothing above the seam names an IndexedDB or localStorage identifier.

There are two storage mechanisms and therefore two parts to the seam, because the findings span both.

### Principle 1 — no caller supplies a raw query

The seam offers operations, not queries. A store module asks for the rows belonging to a user; it never constructs a query itself. The seam validates the key and wraps it in `IDBKeyRange.only`, which fails closed on an invalid value rather than matching everything.

Once no module outside the seam calls `getAll`, the C2 shape cannot be written anywhere in the codebase, including on the four read paths where it still exists today.

### Principle 2 — records are validated, never cast

Every stored type gets one validator. The seam returns a validated value or raises. No `as Stored_X` survives outside the seam.

This closes the field-level findings properly rather than case by case. A `person_information` record whose `content` is missing is not a record with a `null` content; it is an unreadable record, and it raises before anything can overwrite it.

### Principle 3 — absent and unreadable are different, and only one of them is a value

The halt rule already decided by this project makes this simple. Unreadable raises. Therefore a returned `null` means absent and nothing else, and the ambiguity that produced the root cause disappears without needing a three-state result type.

Applied consistently, a caller can no longer confuse "no record yet" with "a record that could not be read", because the second one never reaches the caller.

### Principle 4 — the transaction contract is stated once

The seam owns the rules that are currently rediscovered per module:

- Handlers are attached before the callback runs.
- A throw in the callback aborts the transaction.
- A read-modify-write is one primitive, executed inside a single transaction.

The third item closes the notebook defect by construction, since no module would be able to perform a read in one transaction and a write in another.

### Principle 5 — a failed read refuses the write

A consequence of the principles above rather than a separate mechanism. If a read raises, the write below it never runs. This is how the user roster defect was closed, generalised to every store.

### Principle 6 — the boundary is checkable

A rule that cannot be checked will erode. The seam boundary should be enforced by something automatic: a test or lint rule asserting that no module outside the seam imports an IndexedDB or localStorage identifier, and that no `as Stored_` cast exists outside it.

## What the seam closes

| Finding | Closed by |
| --- | --- |
| H2 — draft cleared after a write that wrote nothing | Principle 4, a write primitive that reports whether it wrote |
| H3 — model reply discarded when its turn is missing | Principle 4, same primitive |
| H4 — session state narrowed or removed on a degraded read | Principles 2 and 3 on the localStorage part |
| M1 — person information seeded over an unreadable record | Principles 2 and 3 |
| M2 — a second tab sweeps the first tab's onboarding record | Not closed by the seam. This is a lifecycle defect, not a storage one, and stays a separate item |
| M3 — usage ledger replaced on append | Deliberately out of scope; the usage records are not user data |
| L1 — expert worlds and watch time collapse at field level | Principle 2 |
| L2 — notebook read-modify-write spans two transactions | Principle 4 |
| L3 — a failed custom-style load is invisible | Partially. The read would raise rather than yield an empty cache, but deciding what the person sees is a separate question |
| Cross-user exposure on read | Principle 1 |
| C2 failure invisible on the Users page | Not closed by the seam. A presentation question |

Two findings survive the seam and stay as their own work: the onboarding lifecycle race, and the visible reporting of a storage failure outside the boot path.

## What stays unchanged

This is a seam to insert, not an architecture to replace. The following are correct and should survive intact:

- The transaction discipline in `src/storage/conversation_store.ts`, where every mutation is a get-then-put inside one transaction.
- `mutate_meeting` in `src/storage/meeting_store.ts`, which is the correct get-then-put and should be the model the seam's primitive generalises.
- The index-scoped deletion design in `src/storage/user_database_deletion.ts`. It failed on an invalid key, not on a bad design.
- The emptied-category rule, which counts inside the same transaction that wrote.
- The persist-early lifecycle.
- The pre-alpha stance of no migrations, and the storage shape itself. The seam changes how storage is reached, not what is stored.

## Getting there without a rewrite

A single change touching ten modules is not reviewable. The sequence should be incremental, each step carrying its own gates.

1. Build the seam with its primitives and the validators, with nothing using it yet.
2. Move one small store first, to prove the shape. `src/storage/person_information_store.ts` is the smallest and has a clear test surface.
3. Move the localStorage part next, starting with the user roster, because it holds the defects with the widest consequences.
4. Move the remaining IndexedDB stores one at a time.
5. Add the boundary check from Principle 6 last, once nothing violates it.

Each step keeps `tsc` clean and the affected tests green. The full suite runs at the end.

## Decisions to settle before building

These need the user, and should be settled at the start of the dedicated session rather than during implementation.

- Whether keys become branded types, or whether runtime validation inside the seam is sufficient. Runtime validation alone closes the known defects; branding also prevents passing the wrong kind of id.
- How validators are written: hand-written predicates, or a schema helper. A schema library would be a new dependency and has to be weighed against the static-client constraint.
- Whether validation runs on every read or only where a record crosses into application code, and whether the cost matters at the sizes involved.
- What a storage failure looks like away from startup. The boot path renders a notice. A write that raises mid-session currently reaches the console only.
- Whether the seam is one module or two, split by storage mechanism.

## What done means

- No IndexedDB or localStorage identifier appears outside the seam.
- No `as Stored_` cast appears outside the seam.
- Every finding in `data_loss_prevention_analysis.md` is either closed, or explicitly reclassified as out of scope with the reason recorded.
- `tsc` clean and the full suite green.
- The storage layer can be reviewed by reading it, with no browser experiment required to establish what a query does.

The last item is the one that matters. The others are how it is achieved.
