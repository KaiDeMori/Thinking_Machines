# Thinking time

Thinking time runs from Send until the person reveals the reply.

## The deferred reveal

A reply shows when the person asks for it, with Show me.
The turn is committed as `ready_to_reveal`, so the reply waits for Show me, also across a browser restart.

The cue that a reply is ready is ambient: a running thinking visual moves to its rest state, and Show me appears.

## Thinking visuals

Each `thinking` state begins without a visual, so the person picks one anew for each turn, or none.
The turn runs on when the person leaves a visual.
