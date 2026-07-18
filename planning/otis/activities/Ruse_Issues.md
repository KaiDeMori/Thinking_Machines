# Ruse generator Issues

It works, with some minor flaws.
For some reason, Otis first seem to state the faulty statement, then it gets rendered.

## Duplicated ruse statement — diagnosed, fixed in code (pending live re-test)

Cause: not the flow (the `2026-07-18T23-31-57-356Z` session shows it altered 800,000 → 8,000,000 and harvested sources correctly). The `to_user` renderer already displays `faulty_statement` as its own block before Otis's reply, but Otis *also* restated it inside the reply — because the placeholder `ruse_instructions` told it to *"present the ruse statement to the person"*. So it showed twice.

Fix: reworded `ruse_instructions` (and the to_otis "Ruse statement" label) in `src/otis/ruse_generator_tool.ts` to tell Otis the statement is already displayed and must not be repeated — speak only after it. Still placeholder wording; the authored/persona version is Step 6.