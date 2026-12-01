# SAIL Rich Text Usage Instructions

## Overview
Rich text components in SAIL provide formatted text display with styling, icons, images, links, and lists. They're essential for creating visually appealing and semantic text content in interfaces.

## Core Rich Text Components

### a!richTextDisplayField
Primary container for displaying formatted text content.

```sail
a!richTextDisplayField(
  value: {
    a!richTextItem(text: "Hello ", style: "STRONG"),
    a!richTextItem(text: "World", color: "ACCENT")
  },
  align: "LEFT"
)
```

**Key Parameters:**
- `value`: Array of plain text, a!richTextItem(), a!richTextIcon(), a!richTextImage(), a!richTextBulletedList(), or a!richTextNumberedList() — nothing else. Any other component (e.g. a!tagField) errors; put it beside the text in a!sideBySideLayout
- `align`: Text alignment (LEFT, CENTER, RIGHT) - not available for lists
- `preventWrapping`: Single line with truncation (default: false)
- `tooltip`: Mouseover text

### a!richTextItem
Individual styled text element within rich text displays.

**Key Parameters:**
- `text`: Text content or nested rich text items
- `style`: Text styling (PLAIN (default), EMPHASIS, STRONG, UNDERLINE, STRIKETHROUGH; several can be combined)
- `size`: Text size (SMALL through EXTRA_LARGE)
- `color`: Text color (STANDARD (default), ACCENT, POSITIVE, NEGATIVE, WARN, SECONDARY, or hex) — CSS names like "RED" are errors
- `link`: Makes text clickable
- `linkStyle`: Link appearance (INLINE - underlined, STANDALONE - not underlined)

## Rich Text Size Reference
```sail
/* Size hierarchy with pixel equivalents */
- SMALL: 12px
- STANDARD: 14px (default)
- MEDIUM: 17px
- MEDIUM_PLUS: 24px
- LARGE: 32px
- LARGE_PLUS: 52px
- EXTRA_LARGE: 72px
```

For section headings and page titles use `a!headingField` (sizes and `headingTag`), not styled rich text: screen readers navigate by heading, and styled rich text is not a heading.

## When to Use Rich Text vs Alternatives

### ✅ Use a!richTextDisplayField For:
- **Any read-only text** - for display text that's not user-editable
- **Formatted text content** - Multiple styles, colors, sizes in one block
- **Mixed content** - Text + icons + links together
- **Descriptions** - When you need styling control
- **Inline status indicators** - Coloured text and an icon beside other content
- **Lists** - Bulleted or numbered lists
- **Complex labels** - When basic field labels aren't enough

### ❌ Use Alternatives Instead:
- **Headings and page titles** → `a!headingField()`
- **Messages after an action (success, error, warning)** → `a!messageBanner()` with `announceBehavior`, not coloured rich text

## Common Rich Text Patterns

### 1. Inline Status Indicator
The icon is decorative here (the text says the same), so it needs no `altText`; a standalone informational icon needs `altText` or `caption`.
```sail
a!richTextDisplayField(
  value: {
    a!richTextIcon(
      icon: "check-circle",
      color: "POSITIVE",
      size: "MEDIUM"
    ),
    " ",
    a!richTextItem(
      text: "Completed",
      color: "POSITIVE",
      style: "STRONG"
    )
  },
  align: "LEFT"
)
```

### 2. Icon with Text
```sail
a!richTextDisplayField(
  value: {
    a!richTextIcon(
      icon: "user",
      color: "#3B82F6"
    ),
    " ",
    a!richTextItem(
      text: "John Doe",
      style: "STRONG"
    ),
    char(10),
    a!richTextItem(
      text: "Software Engineer",
      color: "SECONDARY",
      size: "SMALL"
    )
  }
)
```

### 3. Linked Text
```sail
a!richTextDisplayField(
  value: {
    "Read more about ",
    a!richTextItem(
      text: "our policies",
      link: a!safeLink(
        uri: "https://example.com/policies",
        label: "our policies"
      ),
      linkStyle: "INLINE"
    ),
    " for detailed information."
  }
)
```

