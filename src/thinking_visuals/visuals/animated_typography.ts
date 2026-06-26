import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

// Animated typography: salient words drawn from the conversation drift and dissolve over the plain
// theme background, in the theme's own font and colours — mild engagement that keeps the mind near
// the topic while Otis thinks (see planning/thinking_time.md). The words are fetched in the run
// phase via the quick Haiku call; the background rests instantly meanwhile, and if none can be
// fetched the scene simply stays a calm empty field. When the reply arrives the words settle and
// fade — the ambient cue, never a reveal. The scene is decorative, so it is hidden from assistive
// technology — the waiting status text carries the state. All motion is dropped under
// prefers-reduced-motion. It is CSS-driven: the phases flip a data attribute the stylesheet
// transitions against, and a guard keeps a late word fetch from writing into a torn-down scene.
export function create_animated_typography(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--animated-typography";
  element.setAttribute("aria-hidden", "true");

  const word_layer = document.createElement("div");
  word_layer.className = "thinking-visual-word-layer";
  element.append(word_layer);

  let is_stopped = false;

  function render_words(words: string[]): void {
    words.forEach((word, word_index) => {
      const word_element = document.createElement("span");
      word_element.className = "thinking-visual-word";
      word_element.textContent = word;
      // Each word's drift is staggered so they appear and dissolve in an overlapping cycle rather
      // than all at once; the index drives the delay the stylesheet animates against.
      word_element.style.setProperty("--word-index", String(word_index));
      word_layer.append(word_element);
    });
  }

  return {
    element,
    start() {
      element.dataset.phase = "resting";
    },
    run() {
      element.dataset.phase = "drifting";
      void context.request_salient_words().then((words) => {
        if (is_stopped || words.length === 0) return;
        render_words(words);
      });
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      is_stopped = true;
      element.remove();
    },
  };
}
