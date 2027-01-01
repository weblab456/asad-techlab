(function () {
  const cfg = window.ATL_CONFIG || {};
  const hasConfig =
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.includes("YOUR_SUPABASE_") &&
    !cfg.supabaseAnonKey.includes("YOUR_SUPABASE_");

  const client =
    hasConfig && window.supabase
      ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
      : null;

  const DEFAULT_BG =
    "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85";

  const DEFAULT_STATE = {
    backgrounds: {
      home: DEFAULT_BG,
      services: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=80",
      projects: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=80",
      downloads: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1600&q=80",
      reviews: DEFAULT_BG,
      about: DEFAULT_BG,
      contact: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1600&q=80"
    },
    home: {
      pill: "AI Automation & Systems Studio",
      title: "Autonomous workflows, engineered for real scale.",
      desc: "Production AI agents, webhook pipelines, and responsive web applications built for fast operations and clean handoffs.",
      deckImage: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=1000&q=85",
      deckVideo: ""
    },
    about: {
      name: "asad.techlab",
      role: "AI Automation & Web Engineering",
      photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80",
      bio: "Studio focused on workflow automation, AI agents, API orchestration, and modern web applications.",
      skills: [
        { title: "AI Automation", desc: "Make.com, webhooks, CRM & sheet sync" },
        { title: "AI Agents", desc: "Routing, enrichment & triage flows" },
        { title: "Web Systems", desc: "Responsive UI, portals & dashboards" },
        { title: "Integrations", desc: "Supabase, REST APIs & storage" }
      ]
    },
    categories: {
      services: ["AI Automation", "AI Agents", "Workflows", "Web Development"],
      projects: ["AI Agents", "Automation", "Web Apps"],
      downloads: ["Tools", "Templates", "Software"]
    },
    socials: {
      email: { enabled: true, label: "Email", url: "asad.techlab7@gmail.com", icon: "fa-solid fa-envelope" },
      whatsapp: { enabled: true, label: "WhatsApp", url: "", icon: "fa-brands fa-whatsapp" },
      fiverr: { enabled: true, label: "Fiverr", url: "https://www.fiverr.com", icon: "fa-solid fa-briefcase" },
      upwork: { enabled: false, label: "Upwork", url: "https://www.upwork.com", icon: "fa-solid fa-globe" },
      linkedin: { enabled: true, label: "LinkedIn", url: "https://www.linkedin.com", icon: "fa-brands fa-linkedin-in" },
      github: { enabled: true, label: "GitHub", url: "https://github.com", icon: "fa-brands fa-github" },
      instagram: { enabled: false, label: "Instagram", url: "https://www.instagram.com", icon: "fa-brands fa-instagram" },
      facebook: { enabled: false, label: "Facebook", url: "https://www.facebook.com", icon: "fa-brands fa-facebook-f" },
      tiktok: { enabled: false, label: "TikTok", url: "https://www.tiktok.com", icon: "fa-brands fa-tiktok" },
      youtube: { enabled: false, label: "YouTube", url: "https://www.youtube.com", icon: "fa-brands fa-youtube" },
      x: { enabled: false, label: "X", url: "https://x.com", icon: "fa-brands fa-x-twitter" },
      telegram: { enabled: false, label: "Telegram", url: "https://t.me", icon: "fa-brands fa-telegram" },
      discord: { enabled: false, label: "Discord", url: "https://discord.com", icon: "fa-brands fa-discord" }
    },
    customSocials: [],
    fabItems: [],
    automation: {
      makeWebhook: "",
      sheetWebhook: "",
      customFormUrl: "",
      openMailDraft: true,
      leadDelivery: "inbox"
    },
    introVideos: {
      en: { enabled: false, url: "", poster: "" },
      ur: { enabled: false, url: "", poster: "" }
    },
    reviewsEnabled: true,
    reviews: [],
    services: [],
    projects: [],
    downloads: [],
    faqs: [],
    leads: [],
    logs: []
  };

  function cloneState(obj) {
    if (typeof structuredClone === "function") return structuredClone(obj);
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeSettings(row) {
    if (!row) return cloneState(DEFAULT_STATE);
    return {
      ...cloneState(DEFAULT_STATE),
      backgrounds: { ...DEFAULT_STATE.backgrounds, ...(row.backgrounds || {}) },
      home: { ...DEFAULT_STATE.home, ...(row.home || {}) },
      about: { ...DEFAULT_STATE.about, ...(row.about || {}) },
      categories: { ...DEFAULT_STATE.categories, ...(row.categories || {}) },
      socials: { ...DEFAULT_STATE.socials, ...(row.socials || {}) },
      customSocials: Array.isArray(row.custom_socials) ? row.custom_socials : [],
      fabItems: Array.isArray(row.fab_items) ? row.fab_items : [],
      automation: { ...DEFAULT_STATE.automation, ...(row.automation || {}) },
      introVideos: {
        en: { ...DEFAULT_STATE.introVideos.en, ...(row.intro_videos?.en || {}) },
        ur: { ...DEFAULT_STATE.introVideos.ur, ...(row.intro_videos?.ur || {}) }
      },
      reviewsEnabled: typeof row.reviews_enabled === "boolean" ? row.reviews_enabled : true
    };
  }

  async function safeSelect(queryFn, fallback = []) {
    try {
      const { data, error } = await queryFn();
      if (error) return fallback;
      return data || fallback;
    } catch {
      return fallback;
    }
  }

  async function loadPublicData() {
    const state = cloneState(DEFAULT_STATE);
    if (!client) return state;

    const [settingsRows, srvData, prjData, dlData, faqData, revData] = await Promise.all([
      safeSelect(() => client.from("site_settings").select("*").eq("id", "main").limit(1), []),
      safeSelect(() => client.from("services").select("*").order("created_at", { ascending: false }), []),
      safeSelect(() => client.from("projects").select("*").order("created_at", { ascending: false }), []),
      safeSelect(() => client.from("downloads").select("*").order("created_at", { ascending: false }), []),
      safeSelect(() => client.from("faqs").select("*").order("created_at", { ascending: false }), []),
      safeSelect(() => client.from("reviews").select("*").order("created_at", { ascending: false }), [])
    ]);

    const merged = mergeSettings(settingsRows[0] || null);
    Object.assign(state, merged);
    state.services = srvData.map((r) => ({
      id: r.id,
      category: r.category,
      title: r.title,
      desc: r.description,
      price: r.price || "",
      websiteUrl: r.website_url || "",
      image: r.image_url,
      gallery: Array.isArray(r.gallery) ? r.gallery : [],
      fiverrUrl: r.fiverr_url,
      upworkUrl: r.upwork_url
    }));
    state.projects = prjData.map((r) => ({
      id: r.id,
      category: r.category,
      title: r.title,
      desc: r.description,
      problem: r.problem,
      solution: r.solution,
      budget: r.budget || "",
      websiteUrl: r.website_url || "",
      fiverrUrl: r.fiverr_url || "",
      image: r.image_url,
      videoUrl: r.video_url,
      gallery: Array.isArray(r.gallery) ? r.gallery : []
    }));
    state.downloads = dlData.map((r) => ({
      id: r.id,
      category: r.category,
      title: r.title,
      desc: r.description,
      version: r.version,
      websiteUrl: r.website_url || "",
      image: r.image_url,
      url: r.external_url,
      filePath: r.file_path,
      fileName: r.file_name
    }));
    state.faqs = faqData.map((r) => ({
      id: r.id,
      q: r.question,
      a: r.answer
    }));
    state.reviews = revData.map((r) => ({
      id: r.id,
      clientName: r.client_name,
      roleOrCompany: r.role_or_company || "",
      rating: Number(r.rating) || 5,
      comment: r.comment || "",
      avatarUrl: r.avatar_url || "",
      targetType: r.target_type || "general",
      downloadId: r.download_id || "",
      isApproved: Boolean(r.is_approved)
    }));
    return state;
  }

  async function signInAdmin(email, password) {
    if (!client) throw new Error("Supabase config is missing in js/config.js.");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const { data: adminRow, error: adminErr } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (adminErr || !adminRow) {
      await client.auth.signOut();
      throw new Error("This account is not authorized as admin.");
    }
    return data.user;
  }

  async function signOutAdmin() {
    if (!client) return;
    await client.auth.signOut();
  }

  async function getSessionUser() {
    if (!client) return null;
    const { data } = await client.auth.getSession();
    const user = data?.session?.user || null;
    if (!user) return null;
    const { data: adminRow } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    return adminRow ? user : null;
  }

  async function uploadToBucket(bucket, file, folder = "") {
    if (!client) throw new Error("Supabase config is missing in js/config.js.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${folder ? folder + "/" : ""}${Date.now()}-${safeName}`;
    const { error } = await client.storage.from(bucket).upload(path, file, { upsert: false });
    if (error) throw error;
    const { data } = client.storage.from(bucket).getPublicUrl(path);
    return { path, publicUrl: data.publicUrl };
  }

  async function writeLog(action) {
    if (!client) return;
    const user = await getSessionUser();
    if (!user) return;
    await client.from("activity_logs").insert({ action, actor_email: user.email || "" });
  }

  async function saveSettingsPatch(patch, logAction) {
    if (!client) throw new Error("Supabase config is missing in js/config.js.");
    const cleanPatch = { ...patch };
    if (Array.isArray(cleanPatch.fabItems) && !Array.isArray(cleanPatch.fab_items)) {
      cleanPatch.fab_items = cleanPatch.fabItems;
    }
    delete cleanPatch.fabItems;
    if ("fab_items" in cleanPatch && !Array.isArray(cleanPatch.fab_items)) {
      cleanPatch.fab_items = [];
    }
    const payload = { id: "main", ...cleanPatch, updated_at: new Date().toISOString() };
    const { error } = await client.from("site_settings").upsert(payload, { onConflict: "id" });
    if (error) throw error;
    if (logAction) await writeLog(logAction);
  }

  async function submitLead(lead) {
    if (!client) throw new Error("Supabase config is missing in js/config.js.");
    const { error } = await client.from("leads").insert({
      name: lead.name,
      email: lead.email,
      country: lead.country,
      phone: lead.phone,
      service: lead.service,
      budget: lead.budget,
      source_type: lead.source_type || "general",
      source_title: lead.source_title || "",
      source_url: lead.source_url || "",
      message: lead.msg
    });
    if (error) throw error;
  }

  async function trackEvent() {
    // Analytics currently stored client-side in app.js (localStorage).
    // Hook for future Supabase analytics table insert if needed.
    return true;
  }

  window.ATL_DB = {
    client,
    hasConfig,
    DEFAULT_BG,
    DEFAULT_STATE,
    loadPublicData,
    signInAdmin,
    signOutAdmin,
    getSessionUser,
    uploadToBucket,
    writeLog,
    saveSettingsPatch,
    submitLead,
    trackEvent
  };
})();