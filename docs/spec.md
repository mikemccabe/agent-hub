---
summary: Repo overview -- what this hub is for and its layout. Start here.
updated: 2026-12-18
---

# agent-hub

A hub repo for working with a coding agent across several repos,
projects or subjects: sessions start here, and their context lives in
`docs/` and `mds/` as plain files under git.

## Layout

| Path | Contents |
|------|----------|
| `AGENTS.md` | Agent instructions; `@`-includes this file and `docs/index.md` |
| `CLAUDE.md` | `@AGENTS.md` only, so Claude Code reads the same instructions |
| `docs/` | Durable reference, listed in [index.md](index.md) |
| `mds/` | Dated working documents, listed in [../mds/index.md](../mds/index.md) |
| `bin/md-index` | Generates both indexes from each doc's `summary:` frontmatter, and with `--page` the data behind `index.html` |
| `index.html` | The reader page, opened in a browser from disk: docs and mds by project, rendered, with search |
| `.index/` | The page's script, styles and markdown-it; `data.js` and `stamp.js` are written by `bin/md-index --page` and gitignored |
| `.claude/skills/md/` | The `/md` skill: create a dated md per [dated-markdown.md](dated-markdown.md) and commit it |
| `.githooks/` | `pre-commit` runs `bin/md-index` and stages the indexes; `post-commit` resyncs them after a pathspec commit; `refresh-page` rewrites the page data, run by `post-commit`, `post-merge`, `post-checkout` and `post-rewrite` |
| `.claude/settings.json` | A Claude Code hook that runs `refresh-page` after each edit, so an open page shows uncommitted work |

Both indexes are generated and committed, so they read correctly on the
web and in a fresh clone. The hook keeps them current; it is enabled
per clone (see the README).
