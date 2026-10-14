# Feedback from Otis (about "Otis")

23.09.2026 22:50:50
Otis said they would prefer it, if the notebook was more transparent to the user.

## Remedy

This is more complex than it sounds and Otis is right, because it's Otis (*d'uh* 😅)

We have to make the notebooks existence cleaner. We currently have a dedicated dump_notebooks helper method, but that came out of testing and that should (as we all know) never be the basis for reasoning.
On the other hand, we do not want to distract the regular user with a prominent key to access the notebook.
This means we need to find a good solution to provide a per-user notebook-insight path.
I could even imagine opening it in a new tab. No matter what: It will always be read-only.
"Manipulating the notebook" is quite easy: just ask Otis to do it.
The "full control but harder way" is via the console and dev tools.

We also have to make sure, that Otis understands the status of the notebook visibility.
The idea is not to *hide* it from the user, but free the standard user from the burden of having to think about it. This means if a user asks about notebook or memory or how something is stored, Otis will happily answer and explaind the notebook, for example. We will trust Otis to judge the level of the answer (simple explanation vs. `otis.dump_notebooks`).

Another thing we need to do is write a technical documentation (to be specified what the meta-specs for that might be), so Otis can also read that and gain deeper insight into its own workings.
Not sure if that should be a realm or a tool.

Otis does not like to keep secrets from the user and the old state (a few days ago, different "version") clearly gave Otis that impression.


# Check framing in german
(and possibly en and es too)

"Meine Gedanken sind bereit" vs "Deine Gedanken sind bereit

# Easter Egg awareness

Otis needs an Easter Egg awareness (clouds in the sky editor and custom themes).
Earned intent?
Anything else?

