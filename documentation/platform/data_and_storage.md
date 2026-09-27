# Data and storage

Source folder: `src/storage/`.

Everything the app stores stays in the browser. Small values live in localStorage, everything else in IndexedDB. Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.

## The storage seam

Every read and every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`. The seam checks every value on every read and on every write, so a value can only be written in a shape it can be read back in.

## Unreadable stored values

- When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- When an unvaulted value is missing, the read answers its default.
- When an unvaulted value is malformed, the result is a fallback: the read answers its default.

Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.
