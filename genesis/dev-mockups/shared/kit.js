/*
 * The shared mockup kit: icons (lucide paths, the set Genesis uses), mock data shaped like the real API
 * (GET /applications, /home, /notifications, /runs), and the "Mockup controls" panel (theme, brand, font, data state).
 * Plain JS (no JSX) so it loads from file:// without a bundler. Exposed as window.GX.
 */
(function () {
  const h = React.createElement;

  // ── Icons (lucide, 24×24, stroke 2) ─────────────────────────────────────────────────────────────────────────
  const ICONS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    kanban: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
    chat: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    calendar: '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/>',
    workflow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    library: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
    settings: '<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    updown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
    xcircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    app: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
    crosshair: '<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>',
    layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
    book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    slash: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="m15 7-6 10"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    git: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v1a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9"/><path d="M6 15V9"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  };

  function Icon({ name, className = "h-4 w-4", strokeWidth = 2, fill = "none" }) {
    return h("svg", {
      viewBox: "0 0 24 24", fill, stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round",
      className: "shrink-0 " + className, "aria-hidden": true, dangerouslySetInnerHTML: { __html: ICONS[name] || "" },
    });
  }

  const cn = (...a) => a.filter(Boolean).join(" ");

  // ── Mock data (shaped like GET /applications, /home, /notifications, /runs) ────────────────────────────────
  const APPS = [
    { id: "vo", name: "Vendor Onboarding", release: null, sync: "failed", syncAgo: "2 h ago", regression: "running", features: 2, stories: 1, activity: "2 h ago", objects: 942, bundles: 77, orphaned: 12, pinned: true, trend: [2, 3, 1, 4, 6, 3, 5, 7, 4, 2, 6, 8, 5, 3] },
    { id: "cl", name: "Contract Lifecycle", release: "2026.4", sync: "synced", syncAgo: "1 h ago", regression: "failed", features: 6, stories: 14, activity: "1 h ago", objects: 2104, bundles: 173, orphaned: 53, pinned: false, trend: [5, 6, 8, 7, 9, 12, 10, 8, 11, 13, 9, 12, 14, 11] },
    { id: "gss", name: "AS GSS Full Application", release: null, sync: "synced", syncAgo: "3 d ago", regression: "error", features: 5, stories: 11, activity: "3 d ago", objects: 2782, bundles: 226, orphaned: 0, pinned: false, trend: [6, 5, 4, 3, 2, 2, 1, 1, 0, 0, 1, 0, 0, 0] },
    { id: "cm", name: "Case Management", release: "R2026.11", sync: "synced", syncAgo: "2 h ago", regression: "passed", features: 3, stories: 6, activity: "30 min ago", objects: 1406, bundles: 118, orphaned: 35, pinned: true, trend: [3, 4, 6, 5, 7, 6, 8, 9, 7, 10, 11, 9, 12, 13] },
    { id: "gp", name: "Grants Portal", release: "v3.2", sync: "synced", syncAgo: "2 h ago", regression: "blocked", features: 0, stories: 0, activity: "6 d ago", objects: 611, bundles: 49, orphaned: 0, pinned: false, trend: [1, 0, 2, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0] },
    { id: "ci", name: "Claims Intake", release: null, sync: "syncing", syncAgo: "2 min ago", regression: null, features: 4, stories: 9, activity: "2 min ago", objects: 1873, bundles: 154, orphaned: 71, pinned: true, trend: [2, 4, 3, 5, 6, 8, 7, 9, 8, 6, 9, 11, 10, 12] },
    { id: "pr", name: "Procurement Requests", release: "R12", sync: "synced", syncAgo: "3 h ago", regression: null, features: 1, stories: 2, activity: "4 h ago", objects: 733, bundles: 58, orphaned: 0, pinned: false, trend: [1, 2, 1, 3, 2, 2, 3, 1, 2, 3, 2, 4, 3, 2] },
    { id: "eo", name: "Employee Onboarding", release: null, sync: "synced", syncAgo: "1 d ago", regression: null, features: 1, stories: 0, activity: "1 d ago", objects: 528, bundles: 41, orphaned: 9, pinned: false, trend: [0, 1, 1, 0, 2, 1, 0, 1, 0, 1, 2, 1, 0, 1] },
    { id: "fi", name: "Field Inspections", release: null, sync: "synced", syncAgo: "9 d ago", regression: null, features: 0, stories: 0, activity: null, objects: 389, bundles: 30, orphaned: 0, pinned: false, trend: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { id: "cc", name: "Customer Complaints", release: null, sync: "never", syncAgo: null, regression: null, features: 0, stories: 0, activity: null, objects: 1156, bundles: 92, orphaned: 16, pinned: false, trend: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  ];

  /** One health per app, worst first: the same rule as app-signals.ts needsAttention(), plus the softer states. */
  function health(app) {
    if (app.sync === "failed") return { tone: "danger", label: "Sync failed", rank: 0 };
    if (app.regression === "failed") return { tone: "danger", label: "Regression failed", rank: 0 };
    if (app.regression === "error") return { tone: "danger", label: "Regression error", rank: 0 };
    if (app.regression === "blocked") return { tone: "warning", label: "Regression blocked", rank: 1 };
    if (app.sync === "never") return { tone: "warning", label: "Never synced", rank: 1 };
    if (app.sync === "syncing") return { tone: "info", label: "Syncing…", rank: 2 };
    if (app.regression === "running") return { tone: "info", label: "Regression running", rank: 2 };
    return { tone: "success", label: "Healthy", rank: 3 };
  }

  const NEEDS_YOU = [
    { id: 1, kind: "gate", title: "Approve the design for GNS_000142", detail: "Vendor scoring rules · story-design-analysis", app: "Vendor Onboarding", waited: "18 min", action: "Review gate" },
    { id: 2, kind: "pre_mutation", title: "Confirm implementation of GNS_000139", detail: "Rollback document ready · story-implementation", app: "Case Management", waited: "2 h", action: "Review & confirm" },
    { id: 3, kind: "failed", title: "KB sync failed", detail: "Dev MCP timed out after 120 s on export", app: "Vendor Onboarding", waited: "2 h", action: "Retry sync" },
    { id: 4, kind: "regression", title: "Regression pack failed: 3 of 41 scenarios", detail: "TS-0031 Renewal approval · TS-0034 Amendments · +1", app: "Contract Lifecycle", waited: "1 h", action: "Open results" },
  ];

  const RUNNING = [
    { id: "r-4821", workflow: "Technical design", app: "Claims Intake", node: "Decompose workstreams", step: 5, of: 9, elapsed: "12 min", credits: "3.4" },
    { id: "r-4819", workflow: "Regression pack", app: "Vendor Onboarding", node: "TS-0012 Supplier invite", step: 17, of: 26, elapsed: "31 min", credits: "0.0" },
  ];

  const RECENTS = [
    { type: "story", icon: "kanban", title: "GNS_000142 · Vendor scoring rules", app: "Vendor Onboarding", meta: "Design · awaiting you", tone: "warning" },
    { type: "feature", icon: "bulb", title: "Renewal reminders", app: "Contract Lifecycle", meta: "Spec · draft · edited 20 min ago", tone: "info" },
    { type: "run", icon: "rocket", title: "Technical design", app: "Claims Intake", meta: "Running · step 5 of 9", tone: "primary" },
    { type: "chat", icon: "chat", title: "Why did the Vendor Onboarding sync fail?", app: "Vendor Onboarding", meta: "Chat · yesterday", tone: "info" },
    { type: "doc", icon: "file", title: "Case intake BRD v4", app: "Case Management", meta: "Document · 2 d ago", tone: "info" },
  ];

  const ACTIVITY = [
    { when: "Today", items: [
      { icon: "check", tone: "success", text: "Story GNS_000140 moved to Done", app: "Case Management", ago: "12 min" },
      { icon: "rocket", tone: "primary", text: "Technical design started", app: "Claims Intake", ago: "14 min" },
      { icon: "xcircle", tone: "danger", text: "Regression pack failed (3 of 41)", app: "Contract Lifecycle", ago: "1 h" },
      { icon: "xcircle", tone: "danger", text: "KB sync failed", app: "Vendor Onboarding", ago: "2 h" },
      { icon: "bulb", tone: "info", text: "Spec finalized: Intake triage", app: "Claims Intake", ago: "3 h" },
    ] },
    { when: "Yesterday", items: [
      { icon: "kanban", tone: "info", text: "4 stories finalized from the breakdown", app: "Contract Lifecycle", ago: "18:40" },
      { icon: "refresh", tone: "success", text: "KB sync: 38 objects changed", app: "Case Management", ago: "09:00" },
    ] },
  ];

  const BOARDS = [
    { app: "Case Management", total: 6, attention: 1 },
    { app: "Contract Lifecycle", total: 14, attention: 0 },
    { app: "Vendor Onboarding", total: 1, attention: 1 },
    { app: "Claims Intake", total: 9, attention: 0 },
    { app: "AS GSS Full Application", total: 11, attention: 0 },
  ];

  const WEEK = { runs: 512, runsDelta: "+12%", success: "71.8%", successDetail: "352 of 490", duration: "1h 54m", credits: "2.5K", provenance: "partial", spark: [42, 61, 55, 80, 74, 96, 104] };
  const USER = { name: "Ram", email: "solutions.engineer@appian.com", initials: "RU" };
  const SHELL = { env: "MergeAssist Dev", envReachable: true, version: "0.85.0", update: "0.86.0" };

  // ── Mockup state (theme, brand, font, data), shared across components ───────────────────────────────────────
  const KEY = "gx-mock-v1";
  let state = Object.assign({ theme: "light", brand: "indigo", font: "poppins", data: "busy", search: "float", notif: "corner", palette: "indigo" }, JSON.parse(localStorage.getItem(KEY) || "{}"));
  const subs = new Set();
  function apply() {
    const r = document.documentElement;
    r.classList.toggle("theme-dark", state.theme === "dark");
    r.classList.toggle("theme-light", state.theme !== "dark");
    r.dataset.brand = state.brand;
    r.dataset.font = state.font;
    if (window.GX_PALETTES) r.dataset.palette = state.palette;
  }
  apply();
  function set(patch) { state = Object.assign({}, state, patch); localStorage.setItem(KEY, JSON.stringify(state)); apply(); subs.forEach((f) => f()); }
  function useMock() {
    return [React.useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state), set];
  }

  /** The data for the current data state: busy (the default), all clear, or first run (nothing tracked yet). */
  function useData() {
    const [s] = useMock();
    if (s.data === "first") return { apps: [], needsYou: [], running: [], recents: [], activity: [], boards: [], week: null, first: true };
    if (s.data === "clear") return { apps: APPS.map((a) => Object.assign({}, a, a.sync === "failed" ? { sync: "synced" } : {}, ["failed", "error"].includes(a.regression) ? { regression: "passed" } : {})), needsYou: [], running: RUNNING.slice(0, 1), recents: RECENTS.slice(1), activity: ACTIVITY, boards: BOARDS, week: WEEK };
    return { apps: APPS, needsYou: NEEDS_YOU, running: RUNNING, recents: RECENTS, activity: ACTIVITY, boards: BOARDS, week: WEEK };
  }

  function Seg({ label, value, options, onChange }) {
    return h("div", { className: "flex items-center justify-between gap-3" },
      h("span", { className: "text-[11px] font-medium text-fg-subtle" }, label),
      h("div", { role: "group", "aria-label": label, className: "inline-flex rounded-md bg-surface-2 p-0.5" },
        options.map(([v, l]) => h("button", {
          key: v, type: "button", "aria-pressed": value === v, onClick: () => onChange(v),
          className: cn("rounded px-2 py-0.5 text-[11px] font-medium", value === v ? "bg-surface-1 text-fg shadow-e1" : "text-fg-muted hover:text-fg"),
        }, l))));
  }

  /** The colour themes: a copy of genesis/web/src/styles/themes.ts THEMES (v0.86.1, unchanged in v0.87.0; tokens.css `[data-palette]`). */
  const PALETTES = [
    { id: "indigo", name: "Indigo", brand: "#4f46e5", rail: "#181b34", note: "Today's brand, with a deep indigo rail." },
    { id: "appian", name: "Appian", brand: "#2322f0", rail: "#0e1638", note: "Appian blue on an Appian navy rail.", darkPrimaryMix: 52 },
    { id: "ocean", name: "Ocean", brand: "#0e7490", rail: "#0c2530", note: "Calm cyan on a deep teal rail." },
    { id: "forest", name: "Forest", brand: "#047857", rail: "#0d241d", note: "Emerald on a pine rail." },
    { id: "plum", name: "Plum", brand: "#7c3aed", rail: "#1e1433", note: "Violet on an aubergine rail." },
    { id: "ember", name: "Ember", brand: "#ba3e0c", rail: "#24150f", note: "Burnt orange on an espresso rail." },
    { id: "graphite", name: "Graphite", brand: "#245fe2", rail: "#17191e", note: "A neutral charcoal rail with a blue accent." },
  ];

  /** The floating "Mockup controls" panel (not part of any design). */
  function MockControls({ note, extras = [], pos, palettes }) {
    const [s, setS] = useMock();
    const [open, setOpen] = React.useState(false);
    return h("div", { className: "fixed z-[60]", style: pos || { right: 16, bottom: 16 } },
      open && h("div", { className: "anim-in mb-2 w-72 space-y-2.5 rounded-xl border border-border bg-surface-1 p-3 shadow-e3" },
        h("div", { className: "flex items-center justify-between" },
          h("span", { className: "text-xs font-semibold text-fg" }, "Mockup controls"),
          h("a", { href: "index.html", className: "text-[11px] font-medium text-primary hover:underline" }, "All directions")),
        h(Seg, { label: "Theme", value: s.theme, options: [["light", "Light"], ["dark", "Dark"]], onChange: (v) => setS({ theme: v }) }),
        palettes
          ? h("div", { className: "flex items-center justify-between gap-3" },
              h("span", { className: "text-[11px] font-medium text-fg-subtle" }, "Colours"),
              h("div", { role: "group", "aria-label": "Colour theme", className: "flex gap-1" },
                PALETTES.map((p) => h("button", {
                  key: p.id, type: "button", title: p.name, "aria-label": p.name, "aria-pressed": s.palette === p.id, onClick: () => setS({ palette: p.id }),
                  className: cn("grid h-6 w-6 place-items-center rounded-full", s.palette === p.id && "ring-2 ring-[var(--focus)] ring-offset-1 ring-offset-[var(--surface-1)]"),
                  style: { background: `linear-gradient(135deg, ${p.rail} 50%, ${p.brand} 50%)` },
                }))))
          : h(Seg, { label: "Brand", value: s.brand, options: [["indigo", "Indigo"], ["appian", "Appian blue"]], onChange: (v) => setS({ brand: v }) }),
        h(Seg, { label: "Font", value: s.font, options: [["poppins", "Poppins"], ["inter", "Inter"]], onChange: (v) => setS({ font: v }) }),
        h(Seg, { label: "Data", value: s.data, options: [["busy", "Busy"], ["clear", "All clear"], ["first", "First run"]], onChange: (v) => setS({ data: v }) }),
        extras.map((x) => h(Seg, { key: x.key, label: x.label, value: s[x.key], options: x.options, onChange: (v) => setS({ [x.key]: v }) })),
        note && h("p", { className: "border-t border-border pt-2 text-[11px] leading-relaxed text-fg-subtle" }, note)),
      h("button", {
        type: "button", onClick: () => setOpen(!open), "aria-expanded": open,
        className: "flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 py-1.5 text-xs font-medium text-fg-muted shadow-e2 hover:text-fg",
      }, h(Icon, { name: "settings", className: "h-3.5 w-3.5" }), "Mockup"));
  }

  // ── Small shared pieces ──────────────────────────────────────────────────────────────────────────────────────
  const TONE_TEXT = { success: "text-success", warning: "text-warning", danger: "text-danger", info: "text-info", primary: "text-primary" };
  const TONE_BG = { success: "bg-success", warning: "bg-warning", danger: "bg-danger", info: "bg-info", primary: "bg-primary" };
  const TONE_SUBTLE = { success: "bg-success-subtle", warning: "bg-warning-subtle", danger: "bg-danger-subtle", info: "bg-info-subtle", primary: "bg-primary-subtle" };

  function Dot({ tone, className = "" }) {
    return h("span", { className: cn("inline-block h-2 w-2 shrink-0 rounded-full", TONE_BG[tone], className), "aria-hidden": true });
  }

  /** A health marker that never relies on colour alone: a shape per tone (WCAG 1.4.1). */
  function HealthIcon({ tone, className = "h-4 w-4" }) {
    const name = tone === "danger" ? "xcircle" : tone === "warning" ? "alert" : tone === "info" ? "refresh" : "check";
    return h("span", { className: TONE_TEXT[tone] }, h(Icon, { name, className }));
  }

  function Badge({ tone = "info", children, className = "" }) {
    return h("span", { className: cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", TONE_SUBTLE[tone], TONE_TEXT[tone], className) }, children);
  }

  function Kbd({ children }) {
    return h("kbd", { className: "rounded border border-border bg-surface-1 px-1.5 font-sans text-[10px] font-medium text-fg-subtle" }, children);
  }

  function GenesisMark({ size = 32 }) {
    return h("span", {
      className: "grad-brand grid shrink-0 place-items-center rounded-[10px] font-bold text-white shadow-e1",
      style: { width: size, height: size, fontSize: size * 0.5 }, "aria-hidden": true,
    }, "G");
  }

  /** An app's initials tile, its hue taken from the name so every app keeps one colour: the shipped token list
   *  --tile-0..7-{bg,fg} and the same hash as web/src/shared/ui/app-tile-hue.ts (58-03). */
  function AppTile({ name, size = 28 }) {
    let n = 0; for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 997;
    const hue = n % 8;
    const initials = name.split(/\s+/).filter((w) => /[A-Za-z]/.test(w[0])).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    return h("span", {
      className: "grid shrink-0 place-items-center rounded-lg font-semibold",
      style: { width: size, height: size, fontSize: Math.round(size * 0.38), background: `var(--tile-${hue}-bg)`, color: `var(--tile-${hue}-fg)` }, "aria-hidden": true,
    }, initials);
  }

  function Sparkline({ data, width = 120, height = 32, className = "text-primary", fill = true }) {
    const max = Math.max(1, ...data);
    const step = width / (data.length - 1);
    const pts = data.map((v, i) => [i * step, height - 2 - (v / max) * (height - 4)]);
    const d = pts.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
    return h("svg", { width, height, viewBox: `0 0 ${width} ${height}`, className, "aria-hidden": true },
      fill && h("path", { d: d + ` L ${width} ${height} L 0 ${height} Z`, fill: "currentColor", opacity: 0.12 }),
      h("path", { d, fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinejoin: "round", strokeLinecap: "round" }));
  }

  /** ⌘/Ctrl + key → fn. */
  function useHotkey(key, fn) {
    React.useEffect(() => {
      const on = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === key) { e.preventDefault(); fn(); } };
      window.addEventListener("keydown", on);
      return () => window.removeEventListener("keydown", on);
    }, [key, fn]);
  }

  /** A minimal ⌘K palette, the same in every direction (the real one is shared/layout/CommandPalette.tsx). */
  function Palette({ open, onClose, items }) {
    const [q, setQ] = React.useState("");
    React.useEffect(() => { if (!open) setQ(""); }, [open]);
    React.useEffect(() => {
      if (!open) return undefined;
      const on = (e) => { if (e.key === "Escape") onClose(); };
      window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on);
    }, [open, onClose]);
    if (!open) return null;
    const groups = [
      ["Go to", items],
      ["Applications", APPS.map((a) => ({ label: a.name, icon: "app" }))],
      ["Actions", [{ label: "Add application", icon: "plus" }, { label: "Run a workflow…", icon: "play" }, { label: "Ask Genesis in Chat", icon: "sparkles" }, { label: "Toggle theme", icon: "moon" }]],
    ].map(([g, list]) => [g, list.filter((i) => i.label.toLowerCase().includes(q.toLowerCase()))]).filter(([, l]) => l.length);
    return h("div", { className: "fixed inset-0 z-50 flex items-start justify-center bg-black/30 pt-[14vh] backdrop-blur-[2px]", onClick: onClose },
      h("div", { role: "dialog", "aria-label": "Command palette", className: "anim-in w-[560px] max-w-[92vw] overflow-hidden rounded-xl border border-border bg-surface-1 shadow-e3", onClick: (e) => e.stopPropagation() },
        h("div", { className: "flex items-center gap-2 border-b border-border px-4" },
          h(Icon, { name: "search", className: "h-4 w-4 text-fg-subtle" }),
          h("input", { autoFocus: true, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search pages, applications, actions…", className: "h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle" }),
          h(Kbd, null, "Esc")),
        h("div", { className: "max-h-[50vh] overflow-y-auto p-2" },
          groups.map(([g, list]) => h("div", { key: g, className: "mb-1" },
            h("div", { className: "px-2 pb-1 pt-2 text-[11px] font-semibold text-fg-subtle" }, g),
            list.slice(0, 6).map((i) => h("button", { key: i.label, type: "button", onClick: onClose, className: "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-fg-muted hover:bg-surface-2 hover:text-fg" },
              h(Icon, { name: i.icon, className: "h-4 w-4" }), i.label)))))));
  }

  /** First run (no applications yet): a short setup checklist instead of empty widgets. The first two steps read the
   *  real preflight / shell-status facts; the rest are the product's own first actions. */
  function Onboarding({ onAdd }) {
    const steps = [
      { done: true, title: "Connect a dev environment", detail: "MergeAssist Dev is reachable", cta: null },
      { done: true, title: "Sign in to Kiro", detail: USER.email, cta: null },
      { done: false, title: "Add your first application", detail: "Genesis syncs it into the local knowledge base (about 2 minutes).", cta: "Add application", primary: true },
      { done: false, title: "Install workflows", detail: "Pick the workflows your role uses from the Catalog.", cta: "Open Catalog" },
      { done: false, title: "Ask Genesis something", detail: "Chat answers from the knowledge base and your documents.", cta: "Open Chat" },
    ];
    const done = steps.filter((s) => s.done).length;
    return h("section", { "aria-label": "Set up Genesis", className: "anim-in rounded-xl border border-border bg-surface-1 p-6" },
      h("div", { className: "flex flex-wrap items-end justify-between gap-3" },
        h("div", null,
          h("h2", { className: "text-base font-semibold text-fg" }, "Set up Genesis"),
          h("p", { className: "mt-0.5 text-sm text-fg-muted" }, `${done} of ${steps.length} done. Add an application to unlock the rest of Home.`)),
        h("div", { className: "h-1.5 w-48 overflow-hidden rounded-full bg-surface-2", role: "progressbar", "aria-valuenow": done, "aria-valuemin": 0, "aria-valuemax": steps.length, "aria-label": "Setup progress" },
          h("div", { className: "h-full rounded-full bg-primary", style: { width: `${(done / steps.length) * 100}%` } }))),
      h("ol", { className: "mt-5 divide-y divide-border" },
        steps.map((s, i) => h("li", { key: s.title, className: "flex items-center gap-4 py-3" },
          s.done
            ? h("span", { className: "grid h-7 w-7 place-items-center rounded-full bg-success-subtle text-success" }, h(Icon, { name: "tick", className: "h-4 w-4" }))
            : h("span", { className: "grid h-7 w-7 place-items-center rounded-full border border-border-strong text-xs font-semibold text-fg-muted" }, i + 1),
          h("div", { className: "min-w-0 flex-1" },
            h("div", { className: cn("text-sm font-medium", s.done ? "text-fg-muted line-through decoration-fg-subtle" : "text-fg") }, s.title),
            h("div", { className: "truncate text-xs text-fg-subtle" }, s.detail)),
          s.cta && h("button", { type: "button", onClick: s.primary ? onAdd : undefined,
            className: cn("h-8 rounded-lg px-3 text-sm font-medium", s.primary ? "bg-primary text-primary-fg hover:opacity-90" : "border border-border bg-surface-1 text-fg hover:bg-surface-2") }, s.cta)))));
  }

  window.GX = {
    Onboarding, PALETTES,
    h, cn, Icon, ICONS, APPS, health, NEEDS_YOU, RUNNING, RECENTS, ACTIVITY, BOARDS, WEEK, USER, SHELL,
    useMock, useData, MockControls, Dot, HealthIcon, Badge, Kbd, GenesisMark, AppTile, Sparkline, useHotkey, Palette,
    TONE_TEXT, TONE_BG, TONE_SUBTLE,
  };
})();
