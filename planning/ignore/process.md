---
config:
  theme: redux
---
flowchart TB
    A(["Start"]) --> B{"Can this be solved in one go?"}
    B -- Yes --> C{"Does this need a plan?"}
    B -- No --> D{"Are there important decisions open?"}
    D -- Yes --> E["Create list of important open decisions"]
    E --> n1["Guide user through decisions"]
    D -- No --> n2
    n1 --> n2{"Are there clean seams to split along?"}
    n2 -- Yes --> S["Break into sub-tasks"]
    n2 -- No --> Des{"Known shape or unknown shape?"}
    S --> A
    Des -- Known --> TopDown["Top-down: sketch a skeleton, fill it in"]
    Des -- Unknown --> BottomUp["Bottom-up: build a piece, grow and reshape"]
    TopDown --> F
    BottomUp --> F
    C -- Yes --> F["Create Plan"]
    C -- No --> G["Implement"]
    F --> G
    G --> H(["End"])
