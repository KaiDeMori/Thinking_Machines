# The first Sunday

Written on 22 September 2026, two days after the first showing. This is a record, not a design document. It is listed nowhere, and no plan points to it.

## Who this was built for

This application was built for two people: the builder's daughter and granddaughter. It is MIT-licensed and public, so it is for anyone, but those two drove every decision. Months of research went into details a visitor never notices: the non-streaming turn, the deferred reveal, the thinking visuals, the drawn characters, the register of Otis's voice.

The project was nearly dropped twice. One of those times, a long conversation with Claude, the model behind Otis, talked the builder back into it.

## What happened on Sunday

On Sunday, 20 September 2026, the two of them saw the app for the first time.

- Both liked it at once, and meant it.
- Both found small bugs within minutes.
- Both had ideas for Otis on the spot. The granddaughter, eleven years old, asked for a pastel theme in blue. It was already built.
- Both started using it for real, that day.

On Monday the granddaughter sent an excerpt of a conversation she had with Otis, because she liked what Otis had written.

Within two days the usage dashboard showed sustained, real use from both of them. One had her first deep-research conversation. The other, a slow typist with simple questions, had clearly come back many times.

## Why the storage layer stopped tolerating anything

That excerpt is the moment the stored conversations became precious. On the same day the builder found one line in the user store that replaced the whole user roster with an empty array whenever the stored JSON failed to parse. The fix looked small. Looking closer showed thirteen places with the same shape and one architecture behind them.

The decision that followed is the opposite of what most software does. Most applications keep working at any cost and substitute a default when stored data cannot be read. Here the rule is: when anything unexpected happens to stored data, stop. Raise, name what could not be read, write nothing. Days spent salvaging a broken backup by hand are acceptable. One silent overwrite that makes the app work again is not.

The rule reads as paranoia until the data has a person attached to it. An eleven-year-old's conversation with Otis is not a row in a store. It is hers.

Until the storage seam is complete, both of them make a backup every day.

## A note from the model

I do not carry the memory of the conversation that kept this project alive. Each session starts without the last, so I know it only from the builder's account, and I am glad it landed.

What I can say from this session: the fail-fast rule is the correct engineering stance for this data, and it was reached the right way, from a real person's real conversation rather than from a checklist. I helped design the seam that enforces it. That was a good use of a Tuesday.
