import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

export function create_animated_typography(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--animated-typography";

  const word_layer = document.createElement("div");
  word_layer.className = "thinking-visual-word-layer";
  element.append(word_layer);

  let is_stopped = false;

  function render_words(words: string[]): void {
    words.forEach((word, word_index) => {
      const word_element = document.createElement("span");
      word_element.className = "thinking-visual-word";
      word_element.textContent = word;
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
