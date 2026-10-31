# Application flow

How a person moves through the app: the decisions that span several files.

## Entry

Each start derives its entry from the stored data, in `determine_initial_route`, so a reload lands where the stored data points.
A page that a reload returns to has a stored state for `determine_initial_route` to read, such as the onboarding resume step or the active conversation.

The technical setup comes before onboarding and is separate from it.

## Home

Home is the one page that leads to Conversation start.
A start with an active conversation resumes it.
The Home fixed action clears the active conversation, and the unsent prompt stays with its conversation.

Without an API key, the Conversation page and Meet Otis leave for the technical configuration (`API_key_entry_needed`).
The Conversation page keeps the active conversation, so the entry after a successful test reopens it.

## Fixed actions

A button is one of two kinds:

- A fixed action is one of the app's own verbs. It has one position, at a corner or the bottom centre of the viewport, and keeps it on each page it appears on.
- An inline control has its meaning inside its page and sits in the page flow.

The positions follow the viewport, not the reading column, so a person finds an action in the same place on each page.

## Layout across state changes

Controls that change state keep their size and place, so the layout around them doesn't shift.
A hidden element keeps its room where a neighbour would move without it.

## Conversations and turns

A new conversation is stored with its first non-whitespace input, not with the choice of its intent.
So a half-written conversation is in the library, and a reload opens it with its unsent prompt.

The unsent prompt belongs to its conversation.
The prompt box saves it, and the commit of the turn that sends it removes it.

A running turn is registered under its conversation (`registered_conversation_turn`), apart from the pages.
So the Conversation page takes over the turn that Conversation start began.

A turn in flight is not stored, and a reload in flight is a failed turn, not a resend.
The writes that tools stage during a turn are committed with the turn record as one transaction (`src/storage/conversation_turn_commit.ts`).
A ready reply is stored as `ready_to_reveal`, so it waits behind Show me across a reload.
