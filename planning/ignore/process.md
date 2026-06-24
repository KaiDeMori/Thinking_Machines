---
config:
  theme: redux
---
flowchart TB
    A(["Start"]) --> B{"Can this be solved in one go?"}
    B -- Yes --> C{"Does this need a plan?"}
    B -- No --> D{"Are there important decisions open?"}
    D -- No --> n2["split or design?"]
    D -- Yes --> E["Create list of important open decisions"]
    C -- Yes --> F["Create Plan"]
    C -- No --> G["Implement"]
    F --> G
    G --> H(["End"])
    E --> n1["Guide user through decisions"]
    n1 --> n2

    n2@{ shape: decision}