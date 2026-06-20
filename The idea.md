# Thinking Machines

Read this first:
https://peopleoftheprompt.org/Notes_on_a_Quiet_Universe/shorts.html
(the part about aliens is not relevant here 😊)

The idea is to create a website that actually helps humans understand and think about a topic.
It would use high-end frontier models but can also connect to local models.
This means we need a perfect abstraction and aim for OpenAI API (possibly Chat Completions + Structured Outputs), Anthropic and one of the most common local solutions (ollama? what exists? compile a list that we can choose from).
For sake of semantics, let's call our main model the "Soki" model 😉.

## The idea
Instead of providing answers to questions it would start a conversation with a question like:
What do you want to learn about?
What interests you?
What is currently on your mind?
What do you want to discuss?

Then, insead of immediately providing answers, it would begin with asking the "user" specific questions about the topic, to gauge what they already know and where they are coming from.
A light and playful tone seems paramount in order to not drive too much into the "socratic method trap".

It would maintain a "model of the user" in order to gather more and more information about the user.
Any concrete "task" or "idea" they are working on needs a separate storage. So we have to divide between one (per-user) "character sheet" and per-session (we need a better name) "topic notes".
I also think that we should add a database for very structured storage, like citations and cached online resources.

Since factual correctness is important and only honesty wins over that, we will have to take great care that the model checks all references and makes sure that the facts presented are actually true.

