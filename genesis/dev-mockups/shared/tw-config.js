/* The Tailwind theme of genesis/web/tailwind.config.ts (v0.87.0), for the Play CDN, so mockup classes port 1:1.
   Refreshed for 60-03 (v0.86.1) and 61-03 (v0.87.0: the spring easings and durations). `nav` is mockup-only
   (mockups A and C). Not copied: `spacing.banner` (--instance-banner-h; no mockup shows the instance banner). */
tailwind.config = {
  darkMode: ["class", ".theme-dark"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        "surface-1": "var(--surface-1)",
        "surface-2": "var(--surface-2)",
        "surface-3": "var(--surface-3)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        fg: "var(--fg)",
        "fg-muted": "var(--fg-muted)",
        "fg-subtle": "var(--fg-subtle)",
        primary: { DEFAULT: "var(--primary)", fg: "var(--primary-fg)", subtle: "var(--primary-subtle)", "on-subtle": "var(--primary-on-subtle)" },
        secondary: { DEFAULT: "var(--secondary)", fg: "var(--secondary-fg)" },
        accent: "var(--accent)",
        success: { DEFAULT: "var(--success)", subtle: "var(--success-subtle)", "on-subtle": "var(--success-on-subtle)" },
        warning: { DEFAULT: "var(--warning)", subtle: "var(--warning-subtle)", "on-subtle": "var(--warning-on-subtle)" },
        danger: { DEFAULT: "var(--danger)", subtle: "var(--danger-subtle)", "on-subtle": "var(--danger-on-subtle)" },
        info: { DEFAULT: "var(--info)", subtle: "var(--info-subtle)", "on-subtle": "var(--info-on-subtle)" },
        focus: "var(--focus)",
        rail: {
          DEFAULT: "var(--rail-bg)", fg: "var(--rail-fg)", label: "var(--rail-label)", hover: "var(--rail-hover)",
          active: "var(--rail-active)", line: "var(--rail-line)", on: "var(--rail-on)", dot: "var(--rail-dot)",
        },
        float: { DEFAULT: "var(--float-bg)", border: "var(--float-border)" },
        "doc-canvas": "var(--doc-canvas)",
        hero: {
          fg: "var(--hero-fg)", muted: "var(--hero-muted)", subtle: "var(--hero-subtle)",
          glass: "var(--hero-glass)", "glass-strong": "var(--hero-glass-strong)",
          line: "var(--hero-line)", "line-faint": "var(--hero-line-faint)", "line-strong": "var(--hero-line-strong)",
          blob: "var(--hero-blob)", "blob-faint": "var(--hero-blob-faint)", tile: "var(--hero-tile)",
          ok: "var(--hero-ok)", warn: "var(--hero-warn)",
        },
        scrim: "var(--scrim)",
        count: { DEFAULT: "var(--count-bg)", fg: "var(--count-fg)" },
        "instance-banner": { DEFAULT: "var(--instance-banner-bg)", fg: "var(--instance-banner-fg)" },
        tile: Object.fromEntries(Array.from({ length: 8 }, (_, n) => [[`${n}`, `var(--tile-${n}-bg)`], [`${n}-fg`, `var(--tile-${n}-fg)`]]).flat()),
        nav: { DEFAULT: "var(--nav)", active: "var(--nav-active)" },
      },
      borderRadius: { sm: "6px", md: "8px", lg: "14px", xl: "18px", "2xl": "22px" },
      boxShadow: { e1: "var(--shadow-e1)", e2: "var(--shadow-e2)", e3: "var(--shadow-e3)" },
      fontFamily: {
        sans: ["Poppins", "Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      // 61-03: the chat's three springs (v0.87.0, 60-10 §4); the values live in tokens.css as in the app's index.css.
      transitionTimingFunction: {
        standard: "cubic-bezier(.2,0,0,1)",
        "spring-disclose": "var(--spring-disclose)", "spring-panel": "var(--spring-panel)", "spring-pop": "var(--spring-pop)",
      },
      transitionDuration: {
        fast: "120ms", base: "200ms", slow: "320ms",
        "spring-disclose": "var(--dur-disclose)", "spring-panel": "var(--dur-panel)", "spring-pop": "var(--dur-pop)",
      },
    },
  },
};
