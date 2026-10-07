# Soundscapes

A soundscape is one listening suggestion, an audio and the environment to hear it in, named together as one unit; Otis suggests, and the person starts the sound themselves, outside the app.

Source folders: `src/otis/`, `src/thinking_visuals/`.

## The two sides

The soundscape intent, "How about music?", `soundscape`, is the one topic among the intents, and its turn is where Otis gets to know the person as a listener. Its intent file is `otis/intents/soundscape.intent.md`, one of `available_intents`, and what Otis writes down about the listener is the intent prose's discipline.

The soundscape world, `soundscape`, is built and parked out of the shelf, in `parked_thinking_visuals`. On `start` it requests one suggestion through its `Thinking_visual_context` and renders the markdown that comes back.

## The suggestion

`request_soundscape` builds the side-call's context from labelled sections and leaves out an empty one:

- Repertoire: the assembled repertoire.
- Listener: the person information, and the notebook page titled `Listening`, or all pages when there is none (`read_listener_taste`).
- Conversation: the prompts and replies of the active conversation.

It calls `request_side_call` on `auxiliary_model`, without online tools, with the soundscape instruction from `src/thinking_visuals/prompts/`: suggest one soundscape, audio and environment as one unit, fitting the conversation's mood, in one or two sentences, with a link only where the repertoire offers one. When the context is empty, or the side-call returns nothing, the world shows the fixed sentence "Something quiet to put on, wherever you're sitting." The side-call reads and writes nothing in the stores; the suggestion is shown and not stored.

## The repertoire

`soundscape_repertoire` is assembled at build from the files in `otis/soundscapes/repertoire/`, sorted by path, trimmed, and joined with a blank line, so a well-formed file dropped into the folder is the whole registration. The instruction tells the side-call how to read it: a `#` heading is one source, with its website in the heading line; the `###` headings and list lines beneath it are the things to suggest; the named recordings carry no links and are suggested by name. The repertoire is distinct from the soundscape realm, the stance Otis pulls through `read_realm`.
