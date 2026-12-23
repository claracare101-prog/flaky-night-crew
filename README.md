# Flaky Night Crew

## What it does

Flaky Night Crew runs your test suite all night with shuffled execution, records statistics for each test, builds a quarantine list, and leaves a morning report.

## Why

Flaky tests erode trust in a test suite. One run tells you almost nothing, so this tool repeats the suite and measures what happens over time.

## How it works

The Runner executes batches and persists results. The Analyst uses an Omega workflow to classify suspicious tests. The Reporter writes the morning report and quarantine list. Each cycle has an Omega workflow checkpoint, so a killed process can resume, and finished cycles are not repeated. The report uses Wilson intervals for the observed pass rate. A test is marked flaky when it has both passes and failures; stable failures and stable passes get their corresponding verdicts instead of being called flaky.

## Quick start

Install dependencies:

```sh
npm install
```

Set `CREW_LLM_API_KEY` if you want an analyst provider. It is optional: without a key, the crew uses offline echo mode. `MELDPORT_API_KEY` is also accepted as a fallback. The base URL and model can be changed with `CREW_LLM_BASE_URL` and `CREW_LLM_MODEL`.

Run a short demo:

```sh
node crew/main.mjs --target ./fixture --out runs/demo --cycles 2 --cycle-seconds 1 --batch-runs 5
```

Run for six hours:

```sh
node crew/main.mjs --target ./fixture --out runs/night --hours 6
```

Pull the plug if you want to test recovery: kill it mid-cycle and restart the same command. Finished cycles are not repeated, and a completed batch is not appended twice.

## What the morning report looks like

The report is a small Markdown summary, for example:

| Test | Verdict | Passes | Fails | Wilson interval |
| --- | --- | ---: | ---: | --- |
| retries eventually succeed | stable | 28 | 2 | 0.79–0.97 |
| cache expiry boundary | flaky | 19 | 11 | 0.49–0.76 |

The exact report depends on the suite and the number of runs. `quarantine.txt` contains the tests that need attention.

## The fixture

`fixture/` contains a small sample service and its tests. The crew hunts whatever is in the target directory; point `--target` at your own Node.js test suite to use it on another project.

## Tools used

Built with Tirion by Sonar. Agents run on Omega by Future AGI. SonarQube Cloud project: https://sonarcloud.io/summary/overall?id=claracare101-prog_flaky-night-crew&branch=main

## Honest limits

Only `node:test` TAP targets are supported for now. The analyst's classification is a guess to verify, not a diagnosis. The quarantine is a list for humans; it does not auto-merge or change your code.
