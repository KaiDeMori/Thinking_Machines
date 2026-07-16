export interface Active_thinking_visual {
  readonly element: HTMLElement;
  start(): void;
  finish(): void;
  dispose(): void;
}

export interface Thinking_visual_context {
  request_salient_words(): Promise<string[]>;
  request_away_hint(): Promise<string>;
  request_soundscape(): Promise<string>;
}

export interface Thinking_visual {
  readonly id: string;
  readonly world_id: string;
  readonly hint_icon: string;
  readonly accessible_name: string;
  create(context: Thinking_visual_context): Active_thinking_visual;
}
