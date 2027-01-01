(function () {
  const esc = (v = "") => window.ATL_APP.esc(v);
  const notify = (msg, type = "ok") => window.ATL_APP.notify && window.ATL_APP.notify(msg, type);
  const pulse = (btn, mode, text) => window.ATL_APP.pulseButton && window.ATL_APP.pulseButton(btn, mode, text);
  let curMod = "overview";
  let navBound = false;

  function bindDropzone(zoneId, inputId, labelId, onFile, previewImgId) {
    const z = document.getElementById(zoneId);
    const inp = document.getElementById(inputId);
    if (!z || !inp) return;
    const handleFile = (f) => {
      if (!f) return;
      if (labelId) {
        const lbl = document.getElementById(labelId);
        if (lbl) lbl.textContent = `Selected: ${f.name}`;
      }
      if (previewImgId && f.type && f.type.startsWith("image/")) {
        const r = new FileReader();
        r.onload = () => {
          const img = document.getElementById(previewImgId);
          if (img) {
            img.src = String(r.result || "");
            img.classList.remove("hidden");
          }
        };
        r.readAsDataURL(f);
      }
      onFile(f);
    };
    ["dragenter", "dragover"].forEach((ev) => z.addEventListener(ev, (e) => { e.preventDefault(); z.classList.add("drag"); }));
    ["dragleave", "drop"].forEach((ev) => z.addEventListener(ev, (e) => { e.preventDefault(); z.classList.remove("drag"); }));
    z.addEventListener("drop", (e) => handleFile(e.dataTransfer?.files?.[0]));
    inp.addEventListener("change", () => handleFile(inp.files?.[0]));
  }

  function setStatus(id, msg, type = "ok") {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = `status-msg ${type}`;
    el.textContent = msg;
  }

  function bindSidebarNav() {
    if (navBound) return;
    const btns = document.querySelectorAll(".adm-btn[data-mod]");
    if (!btns.length) return;
    btns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const mod = btn.dataset.mod;
        if (mod) render(mod);
      });
    });
    navBound = true;
  }

  function bindRowDeletes(modName) {
    const client = window.ATL_DB.client;
    document.querySelectorAll("[data-del]").forEach((btn) => {
      btn.onclick = async () => {
        const [tbl, id] = btn.dataset.del.split(":");
        if (!confirm("Delete this item permanently?")) return;
        pulse(btn, "saving", "...");
        try {
          const { error } = await client.from(tbl).delete().eq("id", id);
          if (error) throw error;
          await window.ATL_DB.writeLog(`Deleted from ${tbl}`);
          await window.ATL_APP.refreshAll();
          notify("Deleted successfully", "ok");
          render(modName);
        } catch (err) {
          pulse(btn, "error", "Failed");
          notify(err.message || "Delete failed", "err");
        }
      };
    });
  }

  function parseGalleryInput(raw = "") {
    return String(raw || "")
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean)
      .map((url) => ({ type: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "image", url }));
  }

  function getLocalAnalytics() {
    try {
      return JSON.parse(localStorage.getItem("atl_local_analytics_v1") || "[]");
    } catch {
      return [];
    }
  }

  function downloadCSV(filename, rows = []) {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(","),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(",")
      )
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function openEditModal(table, item, modName) {
    const d = window.ATL_APP.state.data;
    const modal = document.getElementById("detailModal");
    const body = document.getElementById("detailModalBody");
    if (!modal || !body || !item) return;

    const cats =
      table === "services"
        ? d.categories.services || []
        : table === "projects"
        ? d.categories.projects || []
        : d.categories.downloads || [];

    const galleryText = Array.isArray(item.gallery)
      ? item.gallery.map((g) => (typeof g === "string" ? g : g?.url || "")).filter(Boolean).join("\n")
      : "";

    body.innerHTML = `
      <span class="pill">Edit ${esc(table)}</span>
      <h2 style="margin:10px 0 14px;">${esc(item.title || "Item")}</h2>
      <form id="fEditItem" class="form-stack">
        <div class="grid-2">
          <label>Title <input id="edTitle" required value="${esc(item.title || "")}" /></label>
          <label>Category <select id="edCat">${cats.map((c) => `<option ${c === item.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        </div>
        ${
          table === "services"
            ? `<div class="grid-3">
                <label>Price (optional) <input id="edPrice" value="${esc(item.price || "")}" /></label>
                <label>Website URL (optional) <input id="edWeb" value="${esc(item.websiteUrl || "")}" /></label>
                <label>Fiverr URL (optional) <input id="edFiv" value="${esc(item.fiverrUrl || "")}" /></label>
              </div>
              <label>Upwork URL (optional) <input id="edUpw" value="${esc(item.upworkUrl || "")}" /></label>`
            : table === "projects"
            ? `<div class="grid-3">
                <label>Budget (optional) <input id="edBudget" value="${esc(item.budget || "")}" /></label>
                <label>Website URL (optional) <input id="edWeb" value="${esc(item.websiteUrl || "")}" /></label>
                <label>Fiverr URL (optional) <input id="edFiv" value="${esc(item.fiverrUrl || "")}" /></label>
              </div>
              <label>Video URL (optional) <input id="edVid" value="${esc(item.videoUrl || "")}" /></label>`
            : `<div class="grid-3">
                <label>Version <input id="edVer" value="${esc(item.version || "1.0")}" /></label>
                <label>Download URL <input id="edUrl" value="${esc(item.url || "")}" /></label>
                <label>Website URL (optional) <input id="edWeb" value="${esc(item.websiteUrl || "")}" /></label>
              </div>`
        }
        <label>Cover Image URL (optional) <input id="edImg" value="${esc(item.image || "")}" /></label>
        <label>Gallery URLs (optional, newline/comma) <textarea id="edGal" rows="2">${esc(galleryText)}</textarea></label>
        <label>Description <textarea id="edDesc" rows="3">${esc(item.desc || "")}</textarea></label>
        ${
          table === "projects"
            ? `<div class="grid-2">
                <label>Problem <input id="edProb" value="${esc(item.problem || "")}" /></label>
                <label>Solution <input id="edSol" value="${esc(item.solution || "")}" /></label>
              </div>`
            : ""
        }
        <button type="submit" class="btn btn-primary" id="btnSaveEdit">Save Changes</button>
      </form>
    `;
    modal.classList.add("open");

    document.getElementById("fEditItem").onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("btnSaveEdit");
      pulse(btn, "saving", "Saving...");
      try {
        const patch = {
          title: document.getElementById("edTitle").value.trim(),
          category: document.getElementById("edCat").value,
          image_url: document.getElementById("edImg").value.trim(),
          gallery: parseGalleryInput(document.getElementById("edGal").value),
          description: document.getElementById("edDesc").value.trim()
        };
        if (table === "services") {
          patch.price = document.getElementById("edPrice").value.trim();
          patch.website_url = document.getElementById("edWeb").value.trim();
          patch.fiverr_url = document.getElementById("edFiv").value.trim();
          patch.upwork_url = document.getElementById("edUpw").value.trim();
        } else if (table === "projects") {
          patch.budget = document.getElementById("edBudget").value.trim();
          patch.website_url = document.getElementById("edWeb").value.trim();
          patch.fiverr_url = document.getElementById("edFiv").value.trim();
          patch.video_url = document.getElementById("edVid").value.trim();
          patch.problem = document.getElementById("edProb").value.trim();
          patch.solution = document.getElementById("edSol").value.trim();
        } else {
          patch.version = document.getElementById("edVer").value.trim();
          patch.external_url = document.getElementById("edUrl").value.trim();
          patch.website_url = document.getElementById("edWeb").value.trim();
        }
        const { error } = await window.ATL_DB.client.from(table).update(patch).eq("id", item.id);
        if (error) throw error;
        await window.ATL_DB.writeLog(`Updated ${table} item: ${patch.title}`);
        await window.ATL_APP.refreshAll();
        modal.classList.remove("open");
        notify("Updated successfully", "ok");
        render(modName);
      } catch (err) {
        pulse(btn, "error", "Failed");
        notify(err.message || "Update failed", "err");
      }
    };
  }

  async function render(mod = curMod) {
    bindSidebarNav();
    curMod = mod;
    document.querySelectorAll(".adm-btn").forEach((b) => b.classList.toggle("active", b.dataset.mod === mod));
    const box = document.getElementById("adminBody");
    const client = window.ATL_DB.client;
    const d = window.ATL_APP.state.data;

    if (!box) return;
    if (!client) {
      box.innerHTML = `<div class="panel"><h3>Supabase Not Configured</h3><p style="color:var(--muted);">Add your Supabase URL and anon key in <code>js/config.js</code>.</p></div>`;
      return;
    }

    box.innerHTML = `<div class="panel"><p style="color:var(--muted);">Loading ${esc(mod)}...</p></div>`;

    try {
      if (mod === "overview") {
        const [leadsRes, logsRes, revRes] = await Promise.all([
          client.from("leads").select("id").order("created_at", { ascending: false }),
          client.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(12),
          client.from("reviews").select("id, is_approved")
        ]);
        const leadsCount = (leadsRes.data || []).length;
        const revPending = (revRes.data || []).filter((r) => !r.is_approved).length;
        const logs = logsRes.data || [];
        const events = getLocalAnalytics();
        const sessions = events.filter((e) => e.type === "session_start").length;
        const pageViews = events.filter((e) => e.type === "page_view");
        const clicks = events.filter((e) => ["outbound_click", "fab_channel", "project_view", "service_view", "download_view"].includes(e.type)).length;

        const counts = {};
        pageViews.forEach((pv) => {
          const k = pv.label || "home";
          counts[k] = (counts[k] || 0) + 1;
        });
        const topPages = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const maxVal = Math.max(1, ...topPages.map(([, v]) => v));

        box.innerHTML = `
          <div class="kpi-grid">
            <div class="stat-box"><small>Sessions (Local)</small><strong>${sessions}</strong></div>
            <div class="stat-box"><small>Page Views (Local)</small><strong>${pageViews.length}</strong></div>
            <div class="stat-box"><small>Interactions</small><strong>${clicks}</strong></div>
            <div class="stat-box"><small>Leads / Pending Reviews</small><strong>${leadsCount} / ${revPending}</strong></div>
          </div>
          <div class="grid-4" style="margin-bottom:18px;">
            <div class="stat-box"><small>Services</small><strong>${d.services.length}</strong></div>
            <div class="stat-box"><small>Projects</small><strong>${d.projects.length}</strong></div>
            <div class="stat-box"><small>Downloads</small><strong>${d.downloads.length}</strong></div>
            <div class="stat-box"><small>Lead Routing</small><strong style="font-size:1.1rem;color:var(--cyan);">${esc(d.automation?.leadDelivery || "inbox")}</strong></div>
          </div>
          <div class="panel" style="margin-bottom:18px;">
            <h3>Page Views Breakdown</h3>
            <div class="analytics-bars">${
              topPages.length
                ? topPages.map(([k, v]) => `
                    <div class="bar-row">
                      <span>${esc(k)}</span>
                      <div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / maxVal) * 100)}%;"></div></div>
                      <strong>${v}</strong>
                    </div>`).join("")
                : `<p style="color:var(--muted);font-size:0.86rem;">No tracked page views yet.</p>`
            }</div>
          </div>
          <div class="panel table-wrap"><h3>Recent Activity Log</h3><table style="margin-top:10px;"><tr><th>Time</th><th>Action</th></tr>${
            logs.map((l) => `<tr><td>${esc(new Date(l.created_at).toLocaleString())}</td><td>${esc(l.action)}</td></tr>`).join("") || `<tr><td colspan="2" style="color:var(--muted);">No logs yet.</td></tr>`
          }</table></div>`;
      } else if (mod === "visitors") {
        const events = getLocalAnalytics().slice().reverse();
        const uniqueReferrers = new Set(events.map((e) => e.referrer || "direct"));
        box.innerHTML = `
          <div class="kpi-grid">
            <div class="stat-box"><small>Total Events</small><strong>${events.length}</strong></div>
            <div class="stat-box"><small>Sessions</small><strong>${events.filter((e) => e.type === "session_start").length}</strong></div>
            <div class="stat-box"><small>Outbound Clicks</small><strong>${events.filter((e) => e.type === "outbound_click").length}</strong></div>
            <div class="stat-box"><small>Referrer Sources</small><strong>${uniqueReferrers.size}</strong></div>
          </div>
          <div class="panel table-wrap">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
              <div>
                <h3>Visitors &amp; Interaction Stream</h3>
                <small style="color:var(--muted);">Browser-side analytics (for real IP/city geo-data, connect Vercel/Edge headers or webhook).</small>
              </div>
              <button type="button" class="btn btn-danger btn-sm" id="btnClearVisitors">Clear Local Events</button>
            </div>
            <table>
              <tr><th>Time</th><th>Event</th><th>Label / Page</th><th>Referrer</th></tr>
              ${
                events.slice(0, 100).map((ev) => `
                  <tr>
                    <td>${esc(new Date(ev.ts || Date.now()).toLocaleString())}</td>
                    <td><span class="pill">${esc(ev.type || "event")}</span></td>
                    <td>${esc(ev.label || ev.path || "-")}</td>
                    <td>${esc(ev.referrer || "direct")}</td>
                  </tr>`).join("") || `<tr><td colspan="4" style="color:var(--muted);">No visitor events recorded yet.</td></tr>`
              }
            </table>
          </div>`;
        document.getElementById("btnClearVisitors")?.addEventListener("click", () => {
          localStorage.removeItem("atl_local_analytics_v1");
          notify("Local visitor events cleared", "ok");
          render("visitors");
        });
      } else if (mod === "intro") {
        const iv = d.introVideos || { en: { enabled: false, url: "", poster: "" }, ur: { enabled: false, url: "", poster: "" } };
        let pendEnFile = null, pendUrFile = null, pendEnPoster = null, pendUrPoster = null;
        box.innerHTML = `
          <div class="panel">
            <h3>Dual-Language Intro Videos (Optional Thumbnails)</h3>
            <form id="fAdmIntro" class="form-stack" style="margin-top:12px;">
              <div class="panel" style="padding:16px;">
                <div class="toggle-row" style="margin-bottom:10px;"><strong>English Intro Video</strong><input type="checkbox" id="enEnabled" ${iv.en?.enabled ? "checked" : ""} /></div>
                <div class="grid-2">
                  <label>Video URL <input id="enUrl" value="${esc(iv.en?.url || "")}" placeholder="https://..." /></label>
                  <label>Thumbnail URL (optional) <input id="enPoster" value="${esc(iv.en?.poster || "")}" placeholder="https://..." /></label>
                </div>
                <div class="grid-2" style="margin-top:8px;">
                  <div class="dropzone" id="dzEn">Drag &amp; drop English video <small id="lblEn">uploads to intros bucket</small><input type="file" id="enFile" accept="video/*" style="margin-top:6px;" /></div>
                  <div class="dropzone" id="dzEnPoster">Thumbnail image <small id="lblEnPoster">optional</small><input type="file" id="enPosterFile" accept="image/*" style="margin-top:6px;" /></div>
                </div>
              </div>
              <div class="panel" style="padding:16px;">
                <div class="toggle-row" style="margin-bottom:10px;"><strong>Urdu Intro Video</strong><input type="checkbox" id="urEnabled" ${iv.ur?.enabled ? "checked" : ""} /></div>
                <div class="grid-2">
                  <label>Video URL <input id="urUrl" value="${esc(iv.ur?.url || "")}" placeholder="https://..." /></label>
                  <label>Thumbnail URL (optional) <input id="urPoster" value="${esc(iv.ur?.poster || "")}" placeholder="https://..." /></label>
                </div>
                <div class="grid-2" style="margin-top:8px;">
                  <div class="dropzone" id="dzUr">Drag &amp; drop Urdu video <small id="lblUr">uploads to intros bucket</small><input type="file" id="urFile" accept="video/*" style="margin-top:6px;" /></div>
                  <div class="dropzone" id="dzUrPoster">Thumbnail image <small id="lblUrPoster">optional</small><input type="file" id="urPosterFile" accept="image/*" style="margin-top:6px;" /></div>
                </div>
              </div>
              <div class="card-actions">
                <button class="btn btn-primary" id="btnSaveIntro" type="submit">Save Intro Videos</button>
                <button class="btn btn-ghost" type="button" id="previewIntroBtn">Preview Prompt Now</button>
              </div>
            </form>
            <p class="status-msg" id="stIntro"></p>
          </div>`;
        bindDropzone("dzEn", "enFile", "lblEn", (f) => { pendEnFile = f; });
        bindDropzone("dzEnPoster", "enPosterFile", "lblEnPoster", (f) => { pendEnPoster = f; });
        bindDropzone("dzUr", "urFile", "lblUr", (f) => { pendUrFile = f; });
        bindDropzone("dzUrPoster", "urPosterFile", "lblUrPoster", (f) => { pendUrPoster = f; });
        document.getElementById("previewIntroBtn").onclick = () => window.ATL_INTRO.maybeShowIntro(window.ATL_APP.state.data, true);
        document.getElementById("fAdmIntro").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveIntro");
          pulse(btn, "saving", "Saving...");
          try {
            let enUrl = document.getElementById("enUrl").value.trim();
            let urUrl = document.getElementById("urUrl").value.trim();
            let enPoster = document.getElementById("enPoster").value.trim();
            let urPoster = document.getElementById("urPoster").value.trim();
            if (pendEnFile) enUrl = (await window.ATL_DB.uploadToBucket("intros", pendEnFile, "en")).publicUrl;
            if (pendUrFile) urUrl = (await window.ATL_DB.uploadToBucket("intros", pendUrFile, "ur")).publicUrl;
            if (pendEnPoster) enPoster = (await window.ATL_DB.uploadToBucket("media", pendEnPoster, "intros-posters")).publicUrl;
            if (pendUrPoster) urPoster = (await window.ATL_DB.uploadToBucket("media", pendUrPoster, "intros-posters")).publicUrl;
            const intro_videos = {
              en: { enabled: document.getElementById("enEnabled").checked, url: enUrl, poster: enPoster },
              ur: { enabled: document.getElementById("urEnabled").checked, url: urUrl, poster: urPoster }
            };
            await window.ATL_DB.saveSettingsPatch({ intro_videos }, "Updated intro videos");
            await window.ATL_APP.refreshAll();
            setStatus("stIntro", "Intro videos saved & published.", "ok");
            pulse(btn, "saved", "Saved");
            notify("Intro videos saved", "ok");
          } catch (err) {
            setStatus("stIntro", err.message || "Save failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
      } else if (mod === "backgrounds") {
        const pages = ["home", "services", "projects", "downloads", "reviews", "about", "contact"];
        const pendFiles = {};
        box.innerHTML = `<div class="panel"><h3>Per-Page Background Wallpapers</h3><form id="fAdmBg" class="form-stack" style="margin-top:12px;">
          ${pages.map((pg) => `
            <div class="toggle-row" style="flex-wrap:wrap;">
              <strong style="min-width:95px;text-transform:capitalize;">${pg}</strong>
              <input id="bgUrl_${pg}" value="${esc(d.backgrounds[pg] || "")}" placeholder="https://..." style="flex:1;min-width:200px;" />
              <div class="dropzone" id="dzBg_${pg}" style="padding:8px 12px;min-width:165px;">
                <small id="lblBg_${pg}">Drop / File</small>
                <input type="file" id="bgFile_${pg}" accept="image/*" style="margin-top:4px;" />
              </div>
              <button type="button" class="btn btn-danger btn-sm" data-clear-bg="${pg}">Remove Old</button>
            </div>`).join("")}
          <button class="btn btn-primary" id="btnSaveBg" type="submit">Save All Page Backgrounds</button>
        </form><p class="status-msg" id="stBg"></p></div>`;
        pages.forEach((pg) => bindDropzone(`dzBg_${pg}`, `bgFile_${pg}`, `lblBg_${pg}`, (f) => { pendFiles[pg] = f; }));
        box.querySelectorAll("[data-clear-bg]").forEach((btn) => {
          btn.onclick = () => {
            const pg = btn.dataset.clearBg;
            const inp = document.getElementById(`bgUrl_${pg}`);
            if (inp) inp.value = "";
            delete pendFiles[pg];
            notify(`${pg} background cleared`, "ok");
          };
        });
        document.getElementById("fAdmBg").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveBg");
          pulse(btn, "saving", "Saving...");
          try {
            const backgrounds = { ...d.backgrounds };
            for (const pg of pages) {
              let u = document.getElementById(`bgUrl_${pg}`).value.trim();
              if (pendFiles[pg]) u = (await window.ATL_DB.uploadToBucket("media", pendFiles[pg], "backgrounds")).publicUrl;
              backgrounds[pg] = u || window.ATL_DB.DEFAULT_BG;
            }
            await window.ATL_DB.saveSettingsPatch({ backgrounds }, "Updated page backgrounds");
            await window.ATL_APP.refreshAll();
            setStatus("stBg", "Backgrounds saved.", "ok");
            pulse(btn, "saved", "Saved");
            notify("Backgrounds saved", "ok");
          } catch (err) {
            setStatus("stBg", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
      } else if (mod === "home") {
        let pendDeck = null, pendAbout = null;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Home Hero &amp; Visual</h3><form id="fAdmHome" class="form-stack" style="margin-top:12px;">
            <label>Pill <input id="ahPill" value="${esc(d.home.pill)}" /></label>
            <label>Title <input id="ahTitle" value="${esc(d.home.title)}" /></label>
            <label>Description <textarea id="ahDesc" rows="2">${esc(d.home.desc)}</textarea></label>
            <div class="grid-2">
              <label>Visual Image URL <input id="ahDeckImg" value="${esc(d.home.deckImage)}" /></label>
              <div class="dropzone" id="dzDeck">Drag &amp; drop visual <small id="lblDeck">uploads to media</small><input type="file" id="ahDeckFile" accept="image/*" style="margin-top:6px;" /></div>
            </div>
            <label>Visual Video URL <input id="ahDeckVid" value="${esc(d.home.deckVideo)}" /></label>
            <button class="btn btn-primary" id="btnSaveHome" type="submit">Save &amp; Publish Home</button>
          </form><p class="status-msg" id="stHome"></p></div>

          <div class="panel"><h3>About Us Profile</h3><form id="fAdmAbout" class="form-stack" style="margin-top:12px;">
            <div class="grid-2"><label>Name <input id="aaName" value="${esc(d.about.name)}" /></label><label>Role <input id="aaRole" value="${esc(d.about.role)}" /></label></div>
            <div class="grid-2">
              <label>Photo URL <input id="aaPhoto" value="${esc(d.about.photo)}" /></label>
              <div class="dropzone" id="dzAbout">Drag &amp; drop photo <small id="lblAbout">uploads to media bucket</small><input type="file" id="aaPhotoFile" accept="image/*" style="margin-top:6px;" /></div>
            </div>
            <label>Bio <textarea id="aaBio" rows="3">${esc(d.about.bio)}</textarea></label>
            <button class="btn btn-primary" id="btnSaveAbout" type="submit">Save &amp; Publish About Us</button>
          </form><p class="status-msg" id="stAbout"></p></div>`;
        bindDropzone("dzDeck", "ahDeckFile", "lblDeck", (f) => { pendDeck = f; });
        bindDropzone("dzAbout", "aaPhotoFile", "lblAbout", (f) => { pendAbout = f; });
        document.getElementById("fAdmHome").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveHome");
          pulse(btn, "saving", "Saving...");
          try {
            let deckImage = ahDeckImg.value.trim();
            if (pendDeck) deckImage = (await window.ATL_DB.uploadToBucket("media", pendDeck, "hero")).publicUrl;
            const home = { ...d.home, pill: ahPill.value.trim(), title: ahTitle.value.trim(), desc: ahDesc.value.trim(), deckImage, deckVideo: ahDeckVid.value.trim() };
            await window.ATL_DB.saveSettingsPatch({ home }, "Saved Home");
            await window.ATL_APP.refreshAll();
            setStatus("stHome", "Home saved.", "ok");
            pulse(btn, "saved", "Saved");
            notify("Home saved & published", "ok");
          } catch (err) {
            setStatus("stHome", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
        document.getElementById("fAdmAbout").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveAbout");
          pulse(btn, "saving", "Saving...");
          try {
            let photo = aaPhoto.value.trim();
            if (pendAbout) photo = (await window.ATL_DB.uploadToBucket("media", pendAbout, "about")).publicUrl;
            const about = { ...d.about, name: aaName.value.trim(), role: aaRole.value.trim(), photo, bio: aaBio.value.trim() };
            await window.ATL_DB.saveSettingsPatch({ about }, "Saved About Us");
            await window.ATL_APP.refreshAll();
            setStatus("stAbout", "About Us saved.", "ok");
            pulse(btn, "saved", "Saved");
            notify("About Us saved & published", "ok");
          } catch (err) {
            setStatus("stAbout", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
      } else if (mod === "categories") {
        const block = (key, title) => `
          <div class="panel" style="margin-bottom:14px;"><h3>${title} Categories</h3>
            <form class="form-stack" style="flex-direction:row;margin-top:10px;" data-cat-form="${key}">
              <input placeholder="New category" required style="flex:1;" />
              <button class="btn btn-primary btn-sm" type="submit">Add</button>
            </form>
            <div class="cat-tags">${(d.categories[key] || []).map((c, i) => `<span class="cat-pill">${esc(c)} <button type="button" data-del-cat="${key}:${i}">&times;</button></span>`).join("")}</div>
          </div>`;
        box.innerHTML = block("services", "Services") + block("projects", "Projects") + block("downloads", "Lab Downloads");
        box.querySelectorAll("[data-cat-form]").forEach((f) => {
          f.onsubmit = async (e) => {
            e.preventDefault();
            const key = f.dataset.catForm;
            const val = f.querySelector("input").value.trim();
            const categories = { ...d.categories, [key]: Array.from(new Set([...(d.categories[key] || []), val])) };
            await window.ATL_DB.saveSettingsPatch({ categories }, `Added ${key} category`);
            await window.ATL_APP.refreshAll();
            notify(`Added "${val}"`, "ok");
            render("categories");
          };
        });
        box.querySelectorAll("[data-del-cat]").forEach((btn) => {
          btn.onclick = async () => {
            const [key, idx] = btn.dataset.delCat.split(":");
            const arr = [...(d.categories[key] || [])];
            arr.splice(Number(idx), 1);
            await window.ATL_DB.saveSettingsPatch({ categories: { ...d.categories, [key]: arr } }, `Removed ${key} category`);
            await window.ATL_APP.refreshAll();
            notify("Category removed", "ok");
            render("categories");
          };
        });
      } else if (mod === "services") {
        let pendImg = null, pendGallery = [];
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Service (All extra fields optional)</h3><form id="fAdmSrv" class="form-stack" style="margin-top:12px;">
            <div class="grid-2"><label>Title <input id="asTitle" required /></label><label>Category <select id="asCat">${(d.categories.services || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label></div>
            <div class="grid-3"><label>Price (optional) <input id="asPrice" placeholder="e.g. $150 or Starting $99" /></label><label>Fiverr URL (optional) <input id="asFiv" type="url" /></label><label>Upwork URL (optional) <input id="asUpw" type="url" /></label></div>
            <div class="grid-2"><label>Website Link (optional) <input id="asWeb" type="url" placeholder="https://example.com" /></label><label>Cover Image URL (optional) <input id="asImg" /></label></div>
            <div class="grid-2"><div class="dropzone" id="dzSrv">Cover image <small id="lblSrv">optional</small><input type="file" id="asImgFile" accept="image/*" style="margin-top:6px;" /></div><div class="dropzone" id="dzSrvGal">Extra gallery images <small id="lblSrvGal">multiple allowed</small><input type="file" id="asGalFiles" accept="image/*" multiple style="margin-top:6px;" /></div></div>
            <label>Gallery URLs (optional, comma/newline) <textarea id="asGalUrls" rows="2" placeholder="https://..."></textarea></label>
            <label>Description (optional) <textarea id="asDesc" rows="2"></textarea></label>
            <button class="btn btn-primary" id="btnSaveSrv" type="submit">Publish Service</button>
          </form><p class="status-msg" id="stSrv"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Price</th><th>Links</th><th>Actions</th></tr>${
            d.services.map((s) => `<tr><td>${esc(s.title)}</td><td>${esc(s.category)}</td><td>${esc(s.price || "-")}</td><td>${[s.fiverrUrl ? "Fiverr" : "", s.websiteUrl ? "Site" : ""].filter(Boolean).join(", ") || "Form"}</td><td style="display:flex;gap:6px;"><button class="btn btn-ghost btn-sm" data-edit-srv="${esc(s.id)}">Edit</button><button class="btn btn-danger btn-sm" data-del="services:${s.id}">Delete</button></td></tr>`).join("")
          }</table></div>`;
        bindDropzone("dzSrv", "asImgFile", "lblSrv", (f) => { pendImg = f; });
        document.getElementById("asGalFiles")?.addEventListener("change", (e) => {
          pendGallery = Array.from(e.target.files || []);
          const lbl = document.getElementById("lblSrvGal");
          if (lbl) lbl.textContent = `${pendGallery.length} files selected`;
        });
        document.getElementById("fAdmSrv").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveSrv");
          pulse(btn, "saving", "Publishing...");
          try {
            let image_url = asImg.value.trim();
            if (pendImg) image_url = (await window.ATL_DB.uploadToBucket("media", pendImg, "services")).publicUrl;
            const gallery = parseGalleryInput(asGalUrls.value);
            for (const f of pendGallery) {
              const up = await window.ATL_DB.uploadToBucket("media", f, "services-gallery");
              gallery.push({ type: "image", url: up.publicUrl });
            }
            const payload = {
              title: asTitle.value.trim(),
              category: asCat.value,
              price: asPrice.value.trim(),
              website_url: asWeb.value.trim(),
              fiverr_url: asFiv.value.trim(),
              upwork_url: asUpw.value.trim(),
              image_url,
              gallery,
              description: asDesc.value.trim()
            };
            const { error } = await client.from("services").insert(payload);
            if (error) throw error;
            await window.ATL_DB.writeLog("Added Service");
            await window.ATL_APP.refreshAll();
            notify("Service published", "ok");
            render("services");
          } catch (err) {
            setStatus("stSrv", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
        box.querySelectorAll("[data-edit-srv]").forEach((btn) => {
          btn.onclick = () => {
            const item = d.services.find((x) => String(x.id) === String(btn.dataset.editSrv));
            if (item) openEditModal("services", item, "services");
          };
        });
        bindRowDeletes("services");
      } else if (mod === "projects") {
        let pendImg = null, pendVid = null, pendGallery = [];
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Project (Optional fields supported)</h3><form id="fAdmPrj" class="form-stack" style="margin-top:12px;">
            <div class="grid-3"><label>Title <input id="apTitle" required /></label><label>Category <select id="apCat">${(d.categories.projects || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label>Budget Range (optional) <input id="apBudget" placeholder="e.g. $300 - $900" /></label></div>
            <div class="grid-3"><label>Fiverr Gig URL (optional) <input id="apFiv" type="url" placeholder="https://www.fiverr.com/..." /></label><label>Website URL (optional) <input id="apWeb" type="url" placeholder="https://..." /></label><label>Cover Image URL (optional) <input id="apImg" /></label></div>
            <div class="grid-2"><div class="dropzone" id="dzPrj">Cover image <small id="lblPrj">optional</small><input type="file" id="apImgFile" accept="image/*" style="margin-top:6px;" /></div><div class="dropzone" id="dzPrjGal">Gallery images <small id="lblPrjGal">multiple allowed</small><input type="file" id="apGalFiles" accept="image/*" multiple style="margin-top:6px;" /></div></div>
            <div class="grid-2">
              <label>Video URL (optional) <input id="apVid" placeholder="https://... or upload below" /></label>
              <div class="dropzone" id="dzPrjVid">Video file <small id="lblPrjVid">optional</small><input type="file" id="apVidFile" accept="video/*" style="margin-top:6px;" /></div>
            </div>
            <label>Gallery URLs (optional) <textarea id="apGalUrls" rows="2" placeholder="https://..."></textarea></label>
            <label>Summary (optional) <input id="apDesc" /></label>
            <div class="grid-2"><label>Problem (optional) <input id="apProb" /></label><label>Solution (optional) <input id="apSol" /></label></div>
            <button class="btn btn-primary" id="btnSavePrj" type="submit">Publish Project</button>
          </form><p class="status-msg" id="stPrj"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Budget</th><th>Links</th><th>Actions</th></tr>${
            d.projects.map((p) => `<tr><td>${esc(p.title)}</td><td>${esc(p.category)}</td><td>${esc(p.budget || "-")}</td><td>${[p.fiverrUrl ? "Fiverr" : "", p.websiteUrl ? "Site" : ""].filter(Boolean).join(", ") || "Form"}</td><td style="display:flex;gap:6px;"><button class="btn btn-ghost btn-sm" data-edit-prj="${esc(p.id)}">Edit</button><button class="btn btn-danger btn-sm" data-del="projects:${p.id}">Delete</button></td></tr>`).join("")
          }</table></div>`;
        bindDropzone("dzPrj", "apImgFile", "lblPrj", (f) => { pendImg = f; });
        bindDropzone("dzPrjVid", "apVidFile", "lblPrjVid", (f) => { pendVid = f; });
        document.getElementById("apGalFiles")?.addEventListener("change", (e) => {
          pendGallery = Array.from(e.target.files || []);
          const lbl = document.getElementById("lblPrjGal");
          if (lbl) lbl.textContent = `${pendGallery.length} files selected`;
        });
        document.getElementById("fAdmPrj").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSavePrj");
          pulse(btn, "saving", "Uploading...");
          try {
            let image_url = apImg.value.trim();
            let video_url = apVid.value.trim();
            if (pendImg) image_url = (await window.ATL_DB.uploadToBucket("media", pendImg, "projects")).publicUrl;
            if (pendVid) video_url = (await window.ATL_DB.uploadToBucket("media", pendVid, "projects-videos")).publicUrl;
            const gallery = parseGalleryInput(apGalUrls.value);
            for (const f of pendGallery) {
              const up = await window.ATL_DB.uploadToBucket("media", f, "projects-gallery");
              gallery.push({ type: "image", url: up.publicUrl });
            }
            const payload = {
              title: apTitle.value.trim(),
              category: apCat.value,
              budget: apBudget.value.trim(),
              fiverr_url: apFiv.value.trim(),
              website_url: apWeb.value.trim(),
              image_url,
              video_url,
              gallery,
              description: apDesc.value.trim(),
              problem: apProb.value.trim(),
              solution: apSol.value.trim()
            };
            const { error } = await client.from("projects").insert(payload);
            if (error) throw error;
            await window.ATL_DB.writeLog("Added Project");
            await window.ATL_APP.refreshAll();
            notify("Project published", "ok");
            render("projects");
          } catch (err) {
            setStatus("stPrj", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
        box.querySelectorAll("[data-edit-prj]").forEach((btn) => {
          btn.onclick = () => {
            const item = d.projects.find((x) => String(x.id) === String(btn.dataset.editPrj));
            if (item) openEditModal("projects", item, "projects");
          };
        });
        bindRowDeletes("projects");
      } else if (mod === "downloads") {
        let pendImg = null, pendFile = null;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Lab Download</h3><form id="fAdmDl" class="form-stack" style="margin-top:12px;">
            <div class="grid-3"><label>Title <input id="adTitle" required /></label><label>Category <select id="adCat">${(d.categories.downloads || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label>Version <input id="adVer" value="1.0" /></label></div>
            <div class="grid-2"><label>Thumb URL <input id="adImg" /></label><label>Website URL (optional) <input id="adWeb" type="url" placeholder="https://..." /></label></div>
            <div class="grid-2"><div class="dropzone" id="dzDlImg">Drag &amp; drop thumb <small id="lblDlImg">uploads to media</small><input type="file" id="adImgFile" accept="image/*" style="margin-top:6px;" /></div><div class="dropzone" id="dzDlFile">Drag &amp; drop file <small id="lblDlFile">uploads to downloads</small><input type="file" id="adFile" style="margin-top:6px;" /></div></div>
            <label>External URL <input id="adUrl" type="url" /></label>
            <label>Description <textarea id="adDesc" rows="2"></textarea></label>
            <button class="btn btn-primary" id="btnSaveDl" type="submit">Publish Download</button>
          </form><p class="status-msg" id="stDl"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Actions</th></tr>${
            d.downloads.map((dl) => `<tr><td>${esc(dl.title)}</td><td>${esc(dl.category)}</td><td style="display:flex;gap:6px;"><button class="btn btn-ghost btn-sm" data-edit-dl="${esc(dl.id)}">Edit</button><button class="btn btn-danger btn-sm" data-del="downloads:${dl.id}">Delete</button></td></tr>`).join("")
          }</table></div>`;
        bindDropzone("dzDlImg", "adImgFile", "lblDlImg", (f) => { pendImg = f; });
        bindDropzone("dzDlFile", "adFile", "lblDlFile", (f) => { pendFile = f; });
        document.getElementById("fAdmDl").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveDl");
          pulse(btn, "saving", "Publishing...");
          try {
            let image_url = adImg.value.trim();
            let external_url = adUrl.value.trim();
            let file_path = "", file_name = "";
            if (pendImg) image_url = (await window.ATL_DB.uploadToBucket("media", pendImg, "downloads-thumbs")).publicUrl;
            if (pendFile) {
              const up = await window.ATL_DB.uploadToBucket("downloads", pendFile, "files");
              external_url = up.publicUrl;
              file_path = up.path;
              file_name = pendFile.name;
            }
            const { error } = await client.from("downloads").insert({ title: adTitle.value.trim(), category: adCat.value, version: adVer.value.trim(), image_url, website_url: adWeb.value.trim(), external_url, file_path, file_name, description: adDesc.value.trim() });
            if (error) throw error;
            await window.ATL_DB.writeLog("Added Download");
            await window.ATL_APP.refreshAll();
            notify("Download published", "ok");
            render("downloads");
          } catch (err) {
            setStatus("stDl", err.message || "Failed.", "err");
            pulse(btn, "error", "Failed");
          }
        };
        box.querySelectorAll("[data-edit-dl]").forEach((btn) => {
          btn.onclick = () => {
            const item = d.downloads.find((x) => String(x.id) === String(btn.dataset.editDl));
            if (item) openEditModal("downloads", item, "downloads");
          };
        });
        bindRowDeletes("downloads");
      } else if (mod === "reviews") {
        const { data: revRows, error: revErr } = await client.from("reviews").select("*").order("created_at", { ascending: false });
        const reviews = revRows || [];
        const enabled = d.reviewsEnabled !== false;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;">
            <h3>Reviews Manager</h3>
            <div class="toggle-row" style="margin-top:10px;"><strong>Enable Public Reviews</strong><input type="checkbox" id="toggleReviewsEnabled" ${enabled ? "checked" : ""} /></div>
            <p class="status-msg" id="stRev">${revErr ? esc(revErr.message) : ""}</p>
          </div>
          <div class="panel table-wrap">
            <table><tr><th>Client</th><th>Rating</th><th>Comment</th><th>Status</th><th>Actions</th></tr>${
              reviews.map((r) => `<tr><td>${esc(r.client_name)}</td><td>${"★".repeat(Number(r.rating) || 5)}</td><td>${esc(r.comment)}</td><td>${r.is_approved ? "Approved" : "Pending"}</td><td>
                <button type="button" class="btn ${r.is_approved ? "btn-ghost" : "btn-success"} btn-sm" data-toggle-rev="${esc(r.id)}" data-next="${r.is_approved ? "false" : "true"}">${r.is_approved ? "Hide" : "Approve"}</button>
                <button type="button" class="btn btn-danger btn-sm" data-del="reviews:${esc(r.id)}">Delete</button>
              </td></tr>`).join("") || `<tr><td colspan="5">No reviews yet.</td></tr>`
            }</table>
          </div>`;
        document.getElementById("toggleReviewsEnabled").onchange = async (e) => {
          const val = e.target.checked;
          await window.ATL_DB.saveSettingsPatch({ reviews_enabled: val }, val ? "Enabled Reviews" : "Disabled Reviews");
          await window.ATL_APP.refreshAll();
          notify(val ? "Reviews ON" : "Reviews OFF", "ok");
        };
        box.querySelectorAll("[data-toggle-rev]").forEach((btn) => {
          btn.onclick = async () => {
            await client.from("reviews").update({ is_approved: btn.dataset.next === "true" }).eq("id", btn.dataset.toggleRev);
            await window.ATL_DB.writeLog("Updated review status");
            await window.ATL_APP.refreshAll();
            render("reviews");
          };
        });
        bindRowDeletes("reviews");
      } else if (mod === "faq") {
        const faqs = d.faqs || [];
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add FAQ</h3><form id="fAdmFaq" class="form-stack" style="margin-top:12px;">
            <label>Question <input id="fq" required /></label>
            <label>Answer <textarea id="fa" rows="2" required></textarea></label>
            <button class="btn btn-primary" type="submit">Add FAQ</button>
          </form><p class="status-msg" id="stFaq"></p></div>
          <div class="panel table-wrap"><table><tr><th>Question</th><th>Answer</th><th>Action</th></tr>${
            faqs.map((f) => `<tr><td>${esc(f.q)}</td><td>${esc(f.a)}</td><td><button class="btn btn-danger btn-sm" data-del="faqs:${esc(f.id)}">Delete</button></td></tr>`).join("") || `<tr><td colspan="3">No FAQs.</td></tr>`
          }</table></div>`;
        document.getElementById("fAdmFaq").onsubmit = async (e) => {
          e.preventDefault();
          try {
            const { error } = await client.from("faqs").insert({ question: fq.value.trim(), answer: fa.value.trim() });
            if (error) throw error;
            await window.ATL_DB.writeLog("Added FAQ");
            await window.ATL_APP.refreshAll();
            notify("FAQ added", "ok");
            render("faq");
          } catch (err) {
            setStatus("stFaq", err.message || "Failed.", "err");
          }
        };
        bindRowDeletes("faq");
      } else if (mod === "messages") {
        const leadsRes = await client.from("leads").select("*").order("created_at", { ascending: false });
        const leads = leadsRes.data || [];
        const leadsErr = leadsRes.error;
        box.innerHTML = `<div class="panel table-wrap">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <h3>Leads &amp; Inbox (Sheet-Ready)</h3>
            <button type="button" class="btn btn-ghost btn-sm" id="btnExportLeads"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
          </div>
          ${leadsErr ? `<p class="status-msg err" style="margin-bottom:10px;">${esc(leadsErr.message)}</p>` : ""}
          <table><tr><th>Name</th><th>Email</th><th>Country</th><th>Service</th><th>Budget</th><th>Source</th><th>Message</th><th>Action</th></tr>${
            leads.map((l) => {
              const srcLabel = [l.source_type, l.source_title].filter(Boolean).join(": ") || "general";
              const srcCell = l.source_url
                ? `<a href="${esc(l.source_url)}" target="_blank" rel="noopener" style="color:var(--cyan);">${esc(srcLabel)}</a>`
                : esc(srcLabel);
              return `<tr><td>${esc(l.name)}</td><td>${esc(l.email)}</td><td>${esc(l.country || "-")}</td><td>${esc(l.service || "")}</td><td>${esc(l.budget || "-")}</td><td>${srcCell}</td><td>${esc(l.message || "")}</td><td><button class="btn btn-danger btn-sm" data-del="leads:${l.id}">Delete</button></td></tr>`;
            }).join("") || `<tr><td colspan="8">No leads yet.</td></tr>`
          }</table></div>`;
        document.getElementById("btnExportLeads")?.addEventListener("click", () => {
          downloadCSV(
            "asad-techlab-leads.csv",
            leads.map((l) => ({
              created_at: l.created_at || "",
              name: l.name || "",
              email: l.email || "",
              country: l.country || "",
              phone: l.phone || "",
              service: l.service || "",
              budget: l.budget || "",
              source_type: l.source_type || "general",
              source_title: l.source_title || "",
              source_url: l.source_url || "",
              message: l.message || ""
            }))
          );
        });
        bindRowDeletes("messages");
      } else if (mod === "automation") {
        const au = d.automation || {};
        const mode = au.leadDelivery || (au.openMailDraft ? "both" : "inbox");
        box.innerHTML = `<div class="panel"><h3>Lead Routing, Webhooks &amp; Form</h3><form id="fAdmAu" class="form-stack" style="margin-top:12px;">
          <div class="routing-card">
            <label>Lead Delivery Control
              <select id="auDelivery">
                <option value="inbox" ${mode === "inbox" ? "selected" : ""}>Admin Inbox Only (Save in Supabase)</option>
                <option value="email_only" ${mode === "email_only" ? "selected" : ""}>Email Draft Only (Open Mail Client)</option>
                <option value="both" ${mode === "both" ? "selected" : ""}>Both (Admin Inbox + Email Draft)</option>
              </select>
            </label>
          </div>
          <label>Make Webhook <input id="auMake" value="${esc(au.makeWebhook || "")}" /></label>
          <label>Sheet Webhook <input id="auSheet" value="${esc(au.sheetWebhook || "")}" /></label>
          <label>Custom Form Embed URL <input id="auForm" value="${esc(au.customFormUrl || "")}" /></label>
          <div class="toggle-row"><strong>Open Mail Draft After Submit</strong><input type="checkbox" id="auMail" ${au.openMailDraft ? "checked" : ""} /></div>
          <button class="btn btn-primary" type="submit">Save Automation</button>
        </form><p class="status-msg" id="stAu"></p></div>`;
        document.getElementById("fAdmAu").onsubmit = async (e) => {
          e.preventDefault();
          const leadDelivery = auDelivery.value;
          await window.ATL_DB.saveSettingsPatch({
            automation: {
              leadDelivery,
              makeWebhook: auMake.value.trim(),
              sheetWebhook: auSheet.value.trim(),
              customFormUrl: auForm.value.trim(),
              openMailDraft: auMail.checked || leadDelivery === "both"
            }
          }, "Updated automation & lead routing");
          await window.ATL_APP.refreshAll();
          setStatus("stAu", "Saved.", "ok");
          notify("Automation saved", "ok");
        };
      } else if (mod === "socials") {
        const s = d.socials || {};
        const keys = Object.keys(s);
        const fabItems = Array.isArray(d.fabItems) ? [...d.fabItems] : [];
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Socials &amp; Platforms (Full Icon &amp; Link Control)</h3><form id="fAdmSoc" class="form-stack" style="margin-top:12px;">
            ${keys.map((k) => `
              <div class="toggle-row" style="flex-wrap:wrap;gap:8px;">
                <strong style="min-width:90px;">${esc(s[k].label || k)}</strong>
                <input data-soc-icon="${esc(k)}" value="${esc(s[k].icon || "")}" placeholder="fa-solid fa-..." style="width:170px;" />
                <input data-soc-url="${esc(k)}" value="${esc(s[k].url || "")}" style="flex:1;min-width:190px;" />
                <input type="checkbox" data-soc-en="${esc(k)}" ${s[k].enabled ? "checked" : ""} />
              </div>`).join("")}
            <button class="btn btn-primary" type="submit">Save Socials</button>
          </form><p class="status-msg" id="stSoc"></p></div>

          <div class="panel">
            <h3>Floating Message Button (FAB) Menu Items</h3>
            <p style="color:var(--muted);font-size:0.86rem;margin:6px 0 12px;">Add custom quick links or channels inside the vibrating blue message button.</p>
            <div class="fab-editor-list" id="fabEditorList">${
              fabItems.map((it, idx) => `
                <div class="fab-editor-row" data-fab-idx="${idx}">
                  <input class="fab-lbl" value="${esc(it.label || "")}" placeholder="Label (e.g. Telegram)" />
                  <input class="fab-url" value="${esc(it.url || "")}" placeholder="https://... or #contact" />
                  <input class="fab-ico" value="${esc(it.icon || "fa-solid fa-paper-plane")}" placeholder="fa-solid fa-..." />
                  <button type="button" class="btn btn-danger btn-sm fab-rem">&times;</button>
                </div>`).join("")
            }</div>
            <div class="card-actions" style="margin-top:12px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btnAddFabRow">+ Add FAB Link</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnSaveFab">Save FAB Menu</button>
            </div>
            <p class="status-msg" id="stFab"></p>
          </div>`;
        document.getElementById("fAdmSoc").onsubmit = async (e) => {
          e.preventDefault();
          const next = { ...s };
          keys.forEach((k) => {
            next[k] = {
              ...next[k],
              icon: box.querySelector(`[data-soc-icon="${k}"]`).value.trim() || next[k].icon,
              url: box.querySelector(`[data-soc-url="${k}"]`).value.trim(),
              enabled: box.querySelector(`[data-soc-en="${k}"]`).checked
            };
          });
          await window.ATL_DB.saveSettingsPatch({ socials: next }, "Updated social channels");
          await window.ATL_APP.refreshAll();
          setStatus("stSoc", "Saved.", "ok");
          notify("Socials saved", "ok");
        };
        const listEl = document.getElementById("fabEditorList");
        const bindRem = () => {
          listEl.querySelectorAll(".fab-rem").forEach((b) => { b.onclick = () => b.closest(".fab-editor-row")?.remove(); });
        };
        bindRem();
        document.getElementById("btnAddFabRow").onclick = () => {
          const row = document.createElement("div");
          row.className = "fab-editor-row";
          row.innerHTML = `<input class="fab-lbl" placeholder="Label" /><input class="fab-url" placeholder="https://..." /><input class="fab-ico" value="fa-solid fa-paper-plane" /><button type="button" class="btn btn-danger btn-sm fab-rem">&times;</button>`;
          listEl.appendChild(row);
          bindRem();
        };
        document.getElementById("btnSaveFab").onclick = async () => {
          const items = Array.from(listEl.querySelectorAll(".fab-editor-row"))
            .map((r) => ({
              label: r.querySelector(".fab-lbl")?.value.trim() || "",
              url: r.querySelector(".fab-url")?.value.trim() || "",
              icon: r.querySelector(".fab-ico")?.value.trim() || "fa-solid fa-paper-plane",
              enabled: true
            }))
            .filter((x) => x.label && x.url);
          await window.ATL_DB.saveSettingsPatch({ fab_items: items, fabItems: items }, "Updated FAB menu");
          await window.ATL_APP.refreshAll();
          setStatus("stFab", "FAB menu saved.", "ok");
          notify("FAB menu saved", "ok");
        };
      } else if (mod === "logs") {
        const { data: logs = [] } = await client.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(50);
        box.innerHTML = `<div class="panel table-wrap"><h3>Activity Logs</h3><table style="margin-top:12px;"><tr><th>Time</th><th>Action</th></tr>${
          logs.map((l) => `<tr><td>${esc(new Date(l.created_at).toLocaleString())}</td><td>${esc(l.action)}</td></tr>`).join("") || `<tr><td colspan="2">No logs.</td></tr>`
        }</table></div>`;
      }
    } catch (err) {
      box.innerHTML = `<div class="panel"><h3>Error loading ${esc(mod)}</h3><p class="status-msg err">${esc(err.message || "Unexpected error")}</p></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", bindSidebarNav);
  window.ATL_ADMIN = { render };
})();