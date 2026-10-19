
## State reason for pagination

We must briefly add the reason why Otis uses pagination instead of doom-scrolling somewhere. I suppose the Manual, but maybe there is a more fitting place.

Reasons (draft. not final wording!)




## Forever shrinking scollbar knob
After a few "pages", any scrolling becomes unbearable to navigate. The knob in the scrollbar gets smaller and smaller, the general "relative position" of a text block is constantly shifted and it becomes increasingly difficult to "scroll to a specific spot".
I am suffering from this for a long time now, in both copilot and claude code extension. We actuall had to write a claude chat digger skill so former content has **any** chance of being findable.

## Performance
This is a BIG one. Sure, with a few hundred or even thousand tokens, md parsing, formatting, html creation and everything else that needs to happen with those strings is super fast and take almost no memory. This situation change *dramatically* if everything is one long conversation, that has been going on for hours. Even with tool usage and other "meta" stuff removed, the rendering times quickly go up into the seconds. That is not a problem of CPU performance. It seems to be a general limitation of the approach. Same for memory. In both vscode extensions, after a while in a conversation, the editor starts to completely freeze at random intervals, even on powerful machines.

## Psycological effect
There is structurally no differences between doom-scrolling and chat-scrolling. Both are bad for you brain. No research provided, Otis can do that.

## Localizability
Breaks completely when vertically scrolling. It is impossible for a humand to "remember a position" due to the various effects explained above. In contrast: A pagination give a clear and stable "interface". The human can remember "conversation XYZ, page 17" and no matter what they do (except deleting the conversation 😅 or giving it a new name), this will never change.

## Otis conversation search tool
To ameliorate the last few "friction points", Otis has a powerful tool that let's it do very targeted searches over the whole conversation catalog **without** ruining the context window. AND it can tell the user (when asked that way): What you are looking for is in conversation XYZ, currently sorted into category ABC, at page 17. With **one single call** (depending on a few factors of course and the concrete nature of the request). Otis has been tested with conversation containing thousands of turns and it still works snappy, because on each page flip, only a tiny piece (one turn) needs to be rendered.