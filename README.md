# agent-hub

A starting point for a personal hub repo: the place where you start
coding-agent sessions (Claude Code here) and where their context lives
as plain files under git. A short `AGENTS.md`, durable `docs/`, dated
`mds/`, generated indexes, and a page to read them in a browser.

LLM interactions are ultimately personal: what one person finds useful,
another finds noise. Many context-management tools ship each week; the
mechanism here is just the filesystem. Take this as a base and make it
yours.

## Start your own

Copy it rather than forking it. The copy is yours, with its own
history; nothing here expects changes to flow back.

Git puts a name and email on every commit. If this machine has none
set (`git config user.name` prints nothing), set them once. Real ones
are optional; use a placeholder if you prefer:

```sh
git config --global user.name "Your Name"
git config --global user.email you@example.com
```

If you skip this, the agent asks before its first commit.

On GitHub, **Use this template** at the top of the repo page makes the
copy, or from a terminal:

```sh
gh repo create my-hub --template mikemccabe/agent-hub --private --clone
```

Anywhere else, clone and start a fresh history:

```sh
git clone --depth 1 https://github.com/mikemccabe/agent-hub my-hub
cd my-hub
rm -rf .git && git init
git add -A && git commit -m "Start from agent-hub"
```

Either way, enable the hooks that keep the indexes and the reader page
current, and build the page's data once:

```sh
git config core.hooksPath .githooks
bin/md-index
```

Hooks are per clone, so repeat that on any other machine you clone your
hub to. The hooks need Python 3, found as `python3` or
`python` on your PATH; nothing beyond the standard library. On a Mac,
git and `python3` both come with the Xcode Command Line Tools:
`xcode-select --install`.

Then:

1. List the other repos you work with, if any, in
   `.claude/settings.local.json` (see [docs/hub.md](docs/hub.md)); they
   can live anywhere on disk. The file is yours alone and is
   gitignored.
2. Optionally, have the agent record what else it can use -- tools you
   are signed in to, connectors, other machines -- in
   [docs/capabilities.md](docs/capabilities.md). The page also grows
   as you correct the agent.
3. Consider two Claude Code settings, once per machine: its own
   memory off and old transcripts kept ([Settings](#settings) below).
4. Delete the samples once you have your own, or keep them as format
   references: [docs/shop.md](docs/shop.md),
   [mds/2026-11-06-slow-checkout.md](mds/2026-11-06-slow-checkout.md),
   and
   [mds/2026-11-10-pool-size-trial.md](mds/2026-11-10-pool-size-trial.md)
   with its companion directory
   [mds/2026-11-10-pool-size-trial/](mds/2026-11-10-pool-size-trial/).
5. Once you have docs and mds of your own, group them into projects:
   ask the agent to look over them, propose a few projects (some docs
   can be a project's entry page), then go through the tagging with
   you. Open `index.html` to see the result.

A remote is optional; the clone path above works without one. If you
keep one, make it private and your own: the record stays yours only if
it lives somewhere you control, and
[docs/capabilities.md](docs/capabilities.md) comes to list what you
have access to.

## Settings

Two Claude Code settings are worth considering. Add them to
`~/.claude/settings.json`, which applies to every project on the
machine:

```json
{
  "autoMemoryEnabled": false,
  "cleanupPeriodDays": 9999
}
```

- **Memory off.** Claude Code can keep notes of its own between
  sessions (auto memory), in a directory outside the repo. A finding
  kept there is unversioned, local to one machine and invisible to
  anyone reading the repo, and it is one less reason to write the md.
  With it off, what is worth keeping gets an md, what a session can
  reach goes in [docs/capabilities.md](docs/capabilities.md), and the
  indexes are the one place to look. To turn it off in the hub only,
  put that key in `.claude/settings.local.json` instead.
- **Transcripts kept.** Claude Code saves each session's transcript
  under `~/.claude/projects/` and deletes the ones older than 30 days.
  An md records what a session concluded; the transcript is the only
  record of how it got there, and a deleted one cannot be brought
  back. Keep this one in the user file, not in the hub: the cleanup
  covers every project's transcripts, whichever project the session
  starts in.

Other agents keep memory and transcripts in their own places, and some
also delete old transcripts. There is no shared convention, so check
the one you use.

## What's here

- **Short `AGENTS.md`** -- the agent instructions, in the file most
  coding agents read. `CLAUDE.md` is the one line `@AGENTS.md`, so
  Claude Code loads the same file and there is nothing to keep in sync.
  It `@`-includes [docs/spec.md](docs/spec.md)
  and [docs/index.md](docs/index.md), so every session starts from the
  overview and the doc list and follows pointers from there. Reference
  lives in `docs/`, not in `AGENTS.md`.

- **Durable `docs/`** -- long-lived reference. Each doc's frontmatter
  carries `updated:`, bumped only for substantive changes. Docs
  describe how things are; agent behavior stays in `AGENTS.md`.

- **Dated `mds/`** -- `YYYY-MM-DD-name.md` working documents for
  planning, investigations, dead ends. Not authoritative: the date
  prefix says they may be stale. The files that go with one -- data,
  scripts, images -- sit in a companion directory of the same name.

- **Generated indexes** -- each doc's frontmatter `summary:` is its
  index entry; [docs/index.md](docs/index.md) and
  [mds/index.md](mds/index.md) are built from those by
  `bin/md-index`, run by the git pre-commit hook. Convention:
  [docs/dated-markdown.md](docs/dated-markdown.md).

- **Reader page** -- `index.html`, opened in a browser straight from
  disk, no server: the docs and mds grouped by project, ongoing work
  first, each doc rendered with its links and backlinks, and search.
  Projects are a frontmatter key, `project:`, and a project's entry
  page is the doc named after it
  ([docs/dated-markdown.md](docs/dated-markdown.md)). Browsers don't
  let a page read files from disk, so `bin/md-index --page` writes the
  docs into a script in `.index/`; the git hooks and a Claude Code
  hook in `.claude/settings.json` rerun it, and an open page picks up
  the change within seconds. The page is optional: to go without it,
  delete `index.html` and `.index/`, and the hooks skip it.

- **`/md` skill** -- "make an md" or `/md` creates a dated working
  document and commits it. The skill is a few lines; the convention it
  follows lives in [docs/dated-markdown.md](docs/dated-markdown.md).

- **Multi-repo hub** -- sessions for work that spans several repos
  start here, and your notes about those repos are kept here, not in
  them. See [docs/hub.md](docs/hub.md).

- **Capabilities page** -- what a session can reach beyond the files
  (signed-in tools, connectors, other machines) is recorded in
  [docs/capabilities.md](docs/capabilities.md), which a session checks
  before concluding something can't be done. It starts with one
  entry, for recalling what earlier sessions said.

## Taking later changes

Your copy has its own history and does not follow this repo. When
something added here later is worth having, ask your agent to bring it
in, for example: "Compare this hub with
https://github.com/mikemccabe/agent-hub and bring in the reader page.
Take the machinery and the conventions, not the samples, and keep what
I've changed." Each commit message here says what its change does and
why.
