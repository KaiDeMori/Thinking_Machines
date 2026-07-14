# issues in the visuals

## fps counter
If any of the UI panels is active, we show an fps counter.
the counter is a single UI element in the bottom left corner.
We need to make sure it uses monospaced font and that the number itself is right aligned, so the 1 digit never changes position and the counter always stays at constant dimentsions. We do NOT simply set width and height!
The idea is that the counter is correctly layed out, so it will naturally stay constant. we can assume a max fpg of 999 (3 digits)