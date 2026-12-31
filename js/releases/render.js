window.ReleasesRender = (function () {
  function createAssetRow(name, url, sizeText, extraText) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.setAttribute('download', name);
    a.className = 'rel-asset-row';

    const left = document.createElement('span');
    left.className = 'rel-asset-name';
    left.innerHTML =
      '<svg class="w-4 h-4 text-violet-400 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = name;
    left.appendChild(nameSpan);

    const right = document.createElement('span');
    right.className = 'rel-asset-meta';

    if (extraText) {
      const ext = document.createElement('span');
      ext.textContent = extraText;
      right.appendChild(ext);
    }

    if (sizeText) {
      const sz = document.createElement('span');
      sz.textContent = sizeText;
      right.appendChild(sz);
    }

    const btn = document.createElement('span');
    btn.className = 'rel-download-pill';
    btn.innerHTML =
      '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 10l5 5 5-5M12 15V3"/></svg><span>Скачать</span>';
    right.appendChild(btn);

    a.appendChild(left);
    a.appendChild(right);
    return a;
  }

  function buildCard(release, isLatest) {
    const { pluralize, formatSize } = window.GHUtils;

    const card = document.createElement('article');
    card.className = 'rel-card';
    card.setAttribute('data-snow-surface', '');
    card.setAttribute('data-snow-radius', '20');
    card.setAttribute('data-snow-max', '12');
    card.setAttribute('data-snow-inset', '14');

    const header = document.createElement('div');
    header.className = 'rel-card-header';

    const left = document.createElement('div');
    left.className = 'min-w-0';

    const title = document.createElement('h2');
    title.className = 'rel-title';
    title.textContent = release.name || release.tag_name;
    left.appendChild(title);

    const badges = document.createElement('div');
    badges.className = 'rel-badges';

    const tagPill = document.createElement('span');
    tagPill.className = 'rel-tag-pill';
    tagPill.textContent = release.tag_name;
    badges.appendChild(tagPill);

    if (isLatest) {
      const latest = document.createElement('span');
      latest.className = 'rel-badge-latest';
      latest.textContent = 'Latest';
      badges.appendChild(latest);
    } else if (release.prerelease) {
      const pre = document.createElement('span');
      pre.className = 'rel-badge-pre';
      pre.textContent = 'Pre-release';
      badges.appendChild(pre);
    }

    if (release.published_at) {
      const dateSpan = document.createElement('span');
      dateSpan.className = 'font-mono text-xs text-zinc-400';
      dateSpan.textContent = new Date(release.published_at).toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      badges.appendChild(dateSpan);
    }

    left.appendChild(badges);
    header.appendChild(left);

    if (release.author && release.author.login) {
      const authorLink = document.createElement('a');
      authorLink.href = `/htmls/github/${encodeURIComponent(release.author.login)}`;
      authorLink.className = 'rel-author hover:text-violet-300 transition-colors';
      if (release.author.avatar_url) {
        const img = document.createElement('img');
        img.src = release.author.avatar_url;
        img.alt = release.author.login;
        authorLink.appendChild(img);
      }
      const name = document.createElement('span');
      name.textContent = release.author.login;
      authorLink.appendChild(name);
      header.appendChild(authorLink);
    }

    card.appendChild(header);

    if (release.body && release.body.trim()) {
      const body = document.createElement('div');
      body.className = 'markdown-body';
      window.GHMarkdown.renderInto(body, release.body);
      card.appendChild(body);
    }

    const assetsBox = document.createElement('div');
    assetsBox.className = 'rel-assets-box';

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const totalCount = assets.length + (release.zipball_url ? 1 : 0) + (release.tarball_url ? 1 : 0);

    const assetsHead = document.createElement('div');
    assetsHead.className = 'rel-assets-title';
    assetsHead.textContent = `Файлы для скачивания (${totalCount})`;
    assetsBox.appendChild(assetsHead);

    assets.forEach((asset) => {
      const dlText =
        typeof asset.download_count === 'number'
          ? `${asset.download_count} ${pluralize(asset.download_count, 'скачивание', 'скачивания', 'скачиваний')}`
          : '';
      assetsBox.appendChild(
        createAssetRow(asset.name, asset.browser_download_url, formatSize(asset.size), dlText)
      );
    });

    if (release.zipball_url) {
      assetsBox.appendChild(
        createAssetRow(`Source code (${release.tag_name}).zip`, release.zipball_url, 'ZIP', '')
      );
    }
    if (release.tarball_url) {
      assetsBox.appendChild(
        createAssetRow(`Source code (${release.tag_name}).tar.gz`, release.tarball_url, 'TAR.GZ', '')
      );
    }

    card.appendChild(assetsBox);
    return card;
  }

  return { buildCard };
})();
