# Session flow — draft for discussion

Proposed clean separation of the session into two named steps.

```mermaid
flowchart TD
    START([App opens]) --> HAS_TOPIC{Active topic\nexists?}

    HAS_TOPIC -- No --> TOPIC_START_STEP
    HAS_TOPIC -- Yes --> CONVERSATION_STEP

    subgraph TOPIC_START_STEP[Topic Start step]
        direction TB
        Q[Show 4 intent questions\nas buttons]
        Q --> PICK[User clicks one]
        PICK --> STORE[Store intent]
        STORE --> PROMPT_BOX[Show prompt input\n— nothing pre-filled]
        PROMPT_BOX --> FIRST_SEND[User sends first message]
    end

    FIRST_SEND --> CALL[Assemble & call Soki]
    CALL --> PERSIST[Persist turn]
    PERSIST --> CONVERSATION_STEP

    subgraph CONVERSATION_STEP[Conversation step]
        direction TB
        TRANSCRIPT[Render transcript]
        TRANSCRIPT --> INPUT[Prompt input]
        INPUT --> SEND[User sends message]
        SEND --> CALL2[Assemble & call Soki]
        CALL2 --> PERSIST2[Persist turn]
        PERSIST2 --> TRANSCRIPT
    end
```

## Key ideas

- **Topic Start** is a one-shot step — runs once per Topic, never again for that Topic.
- **Conversation** is the loop — all subsequent turns happen here.
- The boundary between the two is exactly where graphics and activity layers slot in later (M5).
- "Active topic exists" is proxied for now by: *are there any stored turns?* No turns → Topic Start; turns exist → Conversation.
- Intent is already stored per-turn, so reading the Topic's intent back on reload is possible without extra storage.

## Open questions for discussion

1. Should Topic Start and Conversation be two distinct render functions, or two toggled view states within one page function?
2. Should the user be able to start a *new* Topic from the Conversation step (which would re-enter Topic Start)? Or out of scope for now?
