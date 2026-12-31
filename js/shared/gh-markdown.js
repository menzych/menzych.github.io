window.GHMarkdown = (function () {
  function rewriteAssetUrl(url, repoFullName, branch, baseDir) {
    if (!url || /^data:/i.test(url)) return url;
    const blobMatch = url.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^?#]+)/i);
    if (blobMatch) {
      return `https://raw.githubusercontent.com/${blobMatch[1]}/${blobMatch[2]}`;
    }
    if (/^(https?:|\/\/)/i.test(url)) return url;
    if (!repoFullName) return url;
    const resolved = window.GHUtils.resolveRelativePath(baseDir || '', url);
    return `https://raw.githubusercontent.com/${repoFullName}/${encodeURIComponent(branch || 'main')}/${window.GHUtils.encodePathSegments(resolved)}`;
  }

  function renderInto(container, markdownText, opts) {
    const options = opts || {};
    const { escapeHtml, mapExternalUrl, resolveRelativePath } = window.GHUtils;

    let rawHtml = '';
    try {
      rawHtml =
        window.marked && typeof window.marked.parse === 'function'
          ? window.marked.parse(markdownText || '', { gfm: true, breaks: true })
          : `<pre>${escapeHtml(markdownText || '')}</pre>`;
    } catch (e) {
      rawHtml = `<pre>${escapeHtml(markdownText || '')}</pre>`;
    }

    let cleanHtml = rawHtml;
    try {
      if (window.DOMPurify && typeof window.DOMPurify.sanitize === 'function') {
        cleanHtml = window.DOMPurify.sanitize(rawHtml, {
          USE_PROFILES: { html: true, svg: true },
          ADD_TAGS: ['picture', 'source'],
          ADD_ATTR: ['media', 'srcset', 'align', 'width', 'height'],
        });
      }
    } catch (e) {
      cleanHtml = `<pre>${escapeHtml(markdownText || '')}</pre>`;
    }

    container.innerHTML = cleanHtml;

    if (options.repoFullName) {
      container.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src');
        if (src) img.src = rewriteAssetUrl(src, options.repoFullName, options.branch, options.baseDir);
        img.loading = 'lazy';
      });

      container.querySelectorAll('source').forEach((source) => {
        const srcset = source.getAttribute('srcset');
        if (srcset) {
          source.setAttribute('srcset', rewriteAssetUrl(srcset, options.repoFullName, options.branch, options.baseDir));
        }
      });
    }

    container.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#')) return;

      const localUrl = mapExternalUrl(href);
      if (localUrl) {
        a.href = localUrl;
        a.removeAttribute('target');
        a.removeAttribute('rel');
        if (typeof options.onLocalLink === 'function') {
          options.onLocalLink(a, localUrl);
        }
        return;
      }

      if (/^(https?:|mailto:|\/\/)/i.test(href)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      } else if (typeof options.onRelativeLink === 'function') {
        const resolved = resolveRelativePath(options.baseDir || '', href);
        options.onRelativeLink(a, resolved);
      }
    });

    if (window.hljs) {
      container.querySelectorAll('pre code').forEach((block) => {
        try {
          window.hljs.highlightElement(block);
        } catch (e) {}
      });
    }
  }

  return { renderInto };
})();
