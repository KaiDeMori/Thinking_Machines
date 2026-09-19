Authored system notices for resolved failure turns (M7 transparency rollout). Each `## name`
section is the fixed chat sentence shown to the person for that failure state. Wording is
provisional. English by design — never translated. Text before the first heading is ignored by the
parser.

## refused

The model declined to continue this conversation turn. This was decided by the provider's safety system, not by Otis.

## reply_truncated

Otis's reply was cut off at the length limit.

## context_exhausted

This conversation has outgrown the model's context window. A new conversation is the way forward.

## reply_empty

The reply contained no text.

## tool_rounds_exhausted

Otis kept using tools past the round limit, so the turn was stopped.

## send_attempts_exhausted

This message was sent several times without a reply ever arriving, so the app stopped re-sending it. It can be sent again as a fresh message.

## request_unreachable

The request never reached Anthropic — you may be offline, or the network is blocking it.

## access_rejected

Anthropic rejected the app's access. The API key can be re-checked on the configuration page.

## provider_transient

Anthropic's service could not handle the request right now (HTTP {{http_status}}). Sending again in a moment usually works.

## request_invalid

The app sent a request Anthropic could not accept — this is a bug in the app, not something re-sending will fix.
