# Agent Continuity in DeepSeek Harness: Keeping Research Running

Autonomous research needs a rhythm that keeps the agent returning to the work — hours, overnight, or across days. In DeepSeek Harness that rhythm comes from two host tools: a persistent **Goal** and a recurring **Schedule**. This reference explains how to set them up and what each tick should do.

## MANDATORY: Set Up Before Anything Else

The wall-clock loop is the first thing you set up when starting autoresearch. Without it the agent does one cycle of work and stops. The Schedule fires every 20 minutes and simply tells the same session: "keep working, check whether anything is wrong."

This is completely separate from the research inner/outer loops. The wall-clock loop is a fixed-interval prompt injection; the research loops run at experiment speed (minutes to hours per cycle). They do not sync and do not need to.

## DeepSeek Harness: Goal + Schedule

### 1. The persistent goal

On the initiating human request, call `get_goal` first. If there is no active goal, call:

```
create_goal(objective="<concrete research question> → literature → experiments → paper; stop at <deadline and budget>", max_goal_rounds=<cap>)
```

- The objective must include the stop conditions (deadline, compute/spending budget, or other hard limit). The round cap is mandatory: research must not run unbounded.
- `create_goal` requires a direct human request. On a later scheduled tick with no active goal, do not try to create one; continue from the workspace files instead.
- When the research concludes, use `update_goal` with the id and revision returned by the goal tooling (`action: "complete"`). Use `pause`/`edit` only on a direct human request.

### 2. The 20-minute re-orientation tick

Call `schedule_create` for the current session:

- `title`: `Autoresearch tick`
- `target`: `this_session`
- `rrule`: two content lines — a `DTSTART` in real local time with an explicit IANA zone, then an `RRULE` line. Use the next local start time and your actual zone, for example:

  ```
  DTSTART;TZID=Asia/Shanghai:20261219T090000
  RRULE:FREQ=MINUTELY;INTERVAL=20
  ```

- `prompt`:

  ```
  Continue autoresearch. Read research-state.yaml and findings.md. Check: is the current experiment done? Are there errors? Is progress stalling? If everything is on track, keep working. If something is wrong, step back and fix it. Never idle. Stop at the goal's deadline or budget, cancel this schedule with schedule_cancel, and update the goal when the research concludes.
  ```

Record the returned goal id/revision and schedule id in `research-state.yaml`. When the research concludes, cancel the schedule with `schedule_cancel(id=...)` before completing the goal.

### What Happens on Each Tick

When the Schedule fires, the prompt is delivered to this session. Then:

1. **Read state** — `research-state.yaml` and `findings.md` to remember where you are and what you learned.
2. **Check health** — is the current experiment running? Did it error? Is training diverging?
3. **If on track** → continue whatever you were doing (do not restart or re-plan).
4. **If stuck or broken** → step back, diagnose the issue, fix it, then continue.
5. **If idle** → pick the next untested hypothesis and start an experiment.
6. **If a stop condition is met** → write up state, cancel the schedule, complete or pause the goal. Do not keep looping.

The tick is a nudge, not a phase boundary. If the previous tick's work is not done, just keep going.

### What the Host Guarantees — and What It Does Not

- DSH schedules are host-level durable tasks: they survive restarts, but they fire only while the DSH host process is running and the machine is awake.
- After downtime, only the latest missed occurrence is delivered once; missed intervals are not replayed one by one.
- If `create_goal` or `schedule_create` is unavailable in the current agent composition, record that in `research-state.yaml` and your reply, then continue as a single-turn research session without promising unattended operation. Never claim a tick was scheduled or fired unless the tool actually confirmed it.

### When Experiments Run Longer Than 20 Minutes

This is normal and expected. On the next tick:
- Check if the experiment finished.
- If still running: monitor for errors, do lightweight work (update notes, search papers).
- Do not restart or duplicate the experiment.
- Host long-running training outside the synchronous turn (background job or terminal, cluster job, or cloud instance) so a tick never kills it.

### Context Recovery

Your primary memory between ticks is `research-state.yaml` and `findings.md`. Keep them updated after every experiment and reflection. If you lose context, read both files plus `research-log.md` to reconstruct where you are.

## Research State as Ground Truth

| File | Purpose | Update Frequency |
|---|---|---|
| `research-state.yaml` | Machine-readable state, including goal and schedule ids | After every experiment and reflection |
| `research-log.md` | Decision timeline | After every significant action |
| `findings.md` | Narrative understanding + project memory | After every outer loop |
| `experiments/*/results/` | Raw experimental data | After every experiment |

The wall-clock loop is just the trigger. The workspace files are the memory. Keep them current.
