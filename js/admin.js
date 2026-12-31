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
        box.innerHTML = `
          <div class="grid-4" style="margin-bottom:18px;">
            <div class="stat-box"><small>Services</small><strong>${d.services.length}</strong></div>
            <div class="stat-box"><small>Projects</small><strong>${d.projects.length}</strong></div>
            <div class="stat-box"><small>Downloads</small><strong>${d.downloads.length}</strong></div>
            <div class="stat-box"><small>Leads / Pending Reviews</small><strong>${leadsCount} / ${revPending}</strong></div>
          </div>
          <div class="panel table-wrap"><h3>Recent Activity Log</h3><table style="margin-top:10px;"><tr><th>Time</th><th>Action</th></tr>${
            logs.map((l) => `<tr><td>${esc(new Date(l.created_at).toLocaleString())}</td><td>${esc(l.action)}</td></tr>`).join("") || `<tr><td colspan="2" style="color:var(--muted);">No logs yet.</td></tr>`
          }</table></div>`;
      } else if (mod === "intro") {
        const iv = d.introVideos || { en: { enabled: false, url: "" }, ur: { enabled: false, url: "" } };
        let pendEnFile = null, pendUrFile = null;
        box.innerHTML = `
          <div class="panel">
            <h3>Dual-Language Intro Videos (First Visit)</h3>
            <form id="fAdmIntro" class="form-stack" style="margin-top:12px;">
              <div class="panel" style="padding:16px;">
                <div class="toggle-row" style="margin-bottom:10px;"><strong>English Intro Video</strong><input type="checkbox" id="enEnabled" ${iv.en?.enabled ? "checked" : ""} /></div>
                <label>Video URL <input id="enUrl" value="${esc(iv.en?.url || "")}" placeholder="https://..." /></label>
                <div class="dropzone" id="dzEn" style="margin-top:8px;">Drag &amp; drop English video <small id="lblEn">uploads to intros bucket</small><input type="file" id="enFile" accept="video/*" style="margin-top:6px;" /></div>
              </div>
              <div class="panel" style="padding:16px;">
                <div class="toggle-row" style="margin-bottom:10px;"><strong>Urdu Intro Video</strong><input type="checkbox" id="urEnabled" ${iv.ur?.enabled ? "checked" : ""} /></div>
                <label>Video URL <input id="urUrl" value="${esc(iv.ur?.url || "")}" placeholder="https://..." /></label>
                <div class="dropzone" id="dzUr" style="margin-top:8px;">Drag &amp; drop Urdu video <small id="lblUr">uploads to intros bucket</small><input type="file" id="urFile" accept="video/*" style="margin-top:6px;" /></div>
              </div>
              <div class="card-actions">
                <button class="btn btn-primary" id="btnSaveIntro" type="submit">Save Intro Videos</button>
                <button class="btn btn-ghost" type="button" id="previewIntroBtn">Preview Prompt Now</button>
              </div>
            </form>
            <p class="status-msg" id="stIntro"></p>
          </div>`;
        bindDropzone("dzEn", "enFile", "lblEn", (f) => { pendEnFile = f; });
        bindDropzone("dzUr", "urFile", "lblUr", (f) => { pendUrFile = f; });
        document.getElementById("previewIntroBtn").onclick = () => window.ATL_INTRO.maybeShowIntro(window.ATL_APP.state.data, true);
        document.getElementById("fAdmIntro").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveIntro");
          pulse(btn, "saving", "Saving...");
          try {
            let enUrl = document.getElementById("enUrl").value.trim();
            let urUrl = document.getElementById("urUrl").value.trim();
            if (pendEnFile) enUrl = (await window.ATL_DB.uploadToBucket("intros", pendEnFile, "en")).publicUrl;
            if (pendUrFile) urUrl = (await window.ATL_DB.uploadToBucket("intros", pendUrFile, "ur")).publicUrl;
            const intro_videos = {
              en: { enabled: document.getElementById("enEnabled").checked, url: enUrl },
              ur: { enabled: document.getElementById("urEnabled").checked, url: urUrl }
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
        let pendImg = null;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Service</h3><form id="fAdmSrv" class="form-stack" style="margin-top:12px;">
            <div class="grid-2"><label>Title <input id="asTitle" required /></label><label>Category <select id="asCat">${(d.categories.services || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label></div>
            <div class="grid-2"><label>Fiverr URL <input id="asFiv" type="url" /></label><label>Upwork URL <input id="asUpw" type="url" /></label></div>
            <div class="grid-2"><label>Image URL <input id="asImg" /></label><div class="dropzone" id="dzSrv">Drag &amp; drop image <small id="lblSrv">uploads to media</small><input type="file" id="asImgFile" accept="image/*" style="margin-top:6px;" /></div></div>
            <label>Description <textarea id="asDesc" rows="2" required></textarea></label>
            <button class="btn btn-primary" id="btnSaveSrv" type="submit">Publish Service</button>
          </form><p class="status-msg" id="stSrv"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Action</th></tr>${d.services.map((s) => `<tr><td>${esc(s.title)}</td><td>${esc(s.category)}</td><td><button class="btn btn-danger btn-sm" data-del="services:${s.id}">Delete</button></td></tr>`).join("")}</table></div>`;
        bindDropzone("dzSrv", "asImgFile", "lblSrv", (f) => { pendImg = f; });
        document.getElementById("fAdmSrv").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSaveSrv");
          pulse(btn, "saving", "Publishing...");
          try {
            let image_url = asImg.value.trim();
            if (pendImg) image_url = (await window.ATL_DB.uploadToBucket("media", pendImg, "services")).publicUrl;
            const { error } = await client.from("services").insert({ title: asTitle.value.trim(), category: asCat.value, fiverr_url: asFiv.value.trim(), upwork_url: asUpw.value.trim(), image_url, description: asDesc.value.trim() });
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
        bindRowDeletes("services");
      } else if (mod === "projects") {
        let pendImg = null, pendVid = null;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Project</h3><form id="fAdmPrj" class="form-stack" style="margin-top:12px;">
            <div class="grid-2"><label>Title <input id="apTitle" required /></label><label>Category <select id="apCat">${(d.categories.projects || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label></div>
            <div class="grid-2"><label>Image URL <input id="apImg" /></label><div class="dropzone" id="dzPrj">Drag &amp; drop image <small id="lblPrj">uploads to media</small><input type="file" id="apImgFile" accept="image/*" style="margin-top:6px;" /></div></div>
            <div class="grid-2">
              <label>Video URL <input id="apVid" placeholder="https://... or upload below" /></label>
              <div class="dropzone" id="dzPrjVid">Choose / Drag Video File <small id="lblPrjVid">uploads to media bucket</small><input type="file" id="apVidFile" accept="video/*" style="margin-top:6px;" /></div>
            </div>
            <label>Summary <input id="apDesc" required /></label>
            <div class="grid-2"><label>Problem <input id="apProb" required /></label><label>Solution <input id="apSol" required /></label></div>
            <button class="btn btn-primary" id="btnSavePrj" type="submit">Publish Project</button>
          </form><p class="status-msg" id="stPrj"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Video</th><th>Action</th></tr>${d.projects.map((p) => `<tr><td>${esc(p.title)}</td><td>${esc(p.category)}</td><td>${p.videoUrl ? "Yes" : "None"}</td><td><button class="btn btn-danger btn-sm" data-del="projects:${p.id}">Delete</button></td></tr>`).join("")}</table></div>`;
        bindDropzone("dzPrj", "apImgFile", "lblPrj", (f) => { pendImg = f; });
        bindDropzone("dzPrjVid", "apVidFile", "lblPrjVid", (f) => { pendVid = f; });
        document.getElementById("fAdmPrj").onsubmit = async (e) => {
          e.preventDefault();
          const btn = document.getElementById("btnSavePrj");
          pulse(btn, "saving", "Uploading...");
          try {
            let image_url = apImg.value.trim();
            let video_url = apVid.value.trim();
            if (pendImg) image_url = (await window.ATL_DB.uploadToBucket("media", pendImg, "projects")).publicUrl;
            if (pendVid) video_url = (await window.ATL_DB.uploadToBucket("media", pendVid, "projects-videos")).publicUrl;
            const { error } = await client.from("projects").insert({ title: apTitle.value.trim(), category: apCat.value, image_url, video_url, description: apDesc.value.trim(), problem: apProb.value.trim(), solution: apSol.value.trim() });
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
        bindRowDeletes("projects");
      } else if (mod === "downloads") {
        let pendImg = null, pendFile = null;
        box.innerHTML = `
          <div class="panel" style="margin-bottom:18px;"><h3>Add Lab Download</h3><form id="fAdmDl" class="form-stack" style="margin-top:12px;">
            <div class="grid-3"><label>Title <input id="adTitle" required /></label><label>Category <select id="adCat">${(d.categories.downloads || []).map((c) => `<option>${esc(c)}</option>`).join("")}</select></label><label>Version <input id="adVer" value="1.0" /></label></div>
            <div class="grid-2"><label>Thumb URL <input id="adImg" /></label><div class="dropzone" id="dzDlImg">Drag &amp; drop thumb <small id="lblDlImg">uploads to media</small><input type="file" id="adImgFile" accept="image/*" style="margin-top:6px;" /></div></div>
            <div class="grid-2"><label>External URL <input id="adUrl" type="url" /></label><div class="dropzone" id="dzDlFile">Drag &amp; drop file <small id="lblDlFile">uploads to downloads</small><input type="file" id="adFile" style="margin-top:6px;" /></div></div>
            <label>Description <textarea id="adDesc" rows="2" required></textarea></label>
            <button class="btn btn-primary" id="btnSaveDl" type="submit">Publish Download</button>
          </form><p class="status-msg" id="stDl"></p></div>
          <div class="panel table-wrap"><table><tr><th>Title</th><th>Category</th><th>Action</th></tr>${d.downloads.map((dl) => `<tr><td>${esc(dl.title)}</td><td>${esc(dl.category)}</td><td><button class="btn btn-danger btn-sm" data-del="downloads:${dl.id}">Delete</button></td></tr>`).join("")}</table></div>`;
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
            const { error } = await client.from("downloads").insert({ title: adTitle.value.trim(), category: adCat.value, version: adVer.value.trim(), image_url, external_url, file_path, file_name, description: adDesc.value.trim() });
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
        const { data: leads = [] } = await client.from("leads").select("*").order("created_at", { ascending: false });
        box.innerHTML = `<div class="panel table-wrap"><h3>Leads &amp; Inbox</h3><table style="margin-top:12px;"><tr><th>Name</th><th>Email</th><th>Service</th><th>Message</th><th>Action</th></tr>${
          leads.map((l) => `<tr><td>${esc(l.name)}</td><td>${esc(l.email)}</td><td>${esc(l.service || "")}</td><td>${esc(l.message || "")}</td><td><button class="btn btn-danger btn-sm" data-del="leads:${l.id}">Delete</button></td></tr>`).join("") || `<tr><td colspan="5">No leads yet.</td></tr>`
        }</table></div>`;
        bindRowDeletes("messages");
      } else if (mod === "automation") {
        const au = d.automation || {};
        box.innerHTML = `<div class="panel"><h3>Make.com &amp; Form</h3><form id="fAdmAu" class="form-stack" style="margin-top:12px;">
          <label>Make Webhook <input id="auMake" value="${esc(au.makeWebhook || "")}" /></label>
          <label>Sheet Webhook <input id="auSheet" value="${esc(au.sheetWebhook || "")}" /></label>
          <label>Custom Form Embed URL <input id="auForm" value="${esc(au.customFormUrl || "")}" /></label>
          <div class="toggle-row"><strong>Open Mail Draft After Submit</strong><input type="checkbox" id="auMail" ${au.openMailDraft ? "checked" : ""} /></div>
          <button class="btn btn-primary" type="submit">Save Automation</button>
        </form><p class="status-msg" id="stAu"></p></div>`;
        document.getElementById("fAdmAu").onsubmit = async (e) => {
          e.preventDefault();
          await window.ATL_DB.saveSettingsPatch({
            automation: { makeWebhook: auMake.value.trim(), sheetWebhook: auSheet.value.trim(), customFormUrl: auForm.value.trim(), openMailDraft: auMail.checked }
          }, "Updated automation");
          await window.ATL_APP.refreshAll();
          setStatus("stAu", "Saved.", "ok");
          notify("Automation saved", "ok");
        };
      } else if (mod === "socials") {
        const s = d.socials || {};
        const keys = Object.keys(s);
        box.innerHTML = `<div class="panel"><h3>Socials &amp; Platforms</h3><form id="fAdmSoc" class="form-stack" style="margin-top:12px;">
          ${keys.map((k) => `<div class="toggle-row" style="flex-wrap:wrap;"><strong>${esc(s[k].label || k)}</strong><input data-soc-url="${esc(k)}" value="${esc(s[k].url || "")}" style="flex:1;min-width:200px;" /><input type="checkbox" data-soc-en="${esc(k)}" ${s[k].enabled ? "checked" : ""} /></div>`).join("")}
          <button class="btn btn-primary" type="submit">Save Socials</button>
        </form><p class="status-msg" id="stSoc"></p></div>`;
        document.getElementById("fAdmSoc").onsubmit = async (e) => {
          e.preventDefault();
          const next = { ...s };
          keys.forEach((k) => {
            next[k] = { ...next[k], url: box.querySelector(`[data-soc-url="${k}"]`).value.trim(), enabled: box.querySelector(`[data-soc-en="${k}"]`).checked };
          });
          await window.ATL_DB.saveSettingsPatch({ socials: next }, "Updated social channels");
          await window.ATL_APP.refreshAll();
          setStatus("stSoc", "Saved.", "ok");
          notify("Socials saved", "ok");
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
