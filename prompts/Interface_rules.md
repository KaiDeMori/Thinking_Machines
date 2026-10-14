# Interface rules

"rules". sure about that 🤔

Read this when the task touches what the person sees.

## Nothing moves under the eye

Space for a message is reserved before the message appears, a dialog keeps a fixed width, and a text that may not fit is one line cut with an ellipsis, with the whole text as its tooltip.

## Messages

A message names its concrete cause, such as the shelf button that already holds a shelf hotkey, so the person can make a well-informed decision. Nothing the app handles by design is called an error: the icon that tells of a fallback is a warning.

## Focus

The page never leaves focus on an element it hides.

## Unreachable states

Before words are written for a state, its reachability is traced: a page nobody can reach in that state needs no words. A condition that cannot happen but must be known if it ever does leaves a trace in the log, not text in the interface. The comment that explains why such a branch exists stands in one place, not at each call site. A change can make a branch reachable that was not; its words are then written for the page it now reaches.
