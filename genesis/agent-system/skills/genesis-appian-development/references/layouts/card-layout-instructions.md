# SAIL Card Layout Usage Instructions

## Contents
- [Overview](#overview)
- [Core Card Components](#core-card-components)
- [Arranging Cards: columnsLayout vs cardGroupLayout](#arranging-cards-columnslayout-vs-cardgrouplayout)
- [Styling Decisions](#styling-decisions) — including [Choosing cardWidth Based on Card Count](#choosing-cardwidth-based-on-card-count) and [Background Color Best Practices](#background-color-best-practices)
- [Avoiding Redundant Card Nesting](#avoiding-redundant-card-nesting)
- [Layout Patterns](#layout-patterns)
- [Common Mistakes to Avoid](#common-mistakes-to-avoid)

## Overview
SAIL card layouts provide styled containers for content with borders, shadows, and various styling options. Use cards to group related content and create visual hierarchy.

## Core Card Components

### a!cardLayout
Primary component for individual cards containing content.

```sail
a!cardLayout(
    contents: { /* Contents */ },
    style: "#FFFFFF", 
    shape: "ROUNDED",
    height: "AUTO",
    showShadow: true,
    showBorder: false,
    padding: "STANDARD"
)
```

**Key Parameters:**
- `contents`: The content to display within the card
- `style`: Background color (NONE - white, TRANSPARENT, STANDARD - light gray, ACCENT, SUCCESS, INFO, WARN, ERROR, color schemes, or hex)
- `shape`: Corner rounding (SQUARED, SEMI_ROUNDED, ROUNDED)
- `padding`: Internal spacing (NONE, EVEN_LESS, LESS, STANDARD, MORE, EVEN_MORE) — default is `"LESS"`, not `"STANDARD"`
- `showBorder`: Whether to display outer border (default: true)
- `showShadow`: Whether to display drop shadow (default: false)
- `height`: Card height (EXTRA_SHORT through EXTRA_TALL, or AUTO)
- `link`: Makes entire card clickable
- `decorativeBarPosition`: Colored accent bar (TOP, BOTTOM, START, END, NONE)
- `borderColor`: Border colour — hex, or `"STANDARD"` (default), `"ACCENT"`, `"POSITIVE"`, `"WARN"`, `"NEGATIVE"`, `"INFO"`; e.g. `"#E5E7EB"` for a light gray border

### a!cardGroupLayout
Container for multiple cards with automatic flow and height matching.

**Key Parameters:**
- `cards`: Array of a!cardLayout components
- `label`: Set it when the group holds more than one card (use `labelPosition: "COLLAPSED"` when a heading already names the group); an audit flags a multi-card group without one
- `cardWidth`: One width for all cards — `"EXTRA_NARROW"`, `"NARROW"`, `"NARROW_PLUS"`, `"MEDIUM"` (default), `"MEDIUM_PLUS"`, `"WIDE"`, `"WIDE_PLUS"`. There is no `"EXTRA_WIDE"` card width; it is an error
- `cardHeight`: One height for all cards — `"AUTO"` (default; every card matches the tallest card's contents) or a fixed `"EXTRA_SHORT"` … `"EXTRA_TALL"`
- `spacing`: Space between cards (`"STANDARD"` (default), `"NONE"`, `"DENSE"`, `"SPARSE"`)
- `fillContainer`: Default true — cards stretch to fill the row (never narrower than `cardWidth`). Set false for fixed-width cards. Cards in a group always share one width

## Arranging Cards: columnsLayout vs cardGroupLayout

### When to Use cardGroupLayout
✅ **Best for:**
- Automatic card wrapping and responsive behavior
- When you want automatic height matching across all cards
- Quick implementation of card collections
- When the number of cards is known or unknown
- *DEFAULT* to using cardGroupLayout (not columnsLayout) to arrange sets of cards

### ✅ ALWAYS Use cardGroupLayout When:
- Displaying 2+ cards side-by-side that should have **equal heights**
- Cards contain variable-length content (descriptions, lists, text blocks)
- You want automatic height matching without manual height settings

**Key benefit:** `cardHeight: "AUTO"` automatically matches all cards to the tallest card's content height, creating a polished grid appearance.

**Example:**
```sail
a!cardGroupLayout(
  cards: {
    a!cardLayout(contents: {/* content */}, shape: "ROUNDED"),
    a!cardLayout(contents: {/* content */}, shape: "ROUNDED"),
    a!cardLayout(contents: {/* content */}, shape: "ROUNDED")
  },
  cardWidth: "NARROW_PLUS",
  spacing: "SPARSE",
  cardHeight: "AUTO"
)
```

### When to Use columnsLayout
✅ **Best for:**
- Specific grid arrangements that don't auto-wrap (like always a row of 3 cards)
- Cards that need different widths (but same widths is also fine)
- EVEN when above is true, if you need automatic height matching across cards, use cardGroupLayout instead!

Columns with no `width` (all `AUTO`) keep equal-width cards on one row; set widths when the cards differ:

**Example: Cards with different widths**
```sail
a!columnsLayout(
  columns: {
    a!columnLayout(
      contents: a!cardLayout(contents: {/* content */}, shape: "ROUNDED"),
      width: "WIDE"
    ),
    a!columnLayout(
      contents: a!cardLayout(contents: {/* content */}, shape: "ROUNDED"), 
      width: "MEDIUM"
    ),
    a!columnLayout(
      contents: a!cardLayout(contents: {/* content */}, shape: "ROUNDED"),
      width: "NARROW"
    )
  }
)
```

## Styling Decisions
- [ ] Choose the right card background color - set using the STYLE parameter
    - Use "NONE" or "#FFFFFF" for white cards
    - Use hex value for style to perfectly match card colors
    - Use "TRANSPARENT" and hide border for nested spacer cards
- [ ] Choose the right corner radius - set using the SHAPE parameter
    - "ROUNDED" is a good default for modern appearance
    - "SQUARED" to turn off border radius, such as for a headerContentLayout header card that's flush
- [ ] Should the card show a border? - set using the showBorder parameter
- [ ] Should the card show a drop shadow? - set using the showShadow parameter
- [ ] Choose the right amount of padding around card contents - set using the padding parameter
    - NONE: 0px
    - EVEN_LESS: 5px
    - LESS: 10px
    - STANDARD: 21px
    - MORE: 32px
    - EVEN_MORE: 64px
- [ ] Choose the right card height - set using the height parameter
    - AUTO (default): as tall as the card's contents - USE THIS AS MUCH AS POSSIBLE
    - EXTRA_SHORT: 60px
    - SHORT: 120px
    - SHORT_PLUS: 180px
    - MEDIUM: 240px
    - MEDIUM_PLUS: 300px
    - TALL: 360px
    - TALL_PLUS: 480px
    - EXTRA_TALL: 600px
- [ ] If using cardGroupLayout, choose the right card width - set using the cardWidth parameter (with the default `fillContainer: true` this is the minimum width; cards stretch to fill the row). The pixel widths are the scale in `columns-layout-instructions.md` "Width Enumerations", from `EXTRA_NARROW` (80px) to `WIDE_PLUS` (1120px); there is no `EXTRA_WIDE` card width

### Choosing cardWidth Based on Card Count

**How the row is filled:** with the default `fillContainer: true`, `cardWidth` is each card's *minimum* width. The group fits as many cards per row as their minimum widths (plus spacing) allow, then stretches them to fill the row, so a row never has leftover whitespace. A card that doesn't fit wraps to the next row.

**Rule of thumb:** Assume ~1200-1400px of content width for typical desktop layouts.

**Quick calculation:** `cards per row ≈ content width / cardWidth`, rounded down (spacing takes a little more):
- `NARROW` (240px): 1200 / 240 = **~4-5 cards** per row
- `NARROW_PLUS` (320px): 1200 / 320 = **~3 cards** per row
- `MEDIUM` (400px): 1200 / 400 = **~2-3 cards** per row
- `MEDIUM_PLUS` (560px): 1200 / 560 = **~2 cards** per row
- `WIDE` (800px): 1200 / 800 = **1 card** per row

**For KPI cards (compact content with icon + metric):**
- **2 cards per row:** `MEDIUM_PLUS` (560px)
- **3 cards per row:** `NARROW_PLUS` (320px) or `MEDIUM` (400px)
- **4 cards per row:** `NARROW` (240px)
- **5+ cards per row:** `EXTRA_NARROW` (80px) or consider pagination/scrolling

**For charts displayed side-by-side:**
- **2 charts:** `MEDIUM_PLUS` (560px) — two per row, stretched to fill
- **3 charts:** `NARROW_PLUS` (320px) - fits three across
- **One chart per row:** `WIDE` (800px)
- **4+ charts:** Consider stacking vertically or using tabs instead

**For content cards (lists, forms, detailed content):**
- **2 cards:** `MEDIUM_PLUS` (560px)
- **3 cards:** `NARROW_PLUS` (320px) or `MEDIUM` (400px)
- **4 cards:** `NARROW` (240px)

**Common mistakes:**
```sail
/* ❌ WRONG - 4 KPIs with NARROW_PLUS wraps to 2 rows */
a!cardGroupLayout(
  cards: {/* 4 KPI cards */},
  cardWidth: "NARROW_PLUS"  /* 320px × 4 = 1280px plus spacing, exceeds a ~1200px row */
)

/* ✅ CORRECT - 4 KPIs with NARROW fits on 1 row */
a!cardGroupLayout(
  cards: {/* 4 KPI cards */},
  cardWidth: "NARROW"  /* 240px × 4 = 960px, fits; cards stretch to fill */
)

/* ❌ WRONG - 2 charts with WIDE stack one per row */
a!cardGroupLayout(
  cards: {/* 2 chart cards */},
  cardWidth: "WIDE"  /* 800px × 2 = 1600px, so the second chart wraps */
)

/* ✅ CORRECT - 2 charts side by side */
a!cardGroupLayout(
  cards: {/* 2 chart cards */},
  cardWidth: "MEDIUM_PLUS"  /* 560px × 2 = 1120px, fits; cards stretch to fill */
)
```

**Tip:** When in doubt, test with different viewport sizes or start with the recommended width and adjust based on visual appearance.

### Background Color Best Practices

**Modern Approach: Favor White Backgrounds with Decorative Accents**

Using different colored backgrounds for each card section creates a dated, visually cluttered appearance. Instead, prefer neutral card backgrounds with selective use of decorative elements for visual interest.

**❌ Avoid: Rainbow Dashboard**
```sail
/* DON'T: Different colored cards throughout the page */
a!cardGroupLayout(
  cards: {
    a!cardLayout(
      contents: {/* KPI content */},
      style: "INFO",      /* Blue card */
      shape: "ROUNDED"
    ),
    a!cardLayout(
      contents: {/* Chart content */},
      style: "SUCCESS",   /* Green card */
      shape: "ROUNDED"
    ),
    a!cardLayout(
      contents: {/* Grid content */},
      style: "#FFE5E5",   /* Pink card */
      shape: "ROUNDED"
    )
  }
)
```
**✅ Preferred: Plain White Card with Simple Title**
```sail
  a!cardLayout(
    contents: {
      a!headingField(
        text: "Section Title",
        size: "MEDIUM_PLUS",
        headingTag: "H2",
        fontWeight: "SEMI_BOLD",
        marginBelow: "STANDARD"
      ),
      /* Rest of card contents here */
    },
    height: "AUTO",
    style: "NONE",
    shape: "ROUNDED",
    padding: "STANDARD",
    marginBelow: "STANDARD"
  )
```

**✅ Optional: White Card with Decorative Elements**
```sail
/* DO: To draw attention to certain cards, add decorativeBar and/or stamp */
a!cardLayout(
  contents: {
    a!sideBySideLayout(
      items: {
        a!sideBySideItem(
          item: a!stampField( /* colored stamp ahead of card title for pop of color */
            icon: "graduation-cap",
            backgroundColor: "#0D4FD6",
            size: "TINY"
          ),
          width: "MINIMIZE"
        ),
        a!sideBySideItem(
          item: a!headingField(
            text: "Student Information",
            size: "MEDIUM_PLUS",
            headingTag: "H1",
            fontWeight: "SEMI_BOLD",
            marginBelow: "NONE"
          )
        )
      },
      alignVertical: "MIDDLE",
      marginBelow: "MORE"
    ),
    /* Rest of card contents here */
  },
  style: "NONE",                    /* Clean white background */
  decorativeBarPosition: "TOP",   /* Colored accent bar on top */
  decorativeBarColor: "#0D4FD6",    /* Blue accent */
  shape: "ROUNDED",
  padding: "STANDARD"
)
```

**Key Guidelines:**
- ✅ Default to `style: "NONE"` (white) or `style: "STANDARD"` (light gray)
- ✅ AS NEEDED, add visual interest with `decorativeBarPosition` and `decorativeBarColor`
- ✅ AS NEEDED, use `stampField` components to add colorful accents
- ✅ Reserve colored backgrounds (INFO, SUCCESS, WARN, ERROR) for functional purposes like a status card. A message to the user is an `a!messageBanner`, not a coloured card — see `patterns/messages.md`
- ❌ Avoid using different colored backgrounds for each content section

## Avoiding Redundant Card Nesting

When a page section's content is already a collection of cards (like a cardGroupLayout or list of cardLayouts), **do not wrap them in an additional parent card**. This creates excessive boxiness and visual clutter.

Instead, place the section title and card collection directly on the page background. Use the headerContentLayout's `backgroundColor` parameter to create subtle contrast.

### ❌ WRONG: Wrapping Card Collections in Parent Cards
```sail
a!headerContentLayout(
  contents: {
    /* DON'T: Card wrapping a cardGroupLayout */
    a!cardLayout(
      contents: {
        a!headingField( /* Section title */
          text: "Key Metrics",
          size: "MEDIUM_PLUS",
          headingTag: "H2",
          fontWeight: "SEMI_BOLD",
          marginBelow: "STANDARD"
        ),
        a!cardGroupLayout( /* Set of KPI cards */
          cards: {
            a!cardLayout(contents: {/* KPI 1 */}, style: "NONE", shape: "ROUNDED"),
            a!cardLayout(contents: {/* KPI 2 */}, style: "NONE", shape: "ROUNDED"),
            a!cardLayout(contents: {/* KPI 3 */}, style: "NONE", shape: "ROUNDED")
          },
          cardWidth: "NARROW_PLUS"
        )
      },
      style: "NONE",
      shape: "ROUNDED",
      padding: "STANDARD",
      marginBelow: "STANDARD"
    )
  },
  backgroundColor: "#F5F6F8"
)
```
**Problem:** Creates a "box within boxes" effect - the outer card adds unnecessary visual weight when the inner cards already provide structure.

### ✅ RIGHT: Section Title + Card Collection on Page Background
```sail
a!headerContentLayout(
  contents: {
    /* DO: Section title and cards directly on page background */
    a!headingField( /* Section title */
      text: "Key Metrics",
      size: "MEDIUM_PLUS",
      headingTag: "H2",
      fontWeight: "SEMI_BOLD",
      marginBelow: "STANDARD"
    ),
    a!cardGroupLayout(
      label: "Key Metrics",
      labelPosition: "COLLAPSED", /* the heading above already shows it */
      cards: {
        a!cardLayout(contents: {/* KPI 1 */}, style: "NONE", shape: "ROUNDED", showBorder: true),
        a!cardLayout(contents: {/* KPI 2 */}, style: "NONE", shape: "ROUNDED", showBorder: true),
        a!cardLayout(contents: {/* KPI 3 */}, style: "NONE", shape: "ROUNDED", showBorder: true)
      },
      cardWidth: "NARROW_PLUS"
    )
  },
  backgroundColor: "#F5F6F8",  /* Page background creates contrast */
  contentsPadding: "MORE"
)
```
### Key Takeaway
**Cards containing cards = Remove the outer wrapper.** Let section titles and card collections breathe on the page background.

## Layout Patterns

### Status Cards
```sail
a!cardLayout(
  contents: { /* Status information */ },
  style: "SUCCESS",  /* or WARN, ERROR based on status */
  decorativeBarPosition: "TOP",
  decorativeBarColor: "POSITIVE",
  padding: "STANDARD",
  shape: "ROUNDED"
)
```

### Clickable Cards
A linked card must contain no links, buttons or inputs, and its link has no `label` (see `accessibility-reference.md` "Cards").
```sail
a!cardLayout(
  contents: { /* Card content */ },
  link: a!dynamicLink(
    value: /* some value */,
    saveInto: /* target variable */
  ),
  showShadow: true,  /* Indicates interactivity */
  style: "STANDARD",
  shape: "ROUNDED"
)
```

## Common Mistakes to Avoid
❌ **Wrong:**
- Inconsistent padding/spacing across related cards
- Using different colored backgrounds for each card section (creates dated appearance)
- Using bright colors (SUCCESS, ERROR, INFO) without semantic meaning
- Using cardGroupLayout when cards need different widths

✅ **Correct:**
- Consistent styling across similar card types
- Neutral backgrounds with decorative bars and stamps for visual interest
- Meaningful use of color styles and decorative elements
- Choosing the right layout method for the specific use case