### 4. Multi-Level Information
```sail
a!richTextDisplayField(
  value: {
    a!richTextItem(
      text: "Order #12345",
      size: "MEDIUM",
      style: "STRONG"
    ),
    char(10),
    a!richTextItem(
      text: "Shipped: ",
      style: "STRONG"
    ),
    "March 15, 2024",
    char(10),
    a!richTextItem(
      text: "Status: ",
      style: "STRONG"
    ),
    a!richTextItem(
      text: "In Transit",
      color: "ACCENT"
    )
  }
)
```

### 5. Line Breaks and Spacing
```sail
a!richTextDisplayField(
  value: {
    "First line of text",
    char(10),           /* Single line break */
    "Second line of text",
    char(10),
    char(10),           /* Double line break (paragraph) */
    "Third paragraph of text"
  }
)
```

## Using Rich Text in SideBySideLayout
The icon + text, stamp + description and label + value patterns are in `layouts/sidebyside-layout-instructions.md` "Common Patterns". Rules for rich text there:
- **Different-sized items** (a LARGE icon beside a MEDIUM_PLUS title, an icon beside several lines of text, a SMALL button beside a title and subtitle) go in **separate** `a!richTextDisplayField`s in separate `a!sideBySideItem`s, not in one rich text field — only separate items can be aligned vertically.
- Set `labelPosition: "COLLAPSED"` on each rich text field (an uncollapsed empty label breaks the alignment).
- Set `alignVertical: "MIDDLE"` when the items have different heights.
- Widths: `MINIMIZE` for icons and buttons, `AUTO` for text that takes the remaining space; use `spacing` for the gap between items.
- **A button beside text:** put `a!buttonArrayLayout(buttons: a!buttonWidget(label: "Review", style: "OUTLINE", size: "SMALL"), marginBelow: "NONE")` in a `MINIMIZE` item next to the `AUTO` rich text item; `marginBelow: "NONE"` stops the button array's bottom margin pushing it off the text's centre line.

## Rich Text Icons

### a!richTextIcon Parameters
- `icon`: must be an alias listed in `references/rich-text-icon-aliases.md`; the names are Font Awesome 4 names, and Font Awesome 5+ names often differ (e.g. `bar-chart`, not `chart-bar`)
- `color`: Icon color (STANDARD (default), ACCENT, POSITIVE, NEGATIVE, WARN, SECONDARY, or hex)
- `size`: Icon size (SMALL through EXTRA_LARGE)
- `altText`: Accessibility text

### Common Icon Patterns
```sail
/* Status indicators */
a!richTextIcon(icon: "check-circle", color: "POSITIVE")
a!richTextIcon(icon: "exclamation-triangle", color: "#F59E0B")
a!richTextIcon(icon: "times-circle", color: "NEGATIVE")

/* Navigation and actions */
a!richTextIcon(icon: "arrow-right", color: "ACCENT")
a!richTextIcon(icon: "external-link", color: "SECONDARY")
a!richTextIcon(icon: "download", color: "#6B7280")

/* Information and details */
a!richTextIcon(icon: "info-circle", color: "#3B82F6")
a!richTextIcon(icon: "question-circle", color: "SECONDARY")
a!richTextIcon(icon: "cog", color: "#6B7280")
```

## Rich Text Lists

### Bulleted Lists
```sail
a!richTextDisplayField(
  value: a!richTextBulletedList(
    items: {
      "First item",
      "Second item", 
      a!richTextItem(text: "Styled item", style: "STRONG")
    }
  )
)
```

### Numbered Lists
```sail
a!richTextDisplayField(
  value: a!richTextNumberedList(
    items: {
      "Step one",
      "Step two",
      "Step three"
    }
  )
)
```

## Color Usage Guidelines

### Semantic Colors
- **POSITIVE**: Success states, completed actions, positive metrics
- **NEGATIVE**: Errors, failed states, critical issues
- **WARN**: Warnings, at-risk or pending-attention states
- **ACCENT**: Primary theme color, important information, CTAs
- **SECONDARY**: Muted text, subtitles, less important information
- **STANDARD**: Default text color, body content
