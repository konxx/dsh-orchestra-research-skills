## Agent Continuity (MANDATORY — Set Up First)

**Before doing research work**, set up the wall-clock rhythm with DeepSeek Harness tools. A persistent **Goal** keeps this session working through automatic continuation rounds; a recurring **Schedule** re-engages the same session every 20 minutes with a reminder to re-orient. This is the DeepSeek Harness equivalent of the wall-clock loop commands used on other platforms — never try to call commands that do not exist in DSH.

### DeepSeek Harness: Goal + Schedule

1. On the user's initiating request, check `get_goal`. If no goal is active, create one with `create_goal(objective="<concrete research question> → literature → experiments → paper; stop at <deadline and budget>", max_goal_rounds=<cap>)`. The round cap and stop conditions are mandatory: this research must not run unbounded. If a goal is already active, reuse it — do not create a second one. `create_goal` requires a direct human request, so on a scheduled tick with no active goal, continue from the workspace files without trying to create one.
2. Create the 20-minute re-orientation tick for this same session with `schedule_create`: `title` = `Autoresearch tick`, `rrule` = a two-line rule such as

   ```
   DTSTART;TZID=Asia/Shanghai:20261219T090000
   RRULE:FREQ=MINUTELY;INTERVAL=20
   ```

   (use the next local start time and your actual IANA zone), `target` = `this_session`, and a `prompt` such as:

   ```
   Continue autoresearch. Read research-state.yaml and findings.md. Check: is the current experiment done? Are there errors? Is progress stalling? If everything is on track, keep working. If something is wrong, step back and fix it. Never idle. Stop at the goal's deadline or budget, cancel this schedule with schedule_cancel, and update the goal when the research concludes.
   ```
3. Record the returned goal id/revision and schedule id in `research-state.yaml`.

DSH schedules are host-level durable tasks: they survive restarts but fire only while the DSH host is running and awake, and after downtime only the latest missed occurrence is delivered. If `create_goal` or `schedule_create` is unavailable in the current composition, note that in `research-state.yaml` and your reply, then continue as a single-turn research session without promising unattended operation.

### What the Tick Does

The Schedule tick is purely **wall-clock rhythm**, separate from the research inner/outer loops. On each tick:

1. Read `research-state.yaml` and `findings.md` — remember where you are.
2. Check if anything is broken (failed experiments, stalled training, errors).
3. If on track → keep working on whatever you were doing.
4. If stuck or something's wrong → step back, diagnose, fix, then continue.
5. If idle → pick the next untested hypothesis and start.
6. If the goal is complete, the deadline passed, or the budget is exhausted → update the files, cancel the schedule (`schedule_cancel`), and complete or pause the goal (`update_goal`). Do not keep looping after a stop condition.

If a scheduled tick arrives while you are mid-experiment, continue — it is a nudge, not a restart. Long training runs should be hosted outside the synchronous turn (background job or terminal, cluster job, or cloud instance) so a tick never kills them.

