# Run notes — night-2026-12-23c

- Started 2026-12-23T10:53:47Z (17:53 WIB), cycles every 10 minutes, batch 20 suite runs.
- Cycles 1-6 completed by 11:45Z. The host VM was then replaced and the process died;
  there is a real gap in crew.log from 11:45Z to 16:30Z. We are not hiding that gap.
- Resumed from the Omega/state checkpoint at 16:30:51Z (`resume detected cycles=1,2,3,4,5,6`
  in crew.log); finished cycles were not repeated and results were not duplicated.
  Cycles 7-11 completed by 17:11Z (220 suite runs total); the process was then
  stopped by hand at 17:19Z during the sleep before cycle 12 so this log could be
  committed before the submission deadline. Two earlier attempts the same day also
  died with host replacements (07:46-08:56 and 11:07-12:47 WIB).
- So the wall-clock span from start passes six hours, but it was not six uninterrupted
  hours on one host. The checkpoint/resume path is exactly what carried the run across
  the host replacement. Judge the log as-is: crew.log, state.json, results.jsonl,
  analysis-cycle-*.md and MORNING-REPORT.md in this folder are the raw artifacts.
- Analyst notes: cycles 2, 3 and 6 returned empty analysis (provider unreachable, logged
  as such); after the resume the analyst ran in offline echo mode because the provider
  key was not present in the resumed process environment. Earlier cycles used a real
  LLM analyst (see llmTokens in state.json).
