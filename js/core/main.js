(function () {
  function animate(timeMs) {
    if (window.SmoothScroll) window.SmoothScroll.update(timeMs);
    if (window.DitherBg) window.DitherBg.render(timeMs);
    if (window.SnowEngine) window.SnowEngine.update(timeMs);
    requestAnimationFrame(animate);
  }

  window.addEventListener('mousemove', (e) => {
    if (window.DitherBg) {
      window.DitherBg.setMouseTarget(
        e.clientX / window.innerWidth,
        e.clientY / window.innerHeight
      );
    }
  });

  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    document.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });
  }

  window.addEventListener('resize', () => {
    if (window.DitherBg) window.DitherBg.resize();
    if (window.SmoothScroll) window.SmoothScroll.resize();
    if (window.SnowEngine) window.SnowEngine.resize();
  });

  let started = false;
  function startApp() {
    if (started) return;
    started = true;
    if (window.SmoothScroll) window.SmoothScroll.init();
    if (window.AboutSection) window.AboutSection.init();
    if (window.PatPat) window.PatPat.init();
    if (window.ProjectsPage) window.ProjectsPage.init();
    if (window.RepoPage) window.RepoPage.init();
    if (window.GitHubProfilePage) window.GitHubProfilePage.init();
    if (window.ReleasesPage) window.ReleasesPage.init();
    if (window.DitherBg) {
      window.DitherBg.init();
      window.DitherBg.resize();
    }
    if (window.SnowEngine) window.SnowEngine.init();
    requestAnimationFrame(animate);
  }

  if (document.readyState === 'complete') {
    startApp();
  } else {
    window.addEventListener('load', startApp);
  }
})();
