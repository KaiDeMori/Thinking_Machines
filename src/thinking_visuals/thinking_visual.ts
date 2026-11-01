export interface Active_thinking_visual {
  readonly element: HTMLElement;
  /** Begins the visual's opening transition and returns at once. A request through the context starts here, and its result arrives later. */
  start(): void;
  /** Begins clearing the visual away, once the reply is ready. */
  finish(): void;
  /** Ends the visual. Until then it runs on, its animation frames and pending requests included. */
  dispose(): void;
}

export interface Thinking_visual_context {
  request_salient_words(): Promise<string[]>;
  request_away_hint(): Promise<string>;
  request_soundscape(): Promise<string>;
}

export interface Thinking_visual {
  readonly world_id: string;
  readonly hint_icon: string;
  readonly display_name: string;
  create(context: Thinking_visual_context): Active_thinking_visual;
}
