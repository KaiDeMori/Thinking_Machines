# Conversation history

The decisions behind the library, shelving and Otis's history tools that span several files.

## The person's words

The person's words are stored once, as the `user_prompt` of their turn.
Text derived from a prompt, such as the first prompt line, is computed where it is needed, in `src/conversation_history/shelf.ts`.

Deleting a conversation is the person's act, on Home.
Otis has no tool for it.

## Otis's history tools

How much of the history Otis sees is Otis's explicit choice on every call.
`uncapped` is a required parameter of each history read tool, and the search also requires `mode` and `case_sensitive`.

A result that shows conversation content states whether a cap cut anything, and how to see everything whole.
A cut that a result doesn't state reads to Otis as data that was never stored.

The read tools are silent in the conversation: their results reach Otis only, and Otis mentions a lookup when it has a reason to.
Each write Otis makes to the history shows in the conversation as one statement ahead of Otis's reply.
The write tools share this with the ruse_generator, through the tool entry registry (`src/otis/tool_entry_registry.ts`).
