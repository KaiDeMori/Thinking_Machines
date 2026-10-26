# documentation/platform/data_and_storage.md

The behaviours below are the ones `documentation/platform/data_and_storage.md` states, in its words.

## Shorthands

- storage prefix: Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.
- storage seam: Every read and every write of personal data passes through one layer, the storage seam, in `src/storage/seam/`.
- vaulted: Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.
- vault halt: When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- fallback: When an unvaulted value is malformed, the result is a fallback: the read answers its default.

## Data and storage

- Every localStorage key starts with the storage prefix `otis_dio_`.
- Every IndexedDB database name starts with the storage prefix `otis_dio_`.

## The storage seam

- Every read of personal data passes through one layer, the storage seam, in `src/storage/seam/`.
- Every write of personal data passes through one layer, the storage seam, in `src/storage/seam/`.
- The storage seam checks every structured value on every read.
- The storage seam checks every structured value on every write, so a value can only be written in a shape it can be read back in.
- A stored turn keeps its request size when its conversation is written again, and a turn stored without a request size stays without one.

## Unreadable stored values

- When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- When an unvaulted value is malformed, the result is a fallback: the read answers its default.
