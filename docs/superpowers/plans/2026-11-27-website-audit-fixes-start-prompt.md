# Start prompt for the website audit fixes

Paste the block below into a session running **Opus**. The easiest place is the session that
wrote the audit, because it is already in the right worktree. Edit the "My decisions" lines
first; the defaults are the audit's recommendations.

```text
You are the orchestrator for the 2026-11-27 website audit fixes. Implement the plan with subagents.

Read first, in this order:
1. docs/superpowers/plans/2026-11-27-website-audit-fixes.md  (the plan: follow it task by task)
2. docs/audits/2026-11-27-website-audit.md                   (what was found and why)
3. AGENTS.md
The verified specs each task cites are docs/audits/2026-11-27-raw/verify-*.md. Read a block only when you brief or review its task.

If the plan file is not in your working directory, stop and tell me. It lives in the worktree
/Users/Kevin/Git/kevinwong.co/.claude/worktrees/website-audit-opus-8053fd on branch claude/website-audit-opus-8053fd.

How to run it:
- Use the superpowers:subagent-driven-development skill: a fresh implementer subagent per task, then its reviewer, then the next task. Use each task's Model line and my global CLAUDE.md's model table (Opus for security, tokens, window-manager state, focus and shared layout; Sonnet for exactly specified edits and single-task reviews; Opus for phase reviews). If a Sonnet implementer fails review twice, give the task to Opus.
- One phase at a time, in order: 0, 1, 2, 3, 4, 5, then the Phase 6 rows my decisions allow, then 7. Never run two tasks' implementers at once: tasks in a phase share files.
- Brief each implementer with: the task's text from the plan, the file and ID of each spec block (tell it to read the block in full and implement exactly that), and the plan's Global Constraints. Have it write a short report to docs/audits/2026-11-27-raw/impl/task-NN.md and return a summary.
- You may commit on this branch, one commit per task, with the plan's commit messages and no attribution lines. Never push, never open a PR, never deploy, and run nothing against production.
- Tick the plan's checkboxes as steps finish and commit the ticks with the task. If a usage limit stops the run, wait for the reset, re-read the plan and continue from the first unticked step.
- Do the browser checks yourself with the preview ("dev" in .claude/launch.json). Keep the Browser pane visible or take a small screenshot before measuring, because a hidden pane pauses rendering.
- Stop and ask me only when: the baseline fails on a clean tree; a block's "before" text is not in the code; a proof in Task 8 or 9 finds a reference; a test that should fail first passes and you cannot explain it; or a step would touch production. Otherwise do not stop between phases: give me two lines at the end of each phase and carry on.

My decisions (D and P numbers are in the audit document):
- D1  CI workflow: yes
- D2  Underline the Home links: yes
- D3  /contact GitHub button in gray, buttons left-aligned: yes to both
- D4  Blog typography (70ch column, 30 px title): yes
- D5  Shared PageBody on every page: skip for now (recommended, but it restyles every page; change to yes if I want it in this run)
- D6  Follow the OS colour scheme on a first visit: yes
- D7  New desktop tip text: yes
- D8  Terminal colours to AA: yes
- D9  Hide the idle Spotify times: yes
- D10 Clear a stale Check result in admin: yes
- D11 Tighter admin padding on phones: yes
- D12 Drop PhotoPost's "seen" set: no
- D13 Drop the caption_emojis column: skip for now (needs a migration I run in production; change to yes to have the migration written and tested locally)
- D14 public/kw.jpg: not checked yet, skip
- P3  The /api/snapshots 500 log line: not read yet, skip Task 37
- P1, P2, P4: I'll do these myself; keep them in the final report.

When every phase is done, give me the Task 39 final report: commits by phase, what changed for a visitor, what could not be verified locally, the after-deploy checks, and what is still waiting on me.
```
