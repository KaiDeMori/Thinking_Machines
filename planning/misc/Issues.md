# prompt input box
Needs a button that maximizes width and makes it higher. exact values will be tuned by me. kinda  a maximize/minimize(normal) toggle button

# accessible name for world buttons

- bad semantics. must be changed.

# WebGL button

- rename webgl button to "Natural (WebGL)"
- ideally only show if webgl is available

# first cloud is special

In all cloud worlds, we spawn the first cloud outside the viewport (to the right). This works nicely, but it can take too long until the first cloud appears.
This means we have to treat the very first cloud we spawn extra and make sure it spawns close to the viewport edge and not too far off to the right.

# Soundscape mediation

I tried a ruse about climate change and the moderation kicked in when i started the "Soundscapes" World. It said it can't produce misinformation about climate change and asked if i want a sound suggestion instead 😅. I am not entirely sure what happened there and if we can do anything about it anyways.
This seems to be an edge case closely related to the ruse generator, and only happens sporadically.
The only real clean way i can come up with would be to somehow detect if mediation kicked in and just replace with a default text.

# General page creation

Sometimes the page is rendered before it's completely loaded.
The most striking example is during onboard in "All the time in the world."
The page shows the text, no image (and no placeholder for the image), then the image pops-in suddenly which makes the whole text jump downs. This is extremely distracting and irritating and we need to find a solution that guarantees that such a "popping-in" of assets never happens.
In the olden days, we never had this problem since all images and assets (flash-games 😂) had proper sizes set so even if the network was slow, there never was any kind of "jumping".