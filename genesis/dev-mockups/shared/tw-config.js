/* The Tailwind theme of genesis/web/tailwind.config.ts, for the Play CDN, so mockup classes port 1:1. */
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
        primary: { DEFAULT: "var(--primary)", fg: "var(--primary-fg)", subtle: "var(--primary-subtle)" },
        secondary: { DEFAULT: "var(--secondary)", fg: "var(--secondary-fg)" },
        success: { DEFAULT: "var(--success)", subtle: "var(--success-subtle)" },
        warning: { DEFAULT: "var(--warning)", subtle: "var(--warning-subtle)" },
        danger: { DEFAULT: "var(--danger)", subtle: "var(--danger-subtle)" },
        info: { DEFAULT: "var(--info)", subtle: "var(--info-subtle)" },
        focus: "var(--focus)",
        nav: { DEFAULT: "var(--nav)", active: "var(--nav-active)" },
      },
      borderRadius: { sm: "6px", md: "8px", lg: "14px", xl: "18px", "2xl": "22px" },
      boxShadow: { e1: "var(--shadow-e1)", e2: "var(--shadow-e2)", e3: "var(--shadow-e3)" },
      fontFamily: { mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"] },
    },
  },
};
