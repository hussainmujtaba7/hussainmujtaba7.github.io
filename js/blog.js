/* =========================================================
   BLOG.JS — builds the post list from data/posts.json.
   That file is generated: run `python3 tools/blog.py build`.
   ========================================================= */

(function () {
  'use strict';

  var grid = document.getElementById('blog-grid');
  var loading = document.getElementById('blog-loading');

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function seriesCard(entry) {
    var card = el('article', 'blog-card series-card');
    card.setAttribute('role', 'listitem');

    var header = el('div', 'blog-card-header');
    var metaRow = el('div', 'blog-meta');
    metaRow.appendChild(el('span', 'blog-date', entry.date));
    metaRow.appendChild(el('span', 'blog-category', 'Series · ' + entry.parts.length + ' posts'));
    header.appendChild(metaRow);
    header.appendChild(el('h2', 'blog-title', entry.title));
    card.appendChild(header);

    var excerpt = el('div', 'blog-excerpt');
    excerpt.appendChild(el('p', '', entry.excerpt));
    card.appendChild(excerpt);

    var list = el('ol', 'series-parts');
    entry.parts.forEach(function (part) {
      var item = el('li');
      var link = el('a');
      link.href = 'post.html?slug=' + encodeURIComponent(part.slug);
      link.appendChild(el('span', 'series-label', part.label));
      link.appendChild(el('span', 'series-title', part.title));
      link.appendChild(el('span', 'series-time', '~' + part.readtime.replace(' read', '')));
      item.appendChild(link);
      list.appendChild(item);
    });
    card.appendChild(list);

    var footer = el('div', 'blog-card-footer');
    var start = el('a', 'read-more-btn', 'Start reading →');
    start.href = 'post.html?slug=' + encodeURIComponent(entry.parts[0].slug);
    footer.appendChild(start);
    footer.appendChild(el('span', 'blog-date', '~' + entry.readtime.replace(' read', '') + ' in total'));
    card.appendChild(footer);
    return card;
  }

  function card(post) {
    if (post.parts) return seriesCard(post);
    var link = el('a', 'blog-card');
    link.href = 'post.html?slug=' + encodeURIComponent(post.slug);
    link.setAttribute('role', 'listitem');

    var header = el('div', 'blog-card-header');
    var metaRow = el('div', 'blog-meta');
    metaRow.appendChild(el('span', 'blog-date', post.date));
    if (post.category) metaRow.appendChild(el('span', 'blog-category', post.category));
    header.appendChild(metaRow);
    header.appendChild(el('h2', 'blog-title', post.title));
    link.appendChild(header);

    var excerpt = el('div', 'blog-excerpt');
    excerpt.appendChild(el('p', '', post.excerpt));
    link.appendChild(excerpt);

    var footer = el('div', 'blog-card-footer');
    footer.appendChild(el('span', 'read-more-btn', 'Read More →'));
    if (post.readtime) footer.appendChild(el('span', 'blog-date', '~' + post.readtime));
    link.appendChild(footer);
    return link;
  }

  fetch('data/posts.json')
    .then(function (r) {
      if (!r.ok) throw new Error('Could not load posts list');
      return r.json();
    })
    .then(function (posts) {
      loading.remove();
      if (!posts.length) {
        grid.appendChild(el('p', 'blog-empty', 'No posts yet.'));
        return;
      }
      posts.forEach(function (post) { grid.appendChild(card(post)); });
    })
    .catch(function (err) {
      loading.textContent = 'Could not load posts: ' + err.message +
        '. Make sure the site is served over HTTP (not opened as a local file).';
    });
})();
