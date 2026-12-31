(function () {
  const SEEN_KEY = "atl_intro_seen_v1";

  function isEmbedUrl(url = "") {
    return /(?:youtube\.com\/watch\?v=|youtu\.be\/|vimeo\.com\/)/i.test(url);
  }

  function toEmbedUrl(url = "") {
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0`;
    const vm = url.match(/vimeo\.com\/(\d+)/);
    if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1`;
    return url;
  }

  function closeIntro() {
    const modal = document.getElementById("introModal");
    if (!modal) return;
    modal.classList.remove("open");
    document.getElementById("introPlayerWrap").innerHTML = "";
    sessionStorage.setItem(SEEN_KEY, "1");
  }

  function playLang(lang, introVideos) {
    const entry = introVideos?.[lang];
    const playerWrap = document.getElementById("introPlayerWrap");
    if (!entry?.enabled || !entry.url) return;
    if (isEmbedUrl(entry.url)) {
      playerWrap.innerHTML = `<iframe src="${toEmbedUrl(entry.url)}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    } else {
      playerWrap.innerHTML = `<video src="${entry.url}" controls autoplay playsinline></video>`;
    }
    playerWrap.classList.remove("hidden");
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

    enBtn.classList.toggle("hidden", !enReady);
    urBtn.classList.toggle("hidden", !urReady);
    playerWrap.innerHTML = "";
    playerWrap.classList.add("hidden");

    enBtn.onclick = () => playLang("en", iv);
    urBtn.onclick = () => playLang("ur", iv);
    document.getElementById("introSkipBtn").onclick = closeIntro;
    document.getElementById("closeIntroModal").onclick = closeIntro;

    modal.classList.add("open");
  }

  window.ATL_INTRO = { maybeShowIntro, closeIntro };
})();