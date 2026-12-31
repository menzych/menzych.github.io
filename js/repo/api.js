window.RepoApi = (function () {
  const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|ico|bmp)$/i;
  const README_NAME_RE = /^readme(\.(md|markdown|txt))?$/i;

  const dirCache = new Map();
  const fileCache = new Map();
  const readmeCache = new Map();

  async function fetchDirectory(repoFullName, path) {
    const key = `${repoFullName}:${path}`;
    if (dirCache.has(key)) return dirCache.get(key);
    const encoded = window.GHUtils.encodePathSegments(path);
    const url = encoded
      ? `https://api.github.com/repos/${repoFullName}/contents/${encoded}`
      : `https://api.github.com/repos/${repoFullName}/contents`;

    const { data } = await window.GHUtils.fetchJson(url);
    const items = Array.isArray(data) ? data : [data];
    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    dirCache.set(key, items);
    return items;
  }

  async function fetchFileData(repoFullName, branch, path) {
    const key = `${repoFullName}:${path}`;
    if (fileCache.has(key)) return fileCache.get(key);
    const encoded = window.GHUtils.encodePathSegments(path);
    const rawUrl = `https://raw.githubusercontent.com/${repoFullName}/${encodeURIComponent(branch || 'main')}/${encoded}`;
    const name = path.split('/').pop() || path;

    try {
      const { data } = await window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}/contents/${encoded}`);
      fileCache.set(key, data);
      return data;
    } catch (apiErr) {
      if (IMAGE_EXT_RE.test(name)) {
        const imgObj = { name, path, size: 0, download_url: rawUrl };
        fileCache.set(key, imgObj);
        return imgObj;
      }
      const rawRes = await fetch(rawUrl);
      if (!rawRes.ok) throw apiErr;
      const rawText = await rawRes.text();
      const rawObj = {
        name,
        path,
        size: new Blob([rawText]).size,
        download_url: rawUrl,
        _rawText: rawText,
      };
      fileCache.set(key, rawObj);
      return rawObj;
    }
  }

  async function loadFileText(file) {
    if (typeof file._rawText === 'string') return file._rawText;
    if (file.content && file.encoding === 'base64') {
      return window.GHUtils.decodeBase64Utf8(file.content);
    }
    if (file.download_url) {
      const res = await fetch(file.download_url);
      if (res.ok) return await res.text();
    }
    return null;
  }

  async function fetchDirReadme(repoFullName, branch, path, items) {
    const key = `${repoFullName}:${path}`;
    if (readmeCache.has(key)) return readmeCache.get(key);

    const readmeEntry = items.find((item) => item.type === 'file' && README_NAME_RE.test(item.name));
    if (readmeEntry) {
      try {
        const fileData = await fetchFileData(repoFullName, branch, readmeEntry.path);
        const text = await loadFileText(fileData);
        const result = text !== null ? { name: readmeEntry.name, text } : null;
        readmeCache.set(key, result);
        return result;
      } catch (e) {}
    }

    if (path === '') {
      try {
        const { data } = await window.GHUtils.fetchJson(`https://api.github.com/repos/${repoFullName}/readme`);
        const text = await loadFileText(data);
        const result = text !== null ? { name: data.name || 'README.md', text } : null;
        readmeCache.set(key, result);
        return result;
      } catch (e) {
        readmeCache.set(key, null);
        return null;
      }
    }

    readmeCache.set(key, null);
    return null;
  }

  return {
    IMAGE_EXT_RE,
    fetchDirectory,
    fetchFileData,
    loadFileText,
    fetchDirReadme,
  };
})();
