---
name: code-reviewer
description: Review Quizzo's code with the code-reviewer agent and report reproducible findings. Use when asked to review the current change, named files or the whole project, or for בדיקת קוד / סקירת קוד. To decide whether a change may ship, use qa-tests.
argument-hint: "[files, a git range, or full] [report-only]"
context: fork
agent: code-reviewer
---

Review Quizzo, following your agent instructions.

Request: $ARGUMENTS

- No request: review the uncommitted diff plus the commits that are not on `origin/main`. If both are empty, review the last commit.
- Files or a git range: review those first, then what depends on them directly.
- `full`: review the whole project in the risk order you were given, including dead code and CI speed.
- `report-only`: change nothing. Otherwise fix narrow defects inside the scope.

Do not commit, tag or push. The caller decides that after reading your report.
If you changed code, name the checks that must run again.
