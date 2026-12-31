(function () {
  const esc = (v = "") =>
    String(v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const state = {
    data: structuredClone(window.ATL_DB.DEFAULT_STATE),
    adminUser: null,
    activeSrvCat: "All",
    activePrjCat: "All",
    activeDlCat: "All",
    activeReviewFilter: "all"
  };

  function notify(msg, type = "ok") {
    const box = document.getElementById("toastContainer");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    const icon = type === "err" ? "fa-circle-exclamation" : "fa-circle-check";
    el.innerHTML = `<i class="fa-solid ${icon}"></i><span>${esc(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(14px)";
      el.style.transition = "0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function pulseButton(btn, mode, text) {
    if (!btn) return;
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.classList.remove("btn-saving", "btn-saved", "btn-error");
    if (mode === "saving") {
      btn.classList.add("btn-saving");
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${esc(text || "Saving...")}`;
    } else if (mode === "saved") {
      btn.classList.add("btn-saved");
      btn.innerHTML = `<i class="fa-solid fa-check"></i> ${esc(text || "Saved & Published")}`;
      setTimeout(() => {
        btn.classList.remove("btn-saved");
        if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      }, 2200);
    } else if (mode === "error") {
      btn.classList.add("btn-error");
      btn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${esc(text || "Failed")}`;
      setTimeout(() => {
        btn.classList.remove("btn-error");
        if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      }, 2400);
    } else {
      if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
    }
  }

  function normalizeWhatsApp(val = "", text = "Hello, I want to discuss a project.") {
    const clean = (val || "").trim();
    const q = `?text=${encodeURIComponent(text)}`;
    if (!clean) return `https://wa.me/${q}`;
    if (clean.startsWith("http")) return clean + (clean.includes("?") ? "&" : "?") + `text=${encodeURIComponent(text)}`;
    return `https://wa.me/${clean.replace(/[^\d]/g, "")}${q}`;
  }

  function mailHref(subject = "Inquiry — asad.techlab", body = "") {
    const addr = (state.data.socials?.email?.url || "asad.techlab7@gmail.com").trim();
    return `mailto:${addr}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function starsHTML(rating = 5) {
    const r = Math.max(1, Math.min(5, Number(rating) || 5));
    return Array.from({ length: 5 }, (_, i) =>
      `<i class="${i < r ? "fa-solid" : "fa-regular"} fa-star"></i>`
    ).join("");
  }

  function observeReveals() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    document.querySelectorAll(".view.active .reveal").forEach((el) => io.observe(el));
  }

  function showView(name) {
    if (name === "admin" && !state.adminUser) {
      document.getElementById("loginModal").classList.add("open");
      return;
    }
    const v = document.getElementById(`view-${name}`);
    if (!v) return;
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("active"));
    v.classList.add("active");
    document.querySelectorAll(".nav-link").forEach((a) => a.classList.toggle("active", a.dataset.view === name));
    document.getElementById("mainNav").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(null, "", `#${name}`);
    if (name === "admin" && window.ATL_ADMIN) window.ATL_ADMIN.render();
    observeReveals();
  }

  function toggleFab(forceOpen) {
    const m = document.getElementById("fabMenu");
    if (!m) return;
    if (typeof forceOpen === "boolean") m.classList.toggle("hidden", !forceOpen);
    else m.classList.toggle("hidden");
  }

  function renderChips(id, cats, active, onSel) {
    const box = document.getElementById(id);
    if (!box) return;
    box.innerHTML = ["All", ...(cats || [])]
      .map((c) => `<button type="button" class="chip ${c === active ? "active" : ""}" data-v="${esc(c)}">${esc(c)}</button>`)
      .join("");
    box.querySelectorAll(".chip").forEach((b) => (b.onclick = () => onSel(b.dataset.v)));
  }

  function serviceButtonsHTML(s) {
    const btns = [];
    if (state.data.socials.fiverr?.enabled && s.fiverrUrl) {
      btns.push(`<a href="${esc(s.fiverrUrl)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="flex:1;">Fiverr <i class="fa-solid fa-arrow-up-right-from-square"></i></a>`);
    }
    if (state.data.socials.upwork?.enabled && s.upworkUrl) {
      btns.push(`<a href="${esc(s.upworkUrl)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="flex:1;">Upwork <i class="fa-solid fa-arrow-up-right-from-square"></i></a>`);
    }
    if (!btns.length) {
      btns.push(`<button type="button" class="btn btn-primary btn-sm full" data-view="contact">Request Service</button>`);
    }
    return `<div class="card-actions">${btns.join("")}</div>`;
  }

  function toggleCustomServiceField() {
    const sel = document.getElementById("cfService");
    const wrap = document.getElementById("cfCustomSrvWrap");
    if (!sel || !wrap) return;
    wrap.classList.toggle("hidden", sel.value !== "__custom__");
  }

  function toggleReviewDownloadField() {
    const typeSel = document.getElementById("rvTargetType");
    const srvWrap = document.getElementById("rvServiceSelectWrap");
    const dlWrap = document.getElementById("rvDownloadSelectWrap");
    const custWrap = document.getElementById("rvCustomTargetWrap");
    if (!typeSel) return;
    const v = typeSel.value;
    if (srvWrap) srvWrap.classList.toggle("hidden", v !== "general");
    if (dlWrap) dlWrap.classList.toggle("hidden", v !== "download");
    if (custWrap) custWrap.classList.toggle("hidden", v !== "custom");
  }

  function reviewCardHTML(r, downloads = []) {
    const dl = r.downloadId ? downloads.find((x) => String(x.id) === String(r.downloadId)) : null;
    const targetLabel =
      r.targetType === "download"
        ? `Lab Download${dl ? `: ${dl.title}` : ""}`
        : "Service / System";
    const initial = (r.clientName || "C").charAt(0).toUpperCase();
    const avatar = r.avatarUrl
      ? `<img src="${esc(r.avatarUrl)}" alt="${esc(r.clientName)}" class="review-avatar" />`
      : `<div class="review-avatar" style="display:grid;place-items:center;font-weight:700;color:var(--cyan);">${esc(initial)}</div>`;

    return `
      <article class="card review-card reveal">
        <div class="review-top">
          ${avatar}
          <div style="min-width:0;">
            <h3 style="margin:0;font-size:1rem;">${esc(r.clientName)}</h3>
            <small style="color:var(--muted);">${esc(r.roleOrCompany || "Verified Client")}</small>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="review-stars">${starsHTML(r.rating)}</span>
          <span class="review-target">${esc(targetLabel)}</span>
        </div>
        <p style="margin:0;">${esc(r.comment)}</p>
      </article>`;
  }

  function openDownloadReviews(dlId) {
    const dl = state.data.downloads.find((x) => String(x.id) === String(dlId));
    if (!dl) return;
    const approved = (state.data.reviews || []).filter(
      (r) => r.isApproved !== false && r.targetType === "download" && String(r.downloadId) === String(dlId)
    );
    const body = approved.length
      ? `<div class="form-stack">${approved.map((r) => reviewCardHTML(r, state.data.downloads)).join("")}</div>`
      : `<p style="color:var(--muted);margin-bottom:14px;">No approved reviews for this product yet.</p>`;

    document.getElementById("detailModalBody").innerHTML = `
      <span class="pill">Lab Download Reviews</span>
      <h2 style="margin:10px 0 14px;">${esc(dl.title)}</h2>
      ${body}
      <div class="card-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-primary btn-sm" id="modalWriteReviewBtn">Write a Review for this Product</button>
      </div>`;
    document.getElementById("modalWriteReviewBtn").onclick = () => {
      document.getElementById("detailModal").classList.remove("open");
      showView("reviews");
      const tSel = document.getElementById("rvTargetType");
      const dSel = document.getElementById("rvDownloadId");
      if (tSel) {
        tSel.value = "download";
        toggleReviewDownloadField();
      }
      if (dSel) dSel.value = dl.id;
    };
    document.getElementById("detailModal").classList.add("open");
  }

  function renderReviews() {
    const d = state.data;
    const enabled = d.reviewsEnabled !== false;
    const navLink = document.getElementById("navReviewsLink");
    if (navLink) navLink.classList.toggle("hidden", !enabled);

    const homeBand = document.getElementById("homeReviewsBand");
    const approved = (d.reviews || []).filter((r) => r.isApproved !== false);

    if (homeBand) {
      homeBand.classList.toggle("hidden", !enabled || approved.length === 0);
      const homeGrid = document.getElementById("homeReviewsGrid");
      if (homeGrid) homeGrid.innerHTML = approved.slice(0, 3).map((r) => reviewCardHTML(r, d.downloads)).join("");
    }

    const badge = document.getElementById("reviewsSummaryBadge");
    if (badge) {
      if (!approved.length) {
        badge.innerHTML = `<i class="fa-regular fa-star" style="color:#fbbf24;"></i> <span>No reviews yet</span>`;
      } else {
        const avg = (approved.reduce((acc, x) => acc + (Number(x.rating) || 5), 0) / approved.length).toFixed(1);
        badge.innerHTML = `<span class="review-stars">${starsHTML(Math.round(Number(avg)))}</span> <strong>${avg}</strong> <span style="color:var(--muted);">(${approved.length} reviews)</span>`;
      }
    }

    const filterBox = document.getElementById("reviewFilters");
    if (filterBox) {
      filterBox.querySelectorAll(".filter-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.rf === state.activeReviewFilter);
        b.onclick = () => {
          state.activeReviewFilter = b.dataset.rf;
          renderReviews();
          observeReveals();
        };
      });
    }

    const list =
      state.activeReviewFilter === "all"
        ? approved
        : approved.filter((r) => (r.targetType || "general") === state.activeReviewFilter);

    const grid = document.getElementById("reviewsGrid");
    if (grid) {
      grid.innerHTML = list.length
        ? list.map((r) => reviewCardHTML(r, d.downloads)).join("")
        : `<div class="panel" style="grid-column:1/-1;text-align:center;"><p style="color:var(--muted);">No reviews in this category yet.</p></div>`;
    }

    const closedMsg = document.getElementById("reviewFormClosedMsg");
    const formWrap = document.getElementById("reviewFormWrap");
    if (closedMsg && formWrap) {
      closedMsg.classList.toggle("hidden", enabled);
      formWrap.classList.toggle("hidden", !enabled);
    }

    const srvSelect = document.getElementById("rvServiceName");
    if (srvSelect) {
      const sOpts = [
        ...(d.services || []).map((s) => `<option value="${esc(s.title)}">${esc(s.title)}</option>`),
        ...(d.categories?.services || []).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`),
        `<option value="General Experience">General Experience</option>`
      ];
      srvSelect.innerHTML = sOpts.join("");
    }

    const dlSelect = document.getElementById("rvDownloadId");
    if (dlSelect) {
      dlSelect.innerHTML = (d.downloads || []).length
        ? d.downloads.map((dl) => `<option value="${esc(dl.id)}">${esc(dl.title)} (v${esc(dl.version || "1.0")})</option>`).join("")
        : `<option value="">No lab downloads available</option>`;
    }
    toggleReviewDownloadField();
  }

  function renderPublic() {
    const d = state.data;

    Object.entries(d.backgrounds || {}).forEach(([page, url]) => {
      const el = document.getElementById(`view-${page}`);
      if (el && url) el.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
    });

    document.getElementById("heroPill").textContent = d.home.pill;
    const parts = (d.home.title || "").split(",");
    document.getElementById("heroTitle").innerHTML =
      parts.length > 1 ? `${esc(parts[0])}, <span>${esc(parts.slice(1).join(","))}</span>` : esc(d.home.title);
    document.getElementById("heroDesc").textContent = d.home.desc;

    const deck = document.getElementById("heroDeckBox");
    if (d.home.deckVideo) {
      const yt = d.home.deckVideo.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/);
      deck.innerHTML = yt
        ? `<iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&loop=1&playlist=${yt[1]}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`
        : `<video src="${esc(d.home.deckVideo)}" autoplay muted loop playsinline></video>`;
    } else {
      deck.innerHTML = `<img src="${esc(d.home.deckImage)}" alt="asad.techlab visual" />`;
    }

    const waLink = normalizeWhatsApp(d.socials.whatsapp?.url || "");
    const mailLink = mailHref();

    const markets = [];
    if (d.socials.fiverr?.enabled) markets.push(`<a href="${esc(d.socials.fiverr.url)}" target="_blank" rel="noopener"><i class="fa-solid fa-briefcase"></i> Fiverr</a>`);
    if (d.socials.upwork?.enabled) markets.push(`<a href="${esc(d.socials.upwork.url)}" target="_blank" rel="noopener"><i class="fa-solid fa-globe"></i> Upwork</a>`);
    if (d.socials.email?.enabled) markets.push(`<a href="${esc(mailLink)}"><i class="fa-solid fa-envelope"></i> ${esc(d.socials.email.url)}</a>`);
    document.getElementById("heroMarketLinks").innerHTML = markets.join("");

    const srvCard = (s) => `
      <article class="card reveal">
        ${s.image ? `<img src="${esc(s.image)}" alt="${esc(s.title)}" class="card-thumb" />` : ""}
        <span class="pill">${esc(s.category)}</span>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.desc)}</p>
        ${serviceButtonsHTML(s)}
      </article>`;
    document.getElementById("homeServicesGrid").innerHTML = d.services.slice(0, 3).map(srvCard).join("");
    renderChips("serviceFilters", d.categories.services, state.activeSrvCat, (v) => { state.activeSrvCat = v; renderPublic(); });
    document.getElementById("servicesGrid").innerHTML =
      (state.activeSrvCat === "All" ? d.services : d.services.filter((x) => x.category === state.activeSrvCat)).map(srvCard).join("");

    const prjCard = (p) => `
      <article class="card reveal">
        ${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" class="card-thumb" />` : ""}
        <span class="pill">${esc(p.category)}</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.desc)}</p>
        <button type="button" class="btn btn-ghost btn-sm full" data-open-project="${esc(p.id)}">${p.videoUrl ? "Watch Demo & Case Study" : "View Case Study"}</button>
      </article>`;
    document.getElementById("homeProjectsGrid").innerHTML = d.projects.slice(0, 3).map(prjCard).join("");
    renderChips("projectFilters", d.categories.projects, state.activePrjCat, (v) => { state.activePrjCat = v; renderPublic(); });
    document.getElementById("projectsGrid").innerHTML =
      (state.activePrjCat === "All" ? d.projects : d.projects.filter((x) => x.category === state.activePrjCat)).map(prjCard).join("");

    renderChips("downloadFilters", d.categories.downloads, state.activeDlCat, (v) => { state.activeDlCat = v; renderPublic(); });
    const reviewsOn = d.reviewsEnabled !== false;
    document.getElementById("downloadsGrid").innerHTML =
      (state.activeDlCat === "All" ? d.downloads : d.downloads.filter((x) => x.category === state.activeDlCat))
        .map((dl) => {
          const href = dl.url ? `href="${esc(dl.url)}" target="_blank" rel="noopener"` : `href="#downloads"`;
          const count = (d.reviews || []).filter(
            (r) => r.isApproved !== false && r.targetType === "download" && String(r.downloadId) === String(dl.id)
          ).length;
          return `
            <article class="card reveal">
              ${dl.image ? `<img src="${esc(dl.image)}" alt="${esc(dl.title)}" class="card-thumb" />` : ""}
              <div style="display:flex;justify-content:space-between;align-items:center;"><span class="pill">${esc(dl.category)}</span><small style="color:var(--muted);">v${esc(dl.version || "1.0")}</small></div>
              <h3>${esc(dl.title)}</h3>
              <p>${esc(dl.desc)}</p>
              <div class="card-actions">
                <a ${href} class="btn btn-primary btn-sm" style="flex:1;">Download ${dl.fileName ? esc(dl.fileName) : ""} <i class="fa-solid fa-download"></i></a>
                ${reviewsOn ? `<button type="button" class="btn btn-ghost btn-sm" data-open-dl-reviews="${esc(dl.id)}"><i class="fa-regular fa-star"></i> (${count})</button>` : ""}
              </div>
            </article>`;
        })
        .join("");

    document.getElementById("aboutImg").src = d.about.photo || window.ATL_DB.DEFAULT_BG;
    document.getElementById("aboutName").textContent = d.about.name;
    document.getElementById("aboutRole").textContent = d.about.role;
    document.getElementById("aboutBio").textContent = d.about.bio;
    document.getElementById("aboutSkillsGrid").innerHTML = (d.about.skills || [])
      .map((sk) => `<div class="card" style="padding:14px;"><h4>${esc(sk.title)}</h4><p style="margin:6px 0 0;font-size:0.84rem;">${esc(sk.desc)}</p></div>`)
      .join("");
    document.getElementById("faqGrid").innerHTML = (d.faqs || [])
      .map((f) => `<div class="toggle-row" style="flex-direction:column;align-items:flex-start;"><strong>${esc(f.q)}</strong><span style="color:var(--muted);font-size:0.88rem;">${esc(f.a)}</span></div>`)
      .join("");

    renderReviews();

    const customUrl = (d.automation.customFormUrl || "").trim();
    const nativeWrap = document.getElementById("nativeFormWrap");
    const embedWrap = document.getElementById("customEmbedWrap");
    if (customUrl) {
      nativeWrap.classList.add("hidden");
      embedWrap.classList.remove("hidden");
      document.getElementById("customEmbedFrame").src = customUrl;
    } else {
      nativeWrap.classList.remove("hidden");
      embedWrap.classList.add("hidden");
    }

    const opts = [
      ...d.services.map((s) => `<option value="${esc(s.title)}">${esc(s.title)} (${esc(s.category)})</option>`),
      ...(d.categories.services || []).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`),
      `<option value="__custom__">Custom Service (Write Your Own)</option>`
    ];
    document.getElementById("cfService").innerHTML = opts.join("");
    toggleCustomServiceField();

    const channels = [
      ...Object.entries(d.socials || {})
        .filter(([, s]) => s.enabled)
        .map(([k, s]) => ({
          key: k,
          label: s.label,
          icon: s.icon,
          href: k === "email" ? mailLink : k === "whatsapp" ? waLink : s.url,
          display: k === "email" ? s.url : "Open",
          external: k !== "email"
        })),
      ...(d.customSocials || [])
        .filter((c) => c.enabled !== false && c.url)
        .map((c) => ({
          key: c.id,
          label: c.label,
          icon: c.icon || "fa-solid fa-link",
          href: c.url,
          display: "Open",
          external: true
        }))
    ];

    const direct = [], icons = [], footerLinks = [], fabItems = [];
    channels.forEach((ch) => {
      if (["email", "whatsapp", "fiverr", "upwork"].includes(ch.key)) {
        direct.push(`<a href="${esc(ch.href)}" ${ch.external ? 'target="_blank" rel="noopener"' : ""} class="toggle-row"><span><i class="${esc(ch.icon)}" style="color:var(--cyan);width:20px;"></i> <strong>${esc(ch.label)}</strong></span><small style="color:var(--muted);">${esc(ch.display)}</small></a>`);
      }
      icons.push(`<a href="${esc(ch.href)}" ${ch.external ? 'target="_blank" rel="noopener"' : ""} title="${esc(ch.label)}" aria-label="${esc(ch.label)}"><i class="${esc(ch.icon)}"></i></a>`);
      footerLinks.push(`<a href="${esc(ch.href)}" ${ch.external ? 'target="_blank" rel="noopener"' : ""}>${esc(ch.label)}</a>`);
      if (["whatsapp", "email"].includes(ch.key)) {
        fabItems.push(`<a href="${esc(ch.href)}" ${ch.external ? 'target="_blank" rel="noopener"' : ""} class="fab-item"><i class="${esc(ch.icon)}" style="color:var(--cyan);"></i> ${esc(ch.label)}</a>`);
      }
    });

    document.getElementById("contactDirectCards").innerHTML = direct.join("") || `<p style="color:var(--muted);">No direct channels enabled.</p>`;
    document.getElementById("contactSocialIcons").innerHTML = icons.join("");
    document.getElementById("footerDynamicLinks").innerHTML = footerLinks.join("");
    document.getElementById("fabMenu").innerHTML = fabItems.join("") || `<button type="button" class="fab-item" data-view="contact">Open Contact Us</button>`;

    document.querySelectorAll("[data-open-project]").forEach((btn) => {
      btn.onclick = () => openProject(btn.dataset.openProject);
    });
    document.querySelectorAll("[data-open-dl-reviews]").forEach((btn) => {
      btn.onclick = () => openDownloadReviews(btn.dataset.openDlReviews);
    });
    document.querySelectorAll("[data-view]").forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        toggleFab(false);
        showView(el.dataset.view);
      };
    });

    observeReveals();
  }

  function openProject(id) {
    const p = state.data.projects.find((x) => x.id === id);
    if (!p) return;
    const yt = (p.videoUrl || "").match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]+)/);
    const media = yt
      ? `<div class="project-video-wrap" style="margin-bottom:14px;">
           <iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px;display:block;"></iframe>
         </div>`
      : p.videoUrl
      ? `<div class="project-video-wrap" style="margin-bottom:14px;">
           <video id="prjModalVideo" src="${esc(p.videoUrl)}" controls autoplay playsinline preload="metadata" style="width:100%;max-height:72vh;border-radius:12px;background:#040b18;display:block;"></video>
           <div class="card-actions" style="margin-top:8px;">
             <button type="button" class="btn btn-ghost btn-sm" id="prjFullscreenBtn"><i class="fa-solid fa-expand"></i> Fullscreen</button>
           </div>
         </div>`
      : p.image
      ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" style="width:100%;max-height:360px;object-fit:cover;border-radius:12px;margin-bottom:14px;display:block;" />`
      : "";
    document.getElementById("detailModalBody").innerHTML = `
      <span class="pill">${esc(p.category)}</span>
      <h2 style="margin:10px 0 12px;">${esc(p.title)}</h2>
      ${media}
      <div class="form-stack" style="margin-bottom:16px;">
        <div class="panel" style="padding:14px;"><strong>Problem:</strong> ${esc(p.problem)}</div>
        <div class="panel" style="padding:14px;"><strong>Solution:</strong> ${esc(p.solution)}</div>
      </div>
      <button type="button" class="btn btn-primary" id="modalReqBtn">Request Similar System</button>`;
    const vidEl = document.getElementById("prjModalVideo");
    const fsBtn = document.getElementById("prjFullscreenBtn");
    if (vidEl && fsBtn) {
      fsBtn.onclick = () => {
        const reqFs = vidEl.requestFullscreen || vidEl.webkitRequestFullscreen || vidEl.msRequestFullscreen;
        if (reqFs) reqFs.call(vidEl).catch(() => {});
      };
    }
    document.getElementById("modalReqBtn").onclick = () => {
      if (vidEl) vidEl.pause();
      document.getElementById("detailModal").classList.remove("open");
      showView("contact");
    };
    document.getElementById("detailModal").classList.add("open");
  }

  async function refreshAll() {
    state.data = await window.ATL_DB.loadPublicData();
    state.adminUser = await window.ATL_DB.getSessionUser();
    renderPublic();
    if (document.getElementById("view-admin").classList.contains("active") && state.adminUser && window.ATL_ADMIN) {
      await window.ATL_ADMIN.render();
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("yearNow").textContent = new Date().getFullYear();

    await refreshAll();
    window.ATL_INTRO.maybeShowIntro(state.data, false);

    document.getElementById("cfService").addEventListener("change", toggleCustomServiceField);
    document.getElementById("rvTargetType")?.addEventListener("change", toggleReviewDownloadField);

    // Star picker with live label for public reviews
    const picker = document.getElementById("rvStarPicker");
    const ratingLabels = {
      1: "Poor (1/5)",
      2: "Fair (2/5)",
      3: "Good (3/5)",
      4: "Very Good (4/5)",
      5: "Excellent (5/5)"
    };
    if (picker) {
      const btns = Array.from(picker.querySelectorAll(".star-btn"));
      const input = document.getElementById("rvRating");
      const lbl = document.getElementById("rvRatingLabel");
      const paint = (val) => {
        btns.forEach((b) => b.classList.toggle("active", Number(b.dataset.val) <= val));
        if (lbl) lbl.textContent = ratingLabels[val] || "";
      };
      btns.forEach((b) => {
        b.onclick = () => {
          const val = Number(b.dataset.val) || 5;
          if (input) input.value = String(val);
          paint(val);
        };
      });
    }

    // Optional Drag & Drop photo/screenshot on review form
    let rvAvatarFile = null;
    const dzRv = document.getElementById("dzReviewAvatar");
    const inpRv = document.getElementById("rvAvatarFile");
    const lblRv = document.getElementById("lblReviewAvatar");
    if (dzRv && inpRv) {
      ["dragenter", "dragover"].forEach((ev) => dzRv.addEventListener(ev, (e) => { e.preventDefault(); dzRv.classList.add("drag"); }));
      ["dragleave", "drop"].forEach((ev) => dzRv.addEventListener(ev, (e) => { e.preventDefault(); dzRv.classList.remove("drag"); }));
      dzRv.addEventListener("drop", (e) => {
        const f = e.dataTransfer?.files?.[0];
        if (f) { rvAvatarFile = f; if (lblRv) lblRv.textContent = `Selected: ${f.name}`; }
      });
      inpRv.addEventListener("change", () => {
        const f = inpRv.files?.[0];
        if (f) { rvAvatarFile = f; if (lblRv) lblRv.textContent = `Selected: ${f.name}`; }
      });
    }

    document.getElementById("menuBtn").onclick = () => document.getElementById("mainNav").classList.toggle("open");
    document.getElementById("fabBtn").onclick = () => toggleFab();

    const closeDetail = () => {
      const vid = document.getElementById("prjModalVideo");
      if (vid) vid.pause();
      document.getElementById("detailModal")?.classList.remove("open");
    };
    document.getElementById("closeDetailModal")?.addEventListener("click", closeDetail);
    document.getElementById("detailModal")?.addEventListener("click", (e) => {
      if (e.target.id === "detailModal") closeDetail();
    });
    document.getElementById("closeLoginModal")?.addEventListener("click", () => {
      document.getElementById("loginModal")?.classList.remove("open");
    });

    // Triple-click on footer copyright opens Supabase Auth Admin login
    let clicks = 0, timer = null;
    document.getElementById("footerAdminTrigger").addEventListener("click", () => {
      clicks++;
      clearTimeout(timer);
      timer = setTimeout(() => { clicks = 0; }, 650);
      if (clicks >= 3) {
        clicks = 0;
        if (state.adminUser) showView("admin");
        else document.getElementById("loginModal").classList.add("open");
      }
    });

    document.getElementById("loginForm").onsubmit = async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("loginErr");
      errEl.textContent = "";
      try {
        const email = document.getElementById("loginEmail").value.trim();
        const pass = document.getElementById("loginPass").value;
        state.adminUser = await window.ATL_DB.signInAdmin(email, pass);
        document.getElementById("loginModal").classList.remove("open");
        e.target.reset();
        notify("Signed in as Admin", "ok");
        showView("admin");
      } catch (err) {
        errEl.textContent = err.message || "Sign in failed.";
      }
    };

    document.getElementById("logoutBtn").onclick = async () => {
      await window.ATL_DB.signOutAdmin();
      state.adminUser = null;
      notify("Signed out", "ok");
      showView("home");
    };

    document.getElementById("contactForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("cfSubmitBtn");
      const statusEl = document.getElementById("cfStatus");
      statusEl.className = "status-msg";
      const chosenService =
        cfService.value === "__custom__" ? (cfCustomSrv.value.trim() || "Custom Service") : cfService.value;
      const rec = {
        name: cfName.value.trim(),
        email: cfEmail.value.trim(),
        country: cfCountry.value.trim(),
        phone: cfPhone.value.trim(),
        service: chosenService,
        budget: cfBudget.value.trim(),
        msg: cfMsg.value.trim()
      };
      pulseButton(btn, "saving", "Sending...");
      try {
        await window.ATL_DB.submitLead(rec);
        const hooks = [state.data.automation.makeWebhook, state.data.automation.sheetWebhook].filter(Boolean);
        for (const h of hooks) {
          try {
            await fetch(h, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) });
          } catch {}
        }
        statusEl.textContent = "Inquiry submitted and saved.";
        statusEl.classList.add("ok");
        pulseButton(btn, "saved", "Sent");
        notify("Inquiry submitted successfully", "ok");
        if (state.data.automation.openMailDraft) {
          window.location.href = mailHref(
            `Lead: ${rec.name} (${rec.service})`,
            `Name: ${rec.name}\nEmail: ${rec.email}\nCountry: ${rec.country}\nPhone: ${rec.phone || "N/A"}\nService: ${rec.service}\nBudget: ${rec.budget || "N/A"}\n\n${rec.msg}`
          );
        }
        e.target.reset();
        toggleCustomServiceField();
      } catch (err) {
        statusEl.textContent = err.message || "Could not submit inquiry.";
        statusEl.classList.add("err");
        pulseButton(btn, "error", "Failed");
        notify(err.message || "Could not submit inquiry", "err");
      }
    };

    document.getElementById("publicReviewForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("rvSubmitBtn");
      const statusEl = document.getElementById("rvStatus");
      statusEl.className = "status-msg";
      const targetType = document.getElementById("rvTargetType").value;
      const downloadId = targetType === "download" ? document.getElementById("rvDownloadId").value : "";
      const roleRaw = document.getElementById("rvRole").value.trim();
      const extraTag =
        targetType === "general"
          ? (document.getElementById("rvServiceName")?.value || "").trim()
          : targetType === "custom"
          ? (document.getElementById("rvCustomTarget")?.value || "").trim()
          : "";

      pulseButton(btn, "saving", "Publishing...");
      try {
        if (!window.ATL_DB.client) throw new Error("Database client not ready.");
        let avatar_url = "";
        if (rvAvatarFile) {
          avatar_url = (await window.ATL_DB.uploadToBucket("media", rvAvatarFile, "reviews")).publicUrl;
        }
        const payload = {
          client_name: document.getElementById("rvName").value.trim(),
          role_or_company: extraTag ? (roleRaw ? `${roleRaw} • ${extraTag}` : extraTag) : roleRaw,
          rating: Number(document.getElementById("rvRating").value) || 5,
          comment: document.getElementById("rvComment").value.trim(),
          avatar_url,
          target_type: targetType === "download" ? "download" : "general",
          download_id: downloadId,
          is_approved: false
        };
        const { error } = await window.ATL_DB.client.from("reviews").insert(payload);
        if (error) throw error;
        statusEl.textContent = "Thank you! Your review has been received and will appear shortly.";
        statusEl.classList.add("ok");
        pulseButton(btn, "saved", "Received");
        notify("Thank you! Your review has been received.", "ok");
        e.target.reset();
        rvAvatarFile = null;
        if (lblRv) lblRv.textContent = "Optional: Drag & drop photo or screenshot";
        document.getElementById("rvRating").value = "5";
        document.querySelectorAll("#rvStarPicker .star-btn").forEach((b) => b.classList.add("active"));
        const lbl = document.getElementById("rvRatingLabel");
        if (lbl) lbl.textContent = "Excellent (5/5)";
        toggleReviewDownloadField();
      } catch (err) {
        statusEl.textContent = err.message || "Could not submit review.";
        statusEl.classList.add("err");
        pulseButton(btn, "error", "Failed");
        notify(err.message || "Could not submit review", "err");
      }
    });
  });

  window.ATL_APP = { esc, state, notify, pulseButton, refreshAll, showView };
})();