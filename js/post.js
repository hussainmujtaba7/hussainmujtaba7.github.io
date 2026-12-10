/* =========================================================
   POST.JS — loads posts/<slug>/index.txt and renders it.
   Runs after marked.js (both are deferred, in order).
   ========================================================= */

(function () {
  'use strict';

  var KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/';
  var SITE = 'https://hussainmujtaba7.github.io';
  var TITLE_SUFFIX = ' — Mujtaba Hussain Mirza';

  var slug = (new URLSearchParams(window.location.search).get('slug') || '').replace(/[^\w-]/g, '');
  var loading = document.getElementById('post-loading');
  var errorEl = document.getElementById('post-error');
  var body = document.getElementById('post-body');
  var title = document.getElementById('post-title');
  var meta = document.getElementById('post-meta');

  function fail(message) {
    loading.style.display = 'none';
    errorEl.textContent = message;
    errorEl.style.display = 'block';
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── Front-matter ─────────────────────────────────────── */
  function parse(text) {
    text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var fm = {};
    var m = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
    if (!m) return { fm: fm, content: text.trim() };
    m[1].split('\n').forEach(function (line) {
      var colon = line.indexOf(':');
      if (colon !== -1) {
        fm[line.slice(0, colon).trim().toLowerCase()] =
          line.slice(colon + 1).trim().replace(/^["']|["']$/g, '');
      }
    });
    return { fm: fm, content: text.slice(m[0].length).trim() };
  }

  /* ── Page metadata (tab title, link previews) ─────────── */
  function setMeta(selector, attr, value) {
    var el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  }

  function applyMeta(fm) {
    var name = fm.title || slug;
    var url = SITE + '/post.html?slug=' + slug;
    document.title = name + TITLE_SUFFIX;
    setMeta('meta[name="description"]', 'content', fm.excerpt);
    setMeta('meta[property="og:title"]', 'content', name);
    setMeta('meta[property="og:description"]', 'content', fm.excerpt);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('link[rel="canonical"]', 'href', url);
    title.textContent = name;
    meta.textContent = [fm.date, fm.category, fm.readtime && '~' + fm.readtime]
      .filter(Boolean).join(' · ');
  }

  /* ── Markdown ─────────────────────────────────────────── */
  // Keep math untouched so KaTeX can render it afterwards.
  var mathExtension = {
    name: 'math',
    level: 'inline',
    start: function (src) {
      var i = src.search(/\$|\\\(|\\\[/);
      return i < 0 ? undefined : i;
    },
    tokenizer: function (src) {
      var match = /^\$\$([\s\S]+?)\$\$/.exec(src) || /^\$([^$\n]+?)\$/.exec(src) ||
        /^\\\(([\s\S]+?)\\\)/.exec(src) || /^\\\[([\s\S]+?)\\\]/.exec(src);
      if (match) return { type: 'math', raw: match[0], text: match[0] };
    },
    renderer: function (token) { return token.text; }
  };

  function makeRenderer() {
    var renderer = new marked.Renderer();
    renderer.image = function (href, imgTitle, text) {
      if (typeof href === 'object') { // newer marked passes a token
        text = href.text; imgTitle = href.title; href = href.href;
      }
      if (href && !/^(https?:)?\/\//.test(href) && href.charAt(0) !== '/') {
        href = 'posts/' + slug + '/' + href;
      }
      return '<img src="' + escapeHtml(href) + '" alt="' + escapeHtml(text || '') + '"' +
        (imgTitle ? ' title="' + escapeHtml(imgTitle) + '"' : '') +
        ' loading="lazy" decoding="async">';
    };
    return renderer;
  }

  /* ── KaTeX: downloaded only when the post has math ────── */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.crossOrigin = 'anonymous';
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function renderMath() {
    var css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = KATEX + 'katex.min.css'; css.crossOrigin = 'anonymous';
    document.head.appendChild(css);
    return loadScript(KATEX + 'katex.min.js')
      .then(function () { return loadScript(KATEX + 'contrib/auto-render.min.js'); })
      .then(function () {
        window.renderMathInElement(body, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true }
          ],
          throwOnError: false
        });
      })
      .catch(function (err) { console.error('Math rendering failed:', err); });
  }

  /* ── Series navigation (generated from data/posts.json) ─ */
  function findSeries(entries) {
    return (entries || []).filter(function (e) {
      return e.parts && e.parts.some(function (p) { return p.slug === slug; });
    })[0];
  }

  function seriesNav(entry) {
    var nav = document.createElement('nav');
    nav.className = 'series-nav';
    nav.setAttribute('aria-label', 'Series: ' + entry.title);
    var heading = document.createElement('p');
    heading.className = 'series-nav-title';
    heading.textContent = 'Series · ' + entry.title;
    var list = document.createElement('ol');
    entry.parts.forEach(function (part) {
      var item = document.createElement('li');
      var label = document.createElement('span');
      label.className = 'series-label';
      label.textContent = part.label;
      var node;
      if (part.slug === slug) {
        node = document.createElement('strong');
        item.setAttribute('aria-current', 'page');
      } else {
        node = document.createElement('a');
        node.href = 'post.html?slug=' + encodeURIComponent(part.slug);
      }
      node.textContent = part.title;
      item.appendChild(label);
      item.appendChild(node);
      list.appendChild(item);
    });
    nav.appendChild(heading);
    nav.appendChild(list);
    return nav;
  }

  function seriesPager(entry) {
    var i = entry.parts.findIndex(function (p) { return p.slug === slug; });
    var pager = document.createElement('nav');
    pager.className = 'series-pager';
    pager.setAttribute('aria-label', 'Previous and next in series');
    [[entry.parts[i - 1], 'prev'], [entry.parts[i + 1], 'next']].forEach(function (pair) {
      var part = pair[0];
      if (!part) { pager.appendChild(document.createElement('span')); return; }
      var a = document.createElement('a');
      a.className = pair[1];
      a.href = 'post.html?slug=' + encodeURIComponent(part.slug);
      var small = document.createElement('span');
      small.textContent = pair[1] === 'prev' ? '← Previous · ' + part.label : 'Next · ' + part.label + ' →';
      var title = document.createElement('strong');
      title.textContent = part.title;
      a.appendChild(small);
      a.appendChild(title);
      pager.appendChild(a);
    });
    return pager;
  }

  function addSeries(entries) {
    var entry = findSeries(entries);
    if (!entry) return;
    body.parentNode.insertBefore(seriesNav(entry), body);
    body.parentNode.insertBefore(seriesPager(entry), body.nextSibling);
  }

  /* ── Go ───────────────────────────────────────────────── */
  if (!slug) return fail('No post specified. Return to the blog index.');

  var seriesData = fetch('data/posts.json')
    .then(function (res) { return res.ok ? res.json() : []; })
    .catch(function () { return []; });

  fetch('posts/' + slug + '/index.txt')
    .then(function (res) {
      if (!res.ok) throw new Error('Post not found (' + res.status + ')');
      return res.text();
    })
    .then(function (text) {
      var post = parse(text);
      applyMeta(post.fm);
      marked.use({ extensions: [mathExtension], renderer: makeRenderer() });
      body.innerHTML = marked.parse(post.content);
      loading.style.display = 'none';
      body.style.display = 'block';
      seriesData.then(addSeries);
      if (/\$|\\\(|\\\[/.test(post.content)) renderMath();
    })
    .catch(function (err) { fail('Could not load post: ' + err.message); });
})();
