import type { Intent_id } from "@src/otis/otis_prose_layers";

export interface Dummy_turn {
  /** Counted back from the creation time of the real backup, so every dummy lies before the real conversations. */
  minutes_before_backup: number;
  prompt: string;
  reply: string;
}

export interface Dummy_conversation {
  intent_id: Intent_id;
  shelved?: { title: string; summary: string };
  turns: Dummy_turn[];
}

function paragraphs(...texts: string[]): string {
  return texts.join("\n\n");
}

export const dummy_shelf_name = "[DUMMY] Food for thought";

export const dummy_conversations: Dummy_conversation[] = [
  {
    intent_id: "discuss",
    shelved: {
      title: "[DUMMY] Is a hot dog a sandwich?",
      summary:
        "The person asked Otis to settle whether a hot dog is a sandwich, after a dispute with their flatmate. Otis ruled it a sandwich by structure and its own thing by culture, and later proposed the bun as neutral territory when ketchup reopened the conflict.",
    },
    // The person comes back a day later, so sorting by start and sorting by last turn give different orders.
    turns: [
      {
        minutes_before_backup: 23 * 60,
        prompt: "[DUMMY] Settle this for me: is a hot dog a sandwich? My flatmate and I have not spoken since Tuesday.",
        reply: paragraphs(
          "That depends on which definition you are willing to defend at dinner.",
          "If a sandwich is a filling held by bread, the hot dog qualifies. If it needs two separate slices, it fails on a technicality, because the bun is hinged.",
          "Some people solve this by calling it a taco. That usually ends the conversation, though not in the way anyone hoped.",
        ),
      },
      {
        minutes_before_backup: 22 * 60 + 55,
        prompt: "[DUMMY] The hinge argument is exactly what my flatmate said. Whose side are you on?",
        reply: paragraphs(
          "Neither, officially. Unofficially, the hinge is a weak argument. A sub roll is hinged too, and nobody calls a meatball sub anything other than a sandwich.",
          "So here is a peace treaty: the hot dog is a sandwich by structure and its own thing by culture. Both of you are right, which means both of you owe the other an apology.",
        ),
      },
      {
        minutes_before_backup: 2 * 60,
        prompt: "[DUMMY] Update: we made peace. Then he put ketchup on it and we are back at war.",
        reply: paragraphs(
          "That is a separate conflict, and an older one. Ketchup on a hot dog divides people far more reliably than any question about bread.",
          "My advice: declare the bun neutral territory. Each of you dresses their own hot dog, and nobody comments on the other's condiments. Diplomats have built lasting peace on less.",
        ),
      },
    ],
  },
  {
    intent_id: "learn_about",
    shelved: {
      title: "[DUMMY] Why toast lands butter side down",
      summary:
        "The person wanted to know why toast lands butter side down. Otis explained that a table is too low for the slice to complete a full turn, and talked the person out of strapping toast to a cat.",
    },
    turns: [
      {
        minutes_before_backup: 12 * 60,
        prompt: "[DUMMY] Why does toast always land butter side down? Is the universe personally against me?",
        reply: paragraphs(
          "Not personally, no. It is mostly the height of your table.",
          "A slice sliding off the edge starts to rotate. From a normal table, it has time for roughly half a turn before it reaches the floor, and half a turn takes butter side up to butter side down.",
          "The butter itself barely matters. It is the physics of falling from a table built for humans, not for toast.",
        ),
      },
      {
        minutes_before_backup: 11 * 60 + 55,
        prompt: "[DUMMY] So with a taller table, the toast would land butter side up?",
        reply: paragraphs(
          "In theory, yes. From about three meters, the toast has time for a full turn and can land butter side up again.",
          "In practice, breakfast at a three meter table creates other problems, most of them involving ladders. A cheaper fix is to hold on to the toast.",
        ),
      },
      {
        minutes_before_backup: 11 * 60 + 50,
        prompt: "[DUMMY] What if I strap the toast to the back of a cat? Cats always land on their feet.",
        reply: paragraphs(
          "Ah, the buttered cat. It is a classic thought experiment: the cat wants to land on its feet, the toast wants to land butter side down, and the whole arrangement is supposed to hover and spin forever.",
          "Sadly, breakfast offers no free energy. The cat would win, then file a complaint. Please run this experiment on paper only.",
        ),
      },
    ],
  },
  {
    intent_id: "on_your_mind",
    turns: [
      {
        minutes_before_backup: 6 * 60,
        prompt: "[DUMMY] I think my houseplant is judging me. It droops every time I walk past with a pizza.",
        reply: paragraphs(
          "It might be judging, but it is more likely thirsty. A drooping plant is usually asking for water, and pizza nights may simply be the nights you notice it.",
          "Try the finger test: push a finger into the soil. If the top few centimeters are dry, the plant is not being dramatic. It is being honest.",
        ),
      },
      {
        minutes_before_backup: 5 * 60 + 55,
        prompt: "[DUMMY] I watered it and it perked up. Now it looks smug.",
        reply: paragraphs(
          "That is the normal look of a plant that got what it wanted. The leaves lift as their cells fill with water again, and to us that reads as smug.",
          "Take it as feedback, not attitude. Some water once a week and a spot near the window, and your plant will be smug on a regular schedule.",
        ),
      },
      {
        minutes_before_backup: 5 * 60 + 50,
        prompt: "[DUMMY] Should I give it a name? I was thinking Gerald.",
        reply: paragraphs(
          "Gerald is an excellent name for a houseplant. It sounds like someone who has opinions about your furniture and keeps them to himself.",
          "Naming a plant tends to help, too. People remember to water a Gerald more often than they remember to water the plant on the shelf. Welcome to the family, Gerald.",
        ),
      },
    ],
  },
];

export const dummy_notebook_page = {
  title: "[DUMMY] Ongoing disputes",
  markdown: [
    "- Hot dog: a sandwich by structure, its own thing by culture.",
    "- Ketchup: unresolved.",
    "- Gerald, the houseplant: watered, smug, thriving.",
  ].join("\n"),
};
