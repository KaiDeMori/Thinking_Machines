# CSS design guide

The app's CSS grew while its elements were still settling.
Most of them have found their home now, so the design is rebuilt from the patterns the current look already follows.
The old sheets are replaced rather than edited, and names are improved where needed.
This guide holds the concepts and the numbers, not the implementation.

## Approach

1. The current look is the reference: nothing changes visually unless it is decided here.
2. The patterns get names, and the design is built from them.
3. The old sheets are replaced by the new ones.

## Scope and the seam

The scope is every sheet of the app's own pages.
The cloud worlds and every visual inside the thinking visual overlay stay untouched, the blank screen included.
No behaviour changes anywhere.

The seam runs through three places on the app's side:

- the overlay that holds the worlds
- the thinking visual shelf, the buttons that start a visual
- the rules that react to a running visual, on the scrollbar gutter and the fixed buttons

They are in scope, and their behaviour stays exactly the same.
The worlds read none of the app's tokens, so the tokens can be renamed freely.

## Already in place

- `[hidden]` and the expert rule outrank every style, so ids are safe for styling.
- `.quiet-button` and `.card-dialog` exist as shared classes.
- The three app-wide layers are tokens.

## Decided

### Colour roles

The nine roles stay as they are, set per theme: canvas, ink, soft ink, surface, hover surface, border, accent, accent ink and danger.

The pagemark colours are not a theme role.
They stay outside the roles, with their own shifts per theme.

### Distances

Every distance is named by its use, explicitly, from what to what:

| Name | Value | Used for |
|---|---|---|
| `--distance-inside-control` | 0.375rem | an icon to its label, an entry to its list |
| `--distance-between-items` | 0.75rem | items in a row or a card |
| `--distance-between-blocks` | 1.25rem | paragraphs and blocks |
| `--distance-between-sections` | 2rem | sections |
| `--distance-to-card-edge` | 2rem | a card's content to its border |
| `--distance-to-page-top` | 3rem | the heading to the top of the page |
| `--distance-to-column-side` | 2rem | the text to the column's side |
| `--distance-to-left-actions` | 7rem | the column to the left buttons |

There are no other distances.
A place that fits no name usually has the wrong distance.
Drawn shapes, such as the context window bar, keep their own numbers.

### Corner distances

Each corner's buttons get one distance per edge, `--distance-<corner>-to-<edge>`, such as `--distance-top-left-to-top`.
All of them default to 1.25rem, so one corner can move without the others.
The bottom centre has a distance to the bottom only.

`--distance-to-left-actions` is derived, not free: the left corners' distance, plus the widest left button, plus a gap.
So moving a corner never pushes a button into the text.

## Open questions

In this order:

1. Type: four semantic sizes for heading, subheading, body and small, with one small size instead of the five used today; mono for what has to line up or be read exactly.
2. Widths: the reading column at 42rem, the narrow measure at 32rem for dialogs, the player and notes, the taxonomy dialog at 38rem, and the breakpoints at 56rem and 60rem.
3. Radius, layers and motion: one radius instead of the stray 3, 4, 7 and 8px, the three layers, and 120ms for surfaces.
4. Page frame: on wide pages, the heading keeps the reading column's place; four implementations do that today.
5. Surfaces: the card with its variants (dialog with backdrop, floating with shadow, dashed notice, exhibit with an accent edge), the quote register, and the detail block.
6. Controls: the button kinds (standard, primary, quiet, glyph, toggle, list entry, a link that looks like a button), the selected state, the fold, fields with the form grid, and the icon sizes of 1em, 1.25em and 1.5em.
7. Principles: nothing moves when a state changes; one line with an ellipsis; the status line with its reserved height.
8. States and names: state as data attributes, as classes or as `hidden`; one naming scheme instead of BEM next to prefix kebab; ids for the unique parts of a page.