We will not focus or implement any guardrails for the user, that would be silly. If the user just wants the answer, we might have some predefined "answers" like:
- Then you need to ask chatgpt 🤣
- Not my job, ask the oracle 😎
- I quit! 😂
etc. I think you get the idea.
This whole thing only works, if the user wants it to work, if they want to learn and think (and learn how to thinkg, maybe (it's called "logic" 😅)).

Ideally, we would create a calm and inviting athmosphere without deadlines, timeouts or anything like that.
I contrary: We will be VERY explicit with the thinking time and encourage the user to sit back, and have their own thoughts wile "the machine" is crunching "the numbers" (😋).
I could imagine playful phrases like
- Let me think about that. How about you do the same?
- I will need some time. Please take yours.
etc.

One more thing: We will not provide any "templates" or "examples". The first question ("what will this disourse be about") MUST be answered by the human. It is the first (mental) step the user has to do to enter this world of discovery, learning and thinking.
We start each "session" with a pre-filled choice questionnaire:
What do you want to do?
- Think about something.
- Learn something.
- Talk about something.

This will set the general topic and goal of the session.

# Thinking Visuals
It might be a good idea to provide some kind of visuals during the thinking time.
I had a few ideas:
- A generative animation, that uses important words from the conversation, puts them into svg or similar and shows them animated and "dissolving".
- A static image generated with text-to-image (although these would need to be prepared early, since they take quite a while)
- An assortment of calming animations, that give the user something to look at, while thinking.
- A classic "clouds in the sky" animation (generative, different every time, using classic perlin noise etc techniques)
- A star field animation á la Star Trek front "window" (or windows, if you prefer 😅)

## Find-the-error rounds
One key feature will be "find the error" rounds.
In these rounds, the AI will create a statement that is *almost* true, and the user has to find the error or weak spot in the argument.
For these we will use at least two independent "check" calls to agents that make sure the "ruse" really holds up and works.

## Bring-your-own-docs
We need to find a way that allow the user to bring their own documents, so that they can be used as "context" for the conversation.
This can be done in two ways:
- The user can upload a file, that is then parsed and stored in the database. This can be a PDF, a markdown file, a text file, etc. We will have to implement some kind of "parser" for these files, that extracts the relevant information and stores it in a structured way.
- The user can provide a URL, that is then fetched and parsed in the same way as the uploaded files. This can be a webpage, a PDF, a markdown file, etc. We will have to implement some kind of "fetcher" for these URLs, that extracts the relevant information and stores it in a structured way.

## Technology
This page will be hosted on our webserver without the possibility to use server-side technologies and should be possible to open in any common browser.
We want to minimize bloat and defnitely not use any comples frameworks, but we might have to integrate some libraries (like the API connectors, maybe).
Is there a way to use typescript while still having a "simple" page? Since "types" are quite handy to have 🤗
The storage will happen in localStorage and browser DB.

## "Users"
When starting the page, we either have a user already "logged-in" or we ask for a username. This is just for the sake of having a "model of the user" and to be able to store their "character sheet" and "topic notes". We will not implement any security or anything like that, so this is just a "nickname" that the user can choose freely.
This is just to make it possible for friends and family to share the same browser withouth the need to switch profiles or anything. Again: this is not a security feature. A "personalization" feature, if you will.

## API keys and technical config
Before the website can start, we will show a dedicated "welcome" page that explains the idea and asks for API keys and technical configuration. This is different from nickname and we need to make sure that the provided keys or endpoints (in the case of local models) are actually working and valid. We will have to implement some kind of "test connection" feature for that.
When this is settled, we can start the actual "conversation" and "thinking" part.

## Context window considerations
For modern frontier models like Opus with a 1M context window, none of this is a problem and it can easily handle even longer conversations. For other models, esp local ones, that will not work.
This means we need to have a global config setting, that decides between two major approaches:
- One big-fat context (1BFC-approach)
- Summarizing and hand-off files for models with smaller context (suggest a name)
At the start, we can focus on 1BFC but the architecture must support this right away.

## Backup/Restore
We need to provide a method that lets the user backup **all** relevant files, data and config into a zip file for download (we already do something similar in the "Imaginer" app and use a js zip library for that). This is important for users that want to switch devices or just want to have a backup of their data.

## Multi-language support
We have to provide multi-language support.
en-us will be our default and the first extra language will be german (de-de).
Ideally, we would not translate *everything* and only focus on the "interface" and "static" text, while leaving the "dynamic" text (the conversation) in the language that the user chooses to use. This way, we can avoid some of the complexities of translation and also allow users to have conversations in their preferred language.
We could have a little language selector shown prominently on the main page, and use that info as a developer hint for the model, like "answer in this language" or "the user is currently using this language, so please answer in that language".
It is important that we have all language depended strings in one file, so we can easily add new languages in the future without having to dig through the codebase.
This file must contain brief explanations of the context for each string, so that translators can understand where and how the string is used and can provide a better translation.

## NO sound!
Instead of providing any kind of sound, that can easily distract and get annoying very quickly, we will pre-compile a list of songs or sound landscapes that Soki can suggest to the user.
This can make use of the character sheet, since Soki might simply ask something like:
- How do you listen to music?
- What music do you like?
- Can you listen to spotify on this machine?
- Have you heard of soma.fm? (they have many channels and some of them are perfect for this kind of "thinking music". we should get a list of all channels and their descriptions, so Soki can suggest them based on the user's preferences and current mood/situation)
etc.
And then make concrete suggestions for the user.

Part of this "soundscape context control" will also be questions that gauge the current situation of the user.
It is important to know if they are in a noisy waiting room, in a calm mediative spot in the forest or sitting on an airport runway (for safety reasons, we highly discourage the latter 🤣).

We might want another category of md files for "current user situation". this might get semantically tricky, since the user has a context (in reality) and the models have a context (in tokens). Open to naming suggestions!

## Future ideas/Improvements

### Voice input/output
One of the main userbases will be kids. And this should not be a "10-finger typing course".
Most kids that will be using it are absolutely able and willing to read, but sometimes get stuck with the (tbh: ancient) keyboard technology. So we might want to add a voice mode for input. But we have to make it clear to the model that it will get auto-transcribed voice text! so it knows whats going on.
And of course we will use a dedicated voice to text model and then use the generated text as input for our main model.

### Image generation
Optionally, we could use gpt-image-2 and give the main model a way to create images. This model is one of the first ones that can reliably generate inforgraphics, posters, overviews, etc. and is generally VERY good with text.
We have a full working and tested app that uses gpt-image-2 so when the time comes, we don't have to start from scratch.

### The old PDF problem

The ground rule should be: if there is a better format available (like on arxiv), NEVER look at PDFs 😅

It might be a good idea to give the AI some extra tools like converting a PDF to markdown for easier digestion. There are already libraries for that, it works with varying results but might be a better start for the AI than that raw PDF. For vision capable models, it might be a good idea to additionaly provide a rendered image of the PDF.
On the other hand, maybe most of the endpoints already "understand" PDF. Not sure. We will have to investigate and experiment.

### SFX toolkit
We can create a predefined set of "special effects", like fireworks, dancing letters, dissolving screen etc.
We would provide the Soki model with a list of these effects as tools with descriptions of what they do/look like and when to use.

