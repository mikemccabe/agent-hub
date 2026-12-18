# agent-hub

See @docs/spec.md for what this hub is and @docs/index.md for the docs.
Working documents are listed in `mds/index.md`; search it rather than
reading it whole.

## Frontmatter and indexes

Every doc in `docs/` and `mds/` starts with a YAML frontmatter block
whose `summary:` is its index entry. When adding or substantively
changing a doc, write or revise its summary and, on a `docs/` page, set
`updated:` to today's date. A typo fix, link tweak or formatting change
does neither. Never edit `docs/index.md` or `mds/index.md` by hand: the
pre-commit hook regenerates them, and `bin/md-index` does the same when
the hook is not enabled.

Give a doc `project:` when it belongs to a project, and an md
`status: ongoing` while its work is open (both in
[docs/dated-markdown.md](docs/dated-markdown.md)). Reuse an existing
project name before making a new one;
`grep -h '^project:' docs/*.md mds/*.md | sort | uniq -c` lists them. "The index" or "the
table of contents" means `index.html`, the reader page: open it in the
user's browser.

## Suggesting an md

When a chat reaches a meaningful conclusion -- a finding, a decision, a
dead end worth not repeating -- suggest "make an md" in one line. Don't
create or keep editing one unprompted; the user decides.

## Committing

A doc is part of the record once it is committed, and the indexes
update on commit. When a change to `docs/` or `mds/` is complete,
commit it without asking. Commit by pathspec
(`git commit -m ... -- <paths>`), so only the files of this change go
in. An md made with `/md` is committed as it is created.

Git needs an author name and email. Before the first commit of a
session, check `git config user.name` and `git config user.email`. If
either is empty, ask the user once which name and email to use. Say
that real ones are optional, and offer the placeholder (`Hub User`,
`hub@example.com`) if they prefer. Then set both for this repo with
`git config user.name` and `git config user.email`. Once set, don't
raise it again.

## Writing in docs/

Before adding a number, a list, a version, a status line or a bit of
history to a `docs/` page, apply "Keeping churn out of docs/" in
[docs/dated-markdown.md](docs/dated-markdown.md): where to look rather
than the answer, scale rather than a count, status and history in an
md.

## Other repos

Refer to the other repos by name (`api`), not by path on disk: where
each one lives is per machine, set in `.claude/settings.local.json`
([docs/hub.md](docs/hub.md)).

Notes about another repo go in this hub, even when they concern that
repo alone ("What goes where" in [docs/hub.md](docs/hub.md)). Don't
add `mds/`, `AGENTS.md`, `CLAUDE.md` or hub-style docs to a repo that
lacks them. A change to another repo follows that repo's own
conventions, and its commits, comments and docs don't cite this hub:
its other readers can't open it.

## Capabilities

Before saying something can't be done from here -- no access, no
tool, no way to see it -- check
[docs/capabilities.md](docs/capabilities.md) and try the way in.
Where the page says something is not available, say so, with the day
it was checked, and offer to check again instead of trying.

When a "can't" turns out wrong, or the user shows a way in, suggest
an entry in one line. When an entry fails, say so in your answer and
suggest the correction in one line.
