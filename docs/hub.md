---
summary: The multi-repo hub pattern -- one repo where cross-repo sessions start, the additionalDirectories setting that lets it read the other repos you work with, and what belongs in the hub instead of in those repos.
updated: 2026-12-06
---

# The Multi-Repo Hub Pattern

One repo (this one) is where sessions start for work that spans
several repos, projects, or subjects. The hub:

1. **Grants the agent read access to the other repos you work with**
   via the `additionalDirectories` setting, so one session can search
   and read all of them.
2. **Holds your notes and pages about that work** (`mds/`, `docs/`),
   whether it spans several repos or concerns one.

## additionalDirectories

In `.claude/settings.local.json` (per-user and gitignored, since the
paths depend on where each person keeps their clones). In this example
the repos happen to sit beside the hub:

```json
{
  "permissions": {
    "additionalDirectories": [
      "../api",
      "../web",
      "../infra"
    ]
  }
}
```

Where they live does not matter. Each entry is a path -- absolute,
`~/`, or relative to the hub -- to a repo or any other directory, and
covers everything under it.

A session started in the hub can then read those paths. Edits still go
through the usual permission flow. The same list can hold
`~/.claude/projects`, so that a session can search earlier sessions
without asking ([capabilities.md](capabilities.md)).
[shop.md](shop.md) is a sample page mapping such a set of repos.

Docs and mds refer to the other repos by name (`api`, `infra`), not by
path: the path is each machine's own business, and
`.claude/settings.local.json` is the one place it is written down.

## Why one hub instead of a session per repo

- **Cross-repo investigations** -- a question often touches a service,
  its client, and the deploy config at once. One session keeps that
  context together.
- **Your notes in one place** -- they live in the hub whichever repo
  they concern, not scattered across repos that other people also
  work in.

## What goes where

The test is who it is for, not how many repos it touches.

- **In the hub: what is yours.** Dated notes (`mds/`) on an
  investigation, a plan or a dead end, even when only one repo is
  involved. Pages (`docs/`) on how you work with a repo: how you
  deploy it, your own setup for it, what you have learned about it.
  [shop.md](shop.md) is a sample.
- **In the other repo: what is for everyone who works on it**, in the
  form that repo already uses: its README, its docs, its issues, its
  code comments. A finding that changes the code or its documentation
  goes there as an ordinary change, written for its readers.
- **Nothing is assumed of the other repos.** One may have no
  `AGENTS.md` or `CLAUDE.md`, no `docs/` and no `mds/`, and the hub
  does not add them. A shared repo keeps its own conventions; a repo
  that is yours alone can take the hub's if you want.

Links run one way. The hub cites the other repo's commits and issues;
the other repo never cites the hub, which its other readers cannot
open.
