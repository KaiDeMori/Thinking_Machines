# Issues

Things we need to solve — concrete problems in the running app and decided-but-unscheduled work. Not milestones, not scheduled: the running list of what wants attention. Once an item is scheduled it moves into the roadmap milestone and leaves this list.

## Fable refuses every turn

On `claude-fable-5-1` every conversation turn and meeting turn is refused before any output, category `reasoning_extraction`; Opus 5 and Sonnet 5 run the same requests. The source is unknown and is worked in `Tasks/refusal_source.md`; the situation and the decisions are in `platform/model_refusals.md`. Until resolved, the tester release's defaults cannot be Fable.