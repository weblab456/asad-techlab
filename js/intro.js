(function () {
  const SEEN_KEY = "atl_intro_seen_v1";

  const escAttr = (v = "") =>
    String(v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function isEmbedUrl(url = "") {
    return /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|vimeo\.com\/)/i.test(url);
  }

  function toEmbedUrl(url = "") {
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]+)/);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0`;
    const vm = url.match(/vimeo\.com\/(\d+)/);
    if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1`;
    return url;
  }

  function closeIntro() {
    const modal = document.getElementById("introModal");
    if (!modal) return;
    modal.classList.remove("open");
    const wrap = document.getElementById("introPlayerWrap");
    if (wrap) wrap.innerHTML = "";
    sessionStorage.setItem(SEEN_KEY, "1");
  }

  function startPlayback(entry, playerWrap) {
    if (!entry?.url || !playerWrap) return;
    if (isEmbedUrl(entry.url)) {
      playerWrap.innerHTML = `<iframe src="${escAttr(toEmbedUrl(entry.url))}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    } else {
      const posterAttr = entry.poster ? ` poster="${escAttr(entry.poster)}"` : "";
      playerWrap.innerHTML = `<video src="${escAttr(entry.url)}"${posterAttr} controls autoplay playsinline></video>`;
    }
    playerWrap.classList.remove("hidden");
  }

  function playLang(lang, introVideos) {
    const entry = introVideos?.[lang];
    const playerWrap = document.getElementById("introPlayerWrap");
    if (!entry?.enabled || !entry.url || !playerWrap) return;

    if (entry.poster && !isEmbedUrl(entry.url)) {
      playerWrap.innerHTML = `
        <button type="button" class="intro-poster-btn" id="introStartPosterBtn" aria-label="Play intro video">
          <img src="${escAttr(entry.poster)}" alt="Intro thumbnail" />
          <span class="intro-play-badge"><i class="fa-solid fa-circle-play"></i></span>
        </button>`;
      playerWrap.classList.remove("hidden");
      const btn = document.getElementById("introStartPosterBtn");
      if (btn) btn.onclick = () => startPlayback(entry, playerWrap);
      return;
    }

    startPlayback(entry, playerWrap);
  }

  function maybeShowIntro(state, force = false) {
    const iv = state?.introVideos || {};
    const enReady = Boolean(iv.en?.enabled && iv.en?.url);
    const urReady = Boolean(iv.ur?.enabled && iv.ur?.url);
    if (!enReady && !urReady) return;
    if (!force && sessionStorage.getItem(SEEN_KEY) === "1") return;

    const modal = document.getElementById("introModal");
    const enBtn = document.getElementById("introEnBtn");
    const urBtn = document.getElementById("introUrBtn");
    const playerWrap = document.getElementById("introPlayerWrap");
    if (!modal || !enBtn || !urBtn || !playerWrap) return;

    enBtn.classList.toggle("hidden", !enReady);
    urBtn.classList.toggle("hidden", !urReady);
    playerWrap.innerHTML = "";
    playerWrap.classList.add("hidden");

    enBtn.onclick = () => playLang("en", iv);
    urBtn.onclick = () => playLang("ur", iv);
    document.getElementById("introSkipBtn")?.addEventListener("click", closeIntro);
    document.getElementById("closeIntroModal")?.addEventListener("click", closeIntro);
    modal.onclick = (e) => {
      if (e.target === modal) closeIntro();
    };
    document.onkeydown = (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) closeIntro();
    };

    modal.classList.add("open");
  }

  window.ATL_INTRO = { maybeShowIntro, closeIntro };
})();