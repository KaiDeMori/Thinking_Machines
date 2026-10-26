
# The perfect stars

The basic idea is to have a full fledged pagemark system.
Each turn is a page.
A pagemark is a star type (stellar type), a color and optional short text (one line, 20 chars max for now).
a pagemark references one specific page in one specific conversation.

## pagemarks

### visually

we start with 1 stellar type, but will expand to 3.
we provide the possible colors. the user can not choose color for now (not sure if ever).

### creation

We define a shortcut (`S` for now).
it is active on a conversation page.
when the person activated S, a dialog is show (quite wide one, two lines for now):
<pagemark selector>
<pagemark label input>

First line is the pagemark selector.
the person selects with arrow keys or mouse.
on enter or click, that pagemark is used.
the focus now goes to the pagemark label input.
The use can either enter a label (create a "labeled pagemark") or hit enter again ("unlabeled pagemark").

### removal

If S is activated on a page that has a pagemark, that pagemark is deleted. nor further questions or dialog needed.

### usage

we add the pagemark behind the page in the page select.
we can use our new gallery to mock up drafts and hone in on a final layout.
The pagemark label (if present) will only be shown as tooltip for now.

## pagemark tab

A whole tab that just shows the defined pagemarks.
we can develop that UI also in isolation.
the user can click on a pagemark on the pagemark tab and will jump to that conversation and page.
Not sure if it has to be a tab in the same FF window or if it would also work if the tab was "dragged out" and has its own FF window. Not sure yet.

## later, maybe

### "previous page"

ideally, we would find a way for the person to navigate "back" to the page the came from after clicking a pagemark. not entirely sure how that could work. better leave for later.
