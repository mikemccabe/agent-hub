// The reader behind index.html: overview by project, docs, files, search.
// Data comes from .index/data.js (window.HUB), written by bin/md-index --page.
// Doc text reaches the page only as text nodes or through markdown-it.
'use strict';
(function () {
  const $ = (sel) => document.querySelector(sel);
  const main = $('#hub-main'), side = $('#hub-side'), layout = $('#hub-layout');
  const box = $('#hub-q'), brand = $('#hub-brand'), note = $('#hub-note');
  const DATE = /^(\d{4}-\d\d-\d\d)-/;
  const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif|bmp|ico)$/i;
  const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

  const md = window.markdownit({ html: false, linkify: true });
  md.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false }); // "spec.md" is not a domain
  md.core.ruler.push('hub', hubRule);
  md.renderer.rules.table_open = () => '<div class="scroll"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  let H = null;              // the loaded data
  let byPath = new Map();    // path -> doc or file
  let dirs = new Set();      // every directory, as "a/b/"
  let groups = [];           // overview groups, in order
  let counts = {};           // listed docs by kind: page, md
  let backlinks = new Map(); // doc path -> [{src, line}]
  let firstResult = '', searchPushed = false, busy = false, noteTimer = 0;

  // ---- small helpers

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, v);
    for (const k of kids.flat(2)) if (k != null && k !== false && k !== '') el.append(k); // strings become text
    return el;
  }
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const base = (p) => p.replace(/\/$/, '').split('/').pop();
  const dir = (p) => p.slice(0, p.lastIndexOf('/') + 1);
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  const route = (p, frag) => '#/' + enc(p) + (frag ? '#' + encodeURIComponent(frag) : '');
  const raw = enc; // the real file, relative to index.html
  const clip = (s, n) => { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const rank = (d) => (d.meta.status === 'ongoing' ? 0 : d.meta.status === 'superseded' ? 2 : 1);
  const byRow = (a, b) => rank(a) - rank(b) || cmp(b.date, a.date) || cmp(a.path, b.path);
  const slug = (t) => t.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  function ago(iso) {
    const s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return plural(Math.round(s / 86400), 'day') + ' ago';
  }
  function size(n) {
    return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  }

  // ---- data

  function load(data) {
    H = data;
    byPath = new Map();
    dirs = new Set();
    for (const d of H.docs) {
      const name = base(d.path);
      d.doc = true;
      d.summary = d.meta.summary || firstPara(d);
      d.date = d.meta.updated || (name.match(DATE) || [])[1] || '';
      d.label = (d.title || name.replace(/\.md$/, '')).replace(/^\d{4}-\d\d-\d\d[\s-]+/, '');
      d.projects = (d.meta.project || '').split(',').map((s) => s.trim()).filter(Boolean);
      d.kind = /^docs\/(.+\/)?[^/]+\.md$/.test(d.path) && name !== 'index.md' ? 'page'
        : /^mds\/((?!\d{4}-\d\d-\d\d-)[^/]+\/)*\d{4}-\d\d-\d\d-[^/]*\.md$/.test(d.path) ? 'md' : ''; // not in a companion dir
      byPath.set(d.path, d);
    }
    counts = { page: 0, md: 0 };
    for (const d of H.docs) if (d.kind) counts[d.kind]++;
    for (const f of H.files) byPath.set(f.path, f);
    for (const p of byPath.keys()) {
      for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) dirs.add(p.slice(0, i + 1));
    }
    groups = makeGroups();
    backlinks = makeBacklinks();
    brand.textContent = H.name;
  }

  // A doc without summary: gets its first paragraph, as plain text. Headings,
  // lists, tables, code, quotes and a lone italic line are skipped.
  function firstPara(d) {
    let para = [], fence = '', skip = false;
    const lone = () => para.length === 1 && /^(_[^_].*_|\*[^*].*\*)$/.test(para[0]);
    for (const line of (d.body + '\n').split('\n')) {
      const t = line.trim(), f = t.match(/^(\x60{3,}|~{3,})/);
      if (fence) { if (f && t.startsWith(fence)) fence = ''; continue; }
      if (!t || f || /^(#|>|[-*+](\s|$)|\d+[.)](\s|$)|\||<|(-{3,}|\*{3,}|_{3,}|={3,})$)/.test(t) || (!para.length && /^\s/.test(line))) {
        if (para.length && !lone()) break; // the paragraph ends
        para = [];
        fence = f ? f[1] : '';
        skip = !!t && !f && t[0] !== '#'; // skip the rest of a list, quote or table
      } else if (/^\|?\s*:?-+:?\s*\|/.test(t)) { // a table's delimiter row
        para = [];
        skip = true;
      } else if (!skip) para.push(t);
    }
    if (!para.length || lone()) return '';
    const kids = md.parseInline(para.join('\n'), { path: d.path })[0].children;
    return clip(kids.map((k) => (/break/.test(k.type) ? ' ' : /^(text|code_inline|image)$/.test(k.type) ? k.content : '')).join(''), 400);
  }

  // Groups by the frontmatter key project (comma-separated slugs). A group's
  // head is its page named <slug>.md, else its only page; its other pages are
  // listed apart from its rows. General holds the rest, pages before mds.
  function makeGroups() {
    const by = new Map(), general = [];
    for (const d of byPath.values()) {
      if (!d.doc || !d.kind) continue;
      if (!d.projects.length) general.push(d);
      for (const p of d.projects) by.set(p, (by.get(p) || []).concat(d));
    }
    const byName = (a, b) => cmp(base(a.path), base(b.path));
    const group = (id, name, head, pages, rows) => {
      const all = (head ? [head] : []).concat(pages, rows);
      return { id, name, head, pages, rows, all, ongoing: all.filter((d) => rank(d) === 0).length,
        mds: all.filter((d) => d.kind === 'md').length, newest: all.reduce((m, d) => (d.date > m ? d.date : m), '') };
    };
    const out = [...by].map(([id, docs]) => {
      const pages = docs.filter((d) => d.kind === 'page');
      const head = pages.find((d) => base(d.path) === id + '.md') || (pages.length === 1 ? pages[0] : null);
      return group(id, head ? head.label : id, head, pages.filter((d) => d !== head).sort(byName),
        docs.filter((d) => d.kind === 'md').sort(byRow));
    });
    out.sort((a, b) => (b.ongoing > 0) - (a.ongoing > 0) || cmp(b.newest, a.newest) || cmp(a.id, b.id));
    const rows = general.filter((d) => d.kind === 'page').sort(byName).concat(general.filter((d) => d.kind === 'md').sort(byRow));
    if (general.length) out.push(group('general', 'General', null, [], rows));
    return out;
  }

  // Which docs link where: markdown links and reference definitions outside fenced code.
  const FENCE = /^ {0,3}(\x60{3,}|~{3,})/, SPAN = /(\x60+)(?!\x60)(.+?)(?<!\x60)\1(?!\x60)/g;
  const LINK = /\]\(\s*(?:<([^>\n]*)>|([^\s()]*(?:\([^\s()]*\)[^\s()]*)*))/g;
  const GENERATED = new Set(['docs/index.md', 'mds/index.md']);
  const REFDEF = /^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/;
  function makeBacklinks() {
    const map = new Map();
    for (const d of byPath.values()) {
      if (!d.doc || GENERATED.has(d.path)) continue;
      let fence = '';
      for (const line of d.body.split('\n')) {
        const f = line.match(FENCE);
        if (fence) {
          if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !line.slice(f[0].length).trim()) fence = '';
          continue;
        }
        if (f) { fence = f[1]; continue; }
        if (!line.includes('](') && !line.includes(']:')) continue;
        const bare = line.replace(SPAN, (m) => ' '.repeat(m.length));
        const hrefs = [...bare.matchAll(LINK)].map((m) => m[1] ?? m[2]);
        const rd = bare.match(REFDEF);
        if (rd) hrefs.push(rd[1]);
        for (const href of hrefs) {
          const r = resolve(href, d.path);
          if (!r || !r.target || r.target === d.path) continue;
          const list = map.get(r.target) || [];
          if (!list.some((x) => x.src === d)) list.push({ src: d, line });
          map.set(r.target, list);
        }
      }
    }
    return map;
  }

  // A link written in the doc at 'from': {target, frag} when it names something
  // in the repo ('' is the root), {path, why} when not, null when external or in-page.
  function resolve(href, from) {
    if (!href || href[0] === '#' || href.startsWith('//') || SCHEME.test(href)) return null;
    const i = href.indexOf('#'), frag = i < 0 ? '' : dec(href.slice(i + 1));
    const p = dec((i < 0 ? href : href.slice(0, i)).split('?')[0]);
    if (!p) return null;
    const parts = [];
    for (const s of (p[0] === '/' ? p : dir(from) + p).split('/')) {
      if (s === '..') {
        if (!parts.length) return { path: p, why: 'Points outside this repo: ' + p };
        parts.pop();
      } else if (s && s !== '.') parts.push(s);
    }
    const path = parts.join('/');
    if (!path) return { target: '', frag };
    if (!p.endsWith('/') && byPath.has(path)) return { target: path, frag };
    if (dirs.has(path + '/')) return { target: path + '/', frag };
    return { path, why: 'Not in this repo, or gitignored: ' + path };
  }

  // Inline code that exactly names a file (or a directory, written with its "/").
  function mention(code, from) {
    const c = code.trim();
    if (!c || /\s/.test(c)) return null;
    for (const href of [c, '/' + c]) {
      const r = resolve(href, from);
      if (r && r.target && (c.endsWith('/') || !r.target.endsWith('/'))) return r.target;
    }
    return null;
  }

  // ---- markdown: links become routes, headings get GitHub-style ids

  function hubRule(state) {
    const from = state.env.path, T = state.Token;
    const open = (href, attrs) => {
      const t = new T('link_open', 'a', 1);
      t.attrSet('href', href);
      for (const [k, v] of Object.entries(attrs || {})) t.attrSet(k, v);
      return t;
    };
    const close = () => new T('link_close', 'a', -1);
    const text = (s) => Object.assign(new T('text', '', 0), { content: s });
    for (const tok of state.tokens) {
      if (tok.type !== 'inline' || !tok.children) continue;
      const out = [];
      let depth = 0;
      for (const c of tok.children) {
        if (c.type === 'link_open') {
          depth++;
          const href = c.attrGet('href'), r = resolve(href, from);
          if (r && r.target != null) c.attrSet('href', route(r.target, r.frag));
          else if (r) { c.attrSet('href', route(r.path)); c.attrSet('class', 'broken'); c.attrSet('title', r.why); }
          else if (href[0] === '#') c.attrSet('href', route(from, dec(href.slice(1))));
          else c.attrSet('rel', 'noreferrer');
        } else if (c.type === 'link_close') depth--;
        else if (c.type === 'image') {
          const src = c.attrGet('src'), r = resolve(src, from);
          if (r && r.target) c.attrSet('src', raw(r.target));
          else if (r) { out.push(open(route(r.path), { class: 'broken', title: r.why }), text(c.content || r.path), close()); continue; }
          else if (!src.startsWith('data:')) { // remote: the page loads nothing from the network
            out.push(open(src, { rel: 'noreferrer' }), text(c.content || src), close());
            continue;
          }
        } else if (c.type === 'code_inline' && !depth) {
          const p = mention(c.content, from);
          if (p) { out.push(open(route(p)), c, close()); continue; }
        }
        out.push(c);
      }
      tok.children = out;
    }
    const ids = new Set();
    state.tokens.forEach((tok, i) => {
      if (tok.type !== 'heading_open') return;
      const inl = state.tokens[i + 1];
      const words = inl.children.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content);
      let id = slug(words.join('')) || 'section';
      for (let n = 1, b = id; ids.has(id); n++) id = b + '-' + n;
      ids.add(id);
      tok.attrSet('id', id);
      inl.children.push(open(route(from, id), { class: 'anchor', 'aria-label': 'Link to this section' }), close());
    });
  }

  function renderMd(d) {
    const el = h('article', { class: 'md' });
    el.innerHTML = md.render(d.body, { path: d.path });
    return el;
  }

  // ---- views

  const statusChip = (d) => d.meta.status && h('span', { class: 'badge status-' + d.meta.status }, d.meta.status);
  const projectChips = (d) => d.projects.map((p) => {
    const g = groups.find((x) => x.name === p);
    return g && g.head ? h('a', { class: 'chip', href: route(g.head.path) }, p) : h('span', { class: 'chip' }, p);
  });
  const dateEl = (d) => d.date && h('span', { class: 'date' }, d.date);

  const row = (d, sum) => h('li', { class: rank(d) === 2 ? 'old' : null },
    h('div', { class: 'rt' }, h('a', { href: route(d.path) }, d.label), statusChip(d), dateEl(d)),
    sum && d.summary && h('p', { class: 'sum' }, d.summary));

  function viewHome(frag, keep) {
    document.title = H.name;
    const facts = [plural(counts.page, 'page'), plural(counts.md, 'md'), H.commit && 'commit ' + H.commit, 'built ' + ago(H.built)];
    main.append(h('h1', { class: 'title' }, H.name), h('p', { class: 'muted' }, facts.filter(Boolean).join(' · ')));
    if (groups.length > 6) { // the contents: every group on one screen
      main.append(h('ul', { class: 'contents' }, groups.map((g) => h('li', {},
        h('a', { href: '#/#' + encodeURIComponent(g.id), title: g.name }, g.name),
        h('span', { class: 'date' }, plural(g.mds, 'md') + (g.ongoing ? ' · ' + g.ongoing + ' ongoing' : ''))))));
    }
    for (const g of groups) {
      // A long group shows its pages (General lists them among its rows), its
      // ongoing mds and the newest up to 5; the rest fold.
      const mds = g.rows.filter((d) => d.kind === 'md'), ongoing = mds.filter((d) => rank(d) === 0);
      const shown = g.rows.length <= 8 ? new Set(g.rows)
        : new Set(g.rows.filter((d) => d.kind !== 'md').concat(ongoing,
          mds.filter((d) => rank(d)).sort(byRow).slice(0, Math.max(0, 5 - ongoing.length))));
      const more = g.rows.filter((d) => !shown.has(d));
      main.append(h('section', { class: 'group', 'data-group': g.id },
        h('h2', {}, g.head ? h('a', { href: route(g.head.path) }, g.head.label) : g.name),
        g.head && g.head.summary && h('p', { class: 'gsum' }, g.head.summary),
        g.pages.length > 0 && h('p', { class: 'pages' }, 'Pages: ', g.pages.map((d, i) => [i ? ' · ' : '', h('a', { href: route(d.path) }, d.label)])),
        h('ul', { class: 'rows' }, g.rows.filter((d) => shown.has(d)).map((d) => row(d, true))),
        more.length > 0 && h('details', { class: 'more', 'data-key': 'more:' + g.id }, h('summary', {}, more.length + ' more'),
          h('ul', { class: 'rows' }, more.map((d) => row(d, false))))));
    }
    const el = frag && main.querySelector('[data-group="' + CSS.escape(frag) + '"]');
    if (el && !keep) el.scrollIntoView();
    return !!el;
  }

  // Groups fold to the current doc's once the hub lists more than 40 docs.
  function sidebar(cur) {
    const a = (d) => h('a', { href: route(d.path), 'aria-current': d === cur ? 'page' : null }, d.label);
    const all = counts.page + counts.md <= 40;
    for (const g of groups) {
      side.append(h('details', { 'data-key': 'side:' + g.id, open: all || g.all.includes(cur) ? '' : null },
        h('summary', {}, g.head ? a(g.head) : g.name, ' ', h('span', { class: 'count' }, g.all.length)),
        h('ul', {}, g.pages.concat(g.rows).map((d) => h('li', { class: rank(d) === 2 ? 'old' : null }, a(d))))));
    }
    const c = side.querySelector('[aria-current]');
    if (!c) return;
    const top = c.getBoundingClientRect().top - side.getBoundingClientRect().top;
    if (top < 0 || top + c.offsetHeight > side.clientHeight) side.scrollTop += top - side.clientHeight / 3;
  }

  function listing(dp) {
    const kids = [];
    for (const p of [...dirs, ...byPath.keys()]) {
      const rest = p.slice(dp.length), i = rest.indexOf('/');
      if (p.startsWith(dp) && rest && (i < 0 || i === rest.length - 1)) kids.push(p);
    }
    kids.sort((a, b) => b.endsWith('/') - a.endsWith('/') || cmp(a, b));
    return h('ul', { class: 'files' }, kids.map((p) => {
      const it = byPath.get(p);
      return h('li', {}, h('a', { href: route(p) }, base(p) + (it ? '' : '/')),
        it && h('span', { class: 'muted' }, it.doc ? it.label : size(it.size)));
    }));
  }

  function viewDoc(d, frag, keep) {
    document.title = d.label + ' · ' + H.name;
    main.append(h('div', { class: 'meta' }, h('span', { class: 'path' }, d.path), projectChips(d), statusChip(d),
      dateEl(d), h('a', { href: raw(d.path) }, 'raw')));
    if (d.meta.status === 'superseded') {
      const t = d.meta['superseded-by'], r = t && resolve(t, d.path);
      const to = r && r.target ? [' by ', h('a', { href: route(r.target) }, (byPath.get(r.target) || {}).label || t)] : t ? ' by ' + t + ' (not found)' : '';
      main.append(h('p', { class: 'banner' }, 'Superseded', to, '.'));
    }
    const rest = Object.entries(d.meta).filter(([k]) => k !== 'summary');
    if (d.meta.summary || rest.length) {
      main.append(h('details', { class: 'fm', 'data-key': 'fm' }, h('summary', {}, 'Summary and frontmatter'), d.meta.summary && h('p', {}, d.meta.summary),
        rest.length && h('dl', {}, rest.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))));
    }
    const body = renderMd(d);
    main.append(body);
    const companion = d.path.replace(/\.md$/, '/');
    if (dirs.has(companion)) main.append(h('section', { class: 'extra' }, h('h2', {}, 'Files'), listing(companion)));
    const bl = backlinks.get(d.path);
    if (bl) {
      main.append(h('section', { class: 'extra' }, h('h2', {}, 'Linked from'), h('ul', { class: 'backlinks' },
        bl.map((b) => h('li', {}, h('a', { href: route(b.src.path) }, b.src.label), ' ',
          h('span', { class: 'path' }, b.src.path), ctxLine(b))))));
    }
    const el = frag && body.querySelector('[id="' + CSS.escape(frag) + '"]');
    if (el && !keep) el.scrollIntoView();
    return !!el;
  }

  function ctxLine(b) { // the linking line, rendered as markdown
    const el = h('div', { class: 'ctx' });
    el.innerHTML = md.renderInline(b.line.trim(), { path: b.src.path });
    return el;
  }

  function viewFile(f) {
    document.title = base(f.path) + ' · ' + H.name;
    main.append(h('h1', { class: 'title' }, base(f.path)),
      h('div', { class: 'meta' }, h('span', { class: 'path' }, f.path), h('span', {}, size(f.size)), h('a', { href: raw(f.path) }, 'raw file')));
    if (IMAGE.test(f.path)) main.append(h('p', {}, h('img', { class: 'image', src: raw(f.path), alt: f.path })));
    else if (f.text != null) main.append(h('pre', { class: 'file' }, f.text));
    else main.append(h('p', { class: 'muted' }, 'This file is not in the page data (binary, or over 16 KB): open the ', h('a', { href: raw(f.path) }, 'raw file'), '.'));
  }

  function viewDir(p) {
    document.title = p + ' · ' + H.name;
    main.append(h('h1', { class: 'title' }, p), listing(p));
    const readme = byPath.get(p + 'README.md');
    if (readme && readme.doc) main.append(h('section', { class: 'extra' }, renderMd(readme)));
  }

  function viewSearch(q) {
    document.title = (q ? q + ' · ' : '') + 'Search · ' + H.name;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return main.append(h('p', { class: 'muted' }, 'Type to search titles, summaries, paths and text.'));
    const hits = [];
    for (const it of byPath.values()) {
      if (GENERATED.has(it.path)) continue;
      // fields in rank order: title, summary, path, body
      it.low = it.low || (it.doc ? [it.label, it.summary, it.path, it.body] : ['', '', it.path, it.text || '']).map((s) => s.toLowerCase());
      let score = it.doc ? 0 : 1e6;
      for (const w of words) {
        const f = it.low.findIndex((s) => s.includes(w));
        if (f < 0) { score = -1; break; }
        score += f;
      }
      if (score >= 0) hits.push({ it, score });
    }
    hits.sort((a, b) => a.score - b.score || cmp(b.it.date || '', a.it.date || '') || cmp(a.it.path, b.it.path));
    const re = new RegExp(words.map((w) => w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('|'), 'gi');
    firstResult = hits.length ? route(hits[0].it.path) : '';
    main.append(h('p', { class: 'muted' }, plural(hits.length, 'result') + (hits.length > 200 ? ', the first 200 shown' : '')),
      h('ol', { class: 'results' }, hits.slice(0, 200).map(({ it }) => h('li', {},
        h('div', { class: 'rt' }, h('a', { href: route(it.path) }, it.doc ? it.label : base(it.path)),
          it.doc && [projectChips(it), statusChip(it), dateEl(it)]),
        h('div', { class: 'path' }, it.path),
        h('div', { class: 'snip' }, marked(snippet(it, re), re))))));
  }

  // Markdown reduced to its words for a snippet: link targets, emphasis,
  // code ticks, heading, list and quote marks, table pipes and rules go.
  const plain = (s) => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*+|\x60+/g, '')
    .replace(/(^|[\s(])_+|_+(?=[\s).,;:!?]|$)/gm, '$1')
    .replace(/^[ \t]*(#{1,6}|>|[-+]|\d+[.)])[ \t]+/gm, '').replace(/\||-{3,}/g, ' ').replace(/[ \t]+/g, ' ');

  function snippet(it, re) {
    const text = (it.doc ? (it.plain = it.plain || plain(it.body)) : it.text) || '';
    const i = text.search(re);
    if (i < 0) return it.summary || clip(text, 200);
    const s = Math.max(0, i - 80);
    return (s ? '…' : '') + clip(text.slice(s, i + 160), 240);
  }

  function marked(text, re) {
    const out = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      out.push(text.slice(last, m.index), h('mark', {}, m[0]));
      last = m.index + m[0].length;
    }
    return out.concat(text.slice(last));
  }

  // ---- routing: #/ overview, #/?q=words search, #/path[#heading] doc, file or directory

  function parse() {
    const s = location.hash.replace(/^#\/?/, '');
    if (s.startsWith('?q=')) return { kind: 'search', q: dec(s.slice(3)) };
    const i = s.indexOf('#');
    const path = (i < 0 ? s : s.slice(0, i)).split('/').map(dec).join('/');
    return { kind: path ? 'path' : 'home', path, frag: i < 0 ? '' : dec(s.slice(i + 1)) };
  }

  function render(keep) {
    const r = parse();
    firstResult = '';
    if (r.kind !== 'search') searchPushed = false;
    if (document.activeElement !== box) box.value = r.kind === 'search' ? r.q : '';
    main.replaceChildren();
    side.replaceChildren();
    layout.classList.toggle('with-side', !!H && r.kind === 'path');
    let scrolled = false;
    if (!H) {
      main.append(h('p', { class: 'muted' }, 'Nothing to show yet: run ', h('code', {}, 'bin/md-index --page'),
        ' in this repo (or commit, with the git hooks enabled). This page picks the data up when it appears.'));
    } else if (r.kind === 'home') scrolled = viewHome(r.frag, keep);
    else if (r.kind === 'search') viewSearch(r.q);
    else {
      const it = byPath.get(r.path), dp = r.path.endsWith('/') ? r.path : r.path + '/';
      if (it && it.doc) scrolled = viewDoc(it, r.frag, keep);
      else if (it) viewFile(it);
      else if (dirs.has(dp)) viewDir(dp);
      else {
        document.title = 'Not found · ' + H.name;
        main.append(h('h1', { class: 'title' }, 'Not found'), h('p', {}, 'Nothing in this repo at ',
          h('code', {}, r.path), '. ', h('a', { href: '#/' }, 'Back to the overview'), '.'));
      }
      sidebar(it);
    }
    if (!keep && !scrolled) window.scrollTo(0, 0);
  }

  // Re-render after new data, keeping the scroll positions and open <details>.
  function rerender() {
    const y = window.scrollY, sy = side.scrollTop, keyed = () => document.querySelectorAll('details[data-key]');
    const open = new Map([...keyed()].map((d) => [d.dataset.key, d.open]));
    render(true);
    for (const d of keyed()) if (open.has(d.dataset.key)) d.open = open.get(d.dataset.key);
    window.scrollTo(0, y);
    side.scrollTop = sy;
  }

  // ---- search box

  box.addEventListener('input', () => {
    const target = '#/?q=' + encodeURIComponent(box.value);
    if (parse().kind === 'search') {
      history.replaceState(null, '', target);
      render(true);
    } else {
      location.hash = target; // one history entry: Back returns to where the search began
      searchPushed = true;
    }
  });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && firstResult) {
      e.preventDefault();
      box.blur();
      location.hash = firstResult;
    } else if (e.key === 'Escape') {
      box.value = '';
      box.blur();
      if (parse().kind === 'search') {
        if (searchPushed) history.back();
        else location.replace('#/');
      }
    }
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target.tagName;
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && t !== 'INPUT' && t !== 'TEXTAREA' && t !== 'SELECT') {
      e.preventDefault();
      box.focus();
      box.select();
    }
  });
  window.addEventListener('hashchange', () => render(false));

  // ---- loading and live refresh: file:// allows no fetch, so the data
  // comes in as scripts; stamp.js is small and polled, data.js reloaded when it changes.

  function addScript(name, done) {
    const s = document.createElement('script');
    s.src = '.index/' + name + '?t=' + Date.now();
    s.onload = () => { s.remove(); done(true); };
    s.onerror = () => { s.remove(); done(false); };
    document.head.append(s);
  }

  function poll() {
    if (busy || document.hidden) return;
    busy = true;
    addScript('stamp.js', (ok) => {
      if (!ok || (H && window.HUB_STAMP === H.built)) { busy = false; return; }
      addScript('data.js', (ok2) => {
        busy = false;
        if (!ok2 || !window.HUB || (H && window.HUB.built === H.built)) return;
        const first = !H;
        load(window.HUB);
        if (first) return render(false);
        rerender();
        note.textContent = 'Updated';
        note.classList.add('show');
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => note.classList.remove('show'), 1500);
      });
    });
  }

  busy = true;
  addScript('data.js', (ok) => {
    busy = false;
    if (ok && window.HUB) load(window.HUB);
    render(false);
  });
  setInterval(poll, 3000);
  window.addEventListener('focus', poll);
  document.addEventListener('visibilitychange', poll);
})();
