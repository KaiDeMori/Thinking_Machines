export interface Active_thinking_visual {
  readonly element: HTMLElement;
  start(): void;
  run(): void;
  finish(): void;
  stop(): void;
}

export interface Thinking_visual_context {
  request_salient_words(): Promise<string[]>;
  request_away_hint(): Promise<string>;
}

export interface Thinking_visual {
  readonly id: string;
  readonly hint_icon: string;
  readonly accessible_name: string;
  create(context: Thinking_visual_context): Active_thinking_visual;
}
