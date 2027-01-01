---
name: qa-tests
description: Run Quizzo's release gate with the qa-tests agent and decide whether the change may ship. Use before a push to main or a release, after changing the engine, server, network layer or screens, or when asked לבדוק לפני פרסום / להריץ בדיקות. For a code review, use code-reviewer.
argument-hint: "[what changed, or what to focus on]"
context: fork
agent: qa-tests
---

Decide whether the current state of Quizzo may ship, following your agent instructions.

Focus: $ARGUMENTS

- Check the uncommitted diff and the commits that are not on `origin/main`.
- If a new behaviour has no test that would fail without it, write one.
- Run the full gate, `npm run qa`, once. Run it in the background and wait for it to finish, because it can take longer than a foreground command allows. If `npm` is missing, `node qa/run.js` is the same gate.
- Only one gate can run at a time, because every browser script has a fixed port. If a port is busy, report what is holding it. Do not stop a process you did not start.

Do not commit, tag or push. Open your report with **Ready to ship** or **Not ready to ship**.
