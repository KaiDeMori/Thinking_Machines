# Reading order for cyclic terms

## The problem

A definition uses other terms. Those uses form a directed graph: an arrow from each term to every term its definition needs. The ideal order puts every term after everything it needs, and such an order exists only if the graph has no cycle.

## When it breaks

Some terms define each other in a circle. From `documentation/experience/visuals_nomenclature.md`:

- Driver: "owns Scene Time".
- Scene Time: "the Driver's clock; starts at zero on Reset Scene".
- Reset Scene: "Scene Time to zero".

```
Driver ⇄ Scene Time ⇄ Reset Scene
```

No order introduces all three before they are used. Alphabetical order hides the problem: it places the terms by their first letters, whatever they need.

## The rule

When terms define each other in a cycle, the file stands in reading order:

1. Enter the circle once, on purpose: at the term the reader meets first, or whose definition leans least on the others.
2. Define it with as few forward references as possible, and let the terms it names follow right after it.
3. Order the rest by need: each term as early as the terms it uses allow.
4. Say so in the first line ("in reading order"), so no reader takes the order for an accident or sorts it alphabetically.
