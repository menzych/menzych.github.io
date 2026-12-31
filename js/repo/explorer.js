window.RepoExplorer = (function () {
  const MARKDOWN_EXT_RE = /\.(md|markdown|mdown)$/i;

  function renderBreadcrumbs(repoFullName, repoData, path, onNavigate) {
    const container = document.getElementById('repo-breadcrumbs');
    if (!container) return;
    container.innerHTML = '';

    const repoName = (repoData && repoData.name) || repoFullName.split('/')[1] || repoFullName;
    const rootBtn = document.createElement('button');
    rootBtn.type = 'button';
    rootBtn.className = path ? 'gh-crumb-btn' : 'gh-crumb-current';
    rootBtn.textContent = repoName;
    if (path) rootBtn.addEventListener('click', () => onNavigate('', 'dir', true));
    container.appendChild(rootBtn);

    if (!path) return;

    const parts = path.split('/').filter(Boolean);
    let acc = '';
    parts.forEach((part, idx) => {
      const sep = document.createElement('span');
      sep.textContent = '/';
      sep.className = 'text-zinc-600';
      container.appendChild(sep);

      acc = acc ? `${acc}/${part}` : part;
      const isLast = idx === parts.length - 1;
      if (isLast) {
        const cur = document.createElement('span');
        cur.className = 'gh-crumb-current';
        cur.textContent = part;
        container.appendChild(cur);
      } else {
        const target = acc;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gh-crumb-btn';
        btn.textContent = part;
        btn.addEventListener('click', () => onNavigate(target, 'dir', true));
        container.appendChild(btn);
      }
    });
  }

  function renderMarkdown(container, markdownText, ctx, baseDir) {
    window.GHMarkdown.renderInto(container, markdownText, {
      repoFullName: ctx.repoFullName,
      branch: (ctx.repoData && ctx.repoData.default_branch) || 'main',
      baseDir,
      onRelativeLink: (a, resolved) => {
        a.href = ctx.buildUrl(ctx.repoFullName, resolved, 'file');
        a.addEventListener('click', (e) => {
          e.preventDefault();
          ctx.navigate(resolved, 'file', true);
        });
      },
    });
  }

  async function renderDirectory(ctx, path) {
    const { escapeHtml, pluralize, formatSize, notifyLayoutUpdate } = window.GHUtils;
    const explorer = document.getElementById('repo-explorer');
    const readmeSection = document.getElementById('repo-readme-section');
    const readmeNameEl = document.getElementById('repo-readme-name');
    const readmeBodyEl = document.getElementById('repo-readme-body');
    const countEl = document.getElementById('repo-items-count');

    renderBreadcrumbs(ctx.repoFullName, ctx.repoData, path, ctx.navigate);
    if (readmeSection) readmeSection.classList.add('hidden');
    if (countEl) countEl.textContent = '';
    explorer.innerHTML = '<div class="gh-card"><div class="gh-empty-state">Загружаю файлы…</div></div>';

    try {
      const items = await window.RepoApi.fetchDirectory(ctx.repoFullName, path);
      if (!ctx.isCurrent(path, 'dir')) return;

      if (items.length === 1 && items[0].type === 'file' && items[0].path === path) {
        ctx.switchToFile(path, items[0]);
        return;
      }

      const card = document.createElement('div');
      card.className = 'gh-card';

      const header = document.createElement('div');
      header.className = 'gh-box-header';
      header.innerHTML = `<span class="font-mono text-xs text-zinc-400">${escapeHtml(path || '/')}</span><span class="font-mono text-xs text-violet-300">${items.length} ${pluralize(items.length, 'элемент', 'элемента', 'элементов')}</span>`;
      card.appendChild(header);

      if (path) {
        const parentPath = path.split('/').slice(0, -1).join('/');
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'gh-file-row';
        upBtn.innerHTML =
          '<span class="gh-file-name text-violet-300"><svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg><span>..</span></span>';
        upBtn.addEventListener('click', () => ctx.navigate(parentPath, 'dir', true));
        card.appendChild(upBtn);
      }

      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'gh-empty-state';
        empty.textContent = 'Папка пуста.';
        card.appendChild(empty);
      } else {
        for (const item of items) {
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'gh-file-row';

          const isDir = item.type === 'dir';
          const icon = isDir
            ? '<svg class="w-4 h-4 text-violet-400 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M2 5a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.4.58l1.1 1.12H16a2 2 0 0 1 2 2v7.3A2 2 0 0 1 16 16H4a2 2 0 0 1-2-2V5z"/></svg>'
            : '<svg class="w-4 h-4 text-zinc-400 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5"/></svg>';

          const nameSpan = document.createElement('span');
          nameSpan.className = 'gh-file-name';
          nameSpan.innerHTML = icon;
          const label = document.createElement('span');
          label.textContent = item.name;
          nameSpan.appendChild(label);
          row.appendChild(nameSpan);

          if (!isDir && typeof item.size === 'number') {
            const sizeSpan = document.createElement('span');
            sizeSpan.className = 'gh-file-size';
            sizeSpan.textContent = formatSize(item.size);
            row.appendChild(sizeSpan);
          }

          row.addEventListener('click', () => ctx.navigate(item.path, isDir ? 'dir' : 'file', true));
          card.appendChild(row);
        }
      }

      explorer.innerHTML = '';
      explorer.appendChild(card);

      if (countEl) {
        countEl.textContent = `${items.length} ${pluralize(items.length, 'файл/папка', 'файла/папки', 'файлов и папок')}`;
      }
      notifyLayoutUpdate();

      const branch = (ctx.repoData && ctx.repoData.default_branch) || 'main';
      const readme = await window.RepoApi.fetchDirReadme(ctx.repoFullName, branch, path, items);
      if (!ctx.isCurrent(path, 'dir')) return;

      if (readme && readme.text && readmeSection && readmeNameEl && readmeBodyEl) {
        readmeNameEl.textContent = readme.name;
        renderMarkdown(readmeBodyEl, readme.text, ctx, path);
        readmeSection.classList.remove('hidden');
        notifyLayoutUpdate();
      }
    } catch (err) {
      if (!ctx.isCurrent(path, 'dir')) return;
      explorer.innerHTML = `<div class="gh-card"><div class="gh-empty-state">${
        err && err.status === 404
          ? 'Репозиторий пуст или путь не найден.'
          : err && err.status === 403
            ? 'Превышен лимит GitHub API (60 запросов в час). Попробуйте позже.'
            : 'Не удалось загрузить файлы репозитория.'
      }</div></div>`;
    }
  }

  async function renderFile(ctx, path, preloadedFile) {
    const { pluralize, formatSize, notifyLayoutUpdate } = window.GHUtils;
    const explorer = document.getElementById('repo-explorer');
    const readmeSection = document.getElementById('repo-readme-section');
    const countEl = document.getElementById('repo-items-count');

    renderBreadcrumbs(ctx.repoFullName, ctx.repoData, path, ctx.navigate);
    if (readmeSection) readmeSection.classList.add('hidden');
    if (countEl) countEl.textContent = '';
    explorer.innerHTML = '<div class="gh-card"><div class="gh-empty-state">Загружаю файл…</div></div>';

    try {
      const branch = (ctx.repoData && ctx.repoData.default_branch) || 'main';
      const file = preloadedFile || (await window.RepoApi.fetchFileData(ctx.repoFullName, branch, path));
      if (!ctx.isCurrent(path, 'file')) return;

      const isImage = window.RepoApi.IMAGE_EXT_RE.test(file.name) && Boolean(file.download_url);
      const isMarkdown = MARKDOWN_EXT_RE.test(file.name);
      let textContent = null;

      if (!isImage) {
        try {
          textContent = await window.RepoApi.loadFileText(file);
        } catch (e) {
          textContent = null;
        }
      }

      if (!ctx.isCurrent(path, 'file')) return;

      const card = document.createElement('div');
      card.className = 'gh-card';

      const header = document.createElement('div');
      header.className = 'gh-box-header';

      const leftGroup = document.createElement('div');
      leftGroup.className = 'flex flex-wrap items-center gap-2.5';

      const parentPath = path.split('/').slice(0, -1).join('/');
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'gh-btn-ghost';
      backBtn.textContent = '← К файлам';
      backBtn.addEventListener('click', () => ctx.navigate(parentPath, 'dir', true));
      leftGroup.appendChild(backBtn);

      const lineCount = textContent !== null ? textContent.split(/\r?\n/).length : null;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'font-mono text-xs text-zinc-400';
      metaSpan.textContent =
        lineCount !== null
          ? `${lineCount} ${pluralize(lineCount, 'строка', 'строки', 'строк')} (${formatSize(file.size)})`
          : formatSize(file.size);
      leftGroup.appendChild(metaSpan);

      const rightGroup = document.createElement('div');
      rightGroup.className = 'flex flex-wrap items-center gap-2';

      const contentHost = document.createElement('div');

      if (isMarkdown && textContent !== null) {
        const tabs = document.createElement('div');
        tabs.className = 'gh-blob-tabs';

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'gh-blob-tab is-active';
        previewBtn.textContent = 'Предпросмотр';

        const codeBtn = document.createElement('button');
        codeBtn.type = 'button';
        codeBtn.className = 'gh-blob-tab';
        codeBtn.textContent = 'Код';

        const showPreview = () => {
          previewBtn.classList.add('is-active');
          codeBtn.classList.remove('is-active');
          contentHost.innerHTML = '';
          const mdDiv = document.createElement('div');
          mdDiv.className = 'markdown-body';
          renderMarkdown(mdDiv, textContent, ctx, parentPath);
          contentHost.appendChild(mdDiv);
          notifyLayoutUpdate();
        };

        const showCode = () => {
          codeBtn.classList.add('is-active');
          previewBtn.classList.remove('is-active');
          contentHost.innerHTML = '';
          contentHost.appendChild(window.RepoHighlight.buildCodeTable(textContent, file.name));
          notifyLayoutUpdate();
        };

        previewBtn.addEventListener('click', showPreview);
        codeBtn.addEventListener('click', showCode);
        tabs.appendChild(previewBtn);
        tabs.appendChild(codeBtn);
        rightGroup.appendChild(tabs);
        showPreview();
      } else if (isImage) {
        const imgWrap = document.createElement('div');
        imgWrap.className = 'gh-image-preview';
        const img = document.createElement('img');
        img.src = file.download_url;
        img.alt = file.name;
        imgWrap.appendChild(img);
        contentHost.appendChild(imgWrap);
      } else if (textContent !== null) {
        contentHost.appendChild(window.RepoHighlight.buildCodeTable(textContent, file.name));
      } else {
        const fallback = document.createElement('div');
        fallback.className = 'gh-empty-state';
        fallback.textContent = 'Бинарный файл — предпросмотр недоступен.';
        contentHost.appendChild(fallback);
      }

      if (textContent !== null && navigator.clipboard) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'gh-btn-ghost';
        copyBtn.textContent = 'Копировать';
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(textContent).then(() => {
            copyBtn.textContent = 'Скопировано!';
            setTimeout(() => {
              copyBtn.textContent = 'Копировать';
            }, 1500);
          }).catch(() => {});
        });
        rightGroup.appendChild(copyBtn);
      }

      if (file.download_url) {
        const rawLink = document.createElement('a');
        rawLink.href = file.download_url;
        rawLink.target = '_blank';
        rawLink.rel = 'noopener noreferrer';
        rawLink.className = 'gh-btn-ghost';
        rawLink.textContent = 'Raw ↗';
        rightGroup.appendChild(rawLink);
      }

      header.appendChild(leftGroup);
      header.appendChild(rightGroup);
      card.appendChild(header);
      card.appendChild(contentHost);

      explorer.innerHTML = '';
      explorer.appendChild(card);
      notifyLayoutUpdate();
    } catch (err) {
      if (!ctx.isCurrent(path, 'file')) return;
      explorer.innerHTML = `<div class="gh-card"><div class="gh-empty-state">${
        err && err.status === 403
          ? 'Превышен лимит GitHub API (60 запросов в час). Попробуйте позже.'
          : 'Не удалось загрузить файл.'
      }</div></div>`;
    }
  }

  return { renderDirectory, renderFile };
})();
