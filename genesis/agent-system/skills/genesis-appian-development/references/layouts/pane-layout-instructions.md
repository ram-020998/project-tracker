# SAIL PaneLayout Usage Instructions

## Overview
PaneLayout creates full-height, independently-scrolling vertical panes that fill the entire browser window. It's designed for application-style interfaces where each pane serves a distinct purpose and needs independent scrolling behavior.

## When to Use PaneLayout

### ✅ Use PaneLayout For:
- **Application-style interfaces** - File managers, admin consoles, IDEs
- **Master-detail views** - List + detail, navigation + content
- **Multi-panel dashboards** - Sidebar navigation + main content + detail panel
- **Full-height applications** - Apps that should fill the browser window
- **Independent scrolling needs** - Each pane scrolls separately
- **Desktop-like experiences** - Traditional desktop application layouts

### PaneLayout Characteristics:
- Panes fill full browser height (100vh)
- Each pane scrolls independently
- No built-in form submission handling
- Flexible width distribution
- Individual pane background colors
- Optimal for complex, multi-section interfaces

```sail
/* GOOD - Application-style interface */
a!paneLayout(
  panes: {
    a!pane(
      width: "NARROW",
      backgroundColor: "#f8f9fa",
      contents: {
        a!sectionLayout(
          label: "Navigation",
          contents: {
            a!linkField(links: a!dynamicLink(label: "Dashboard")),
            a!linkField(links: a!dynamicLink(label: "Reports")),
            a!linkField(links: a!dynamicLink(label: "Settings"))
          }
        )
      }
    ),
    a!pane(
      width: "AUTO",  /* Takes remaining space */
      contents: {
        a!gridField(...)  /* Main content */
      }
    )
  }
)
```

## Don't nest pane layouts
- PaneLayouts must be the top-level layout in a UI, -or- the top-level contents of a headerContentLayout or formLayout
- PaneLayouts cannot be nested within any other layout (e.g. inside a sectionLayout it errors)
- Panes cannot contain headerContentLayouts or formLayouts ("The pane contains a component that is not supported in the pane layout")
- A formLayout whose contents is a paneLayout always renders at FULL width; its `contentsWidth` is ignored

## Core PaneLayout Structure

### Required Parameters
- **panes**: List of two or three `a!pane()` items (four or more is an error: "Panes must be a list of two or three a!pane() elements")

Widths, colors and padding are set on each `a!pane()`, not on `a!paneLayout()`. There is no `paneSplit` parameter and no `a!paneComponent()` function. The only other paneLayout parameters are `showPaneDividers` (default true) and `showWhen`.

### Individual Pane Parameters
- **contents**: Components and layouts within the pane
- **width**: Pane width — `"AUTO"` (default), `"EXTRA_NARROW"`, `"NARROW"`, `"NARROW_PLUS"`, `"MEDIUM"`, `"MEDIUM_PLUS"`, `"WIDE"`, `"WIDE_PLUS"`
- **backgroundColor**: Hex color, or `"WHITE"` (default), `"GRAY"`, `"TRANSPARENT"`, `"CHARCOAL_SCHEME"`, `"NAVY_SCHEME"`, `"PLUM_SCHEME"`
- **padding**: `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"` (default), `"MORE"`, `"EVEN_MORE"`
- **accessibilityText**: Names the pane for screen readers; an accessibility audit requires it and bans the words pane, main, navigation, section, form, search, header, footer, article and region in it (see `accessibility-reference.md` "Pane Layout")

## Pane Width Strategy

### Width Values and Usage
Pixel widths follow the scale in `columns-layout-instructions.md` "Width Enumerations". Typical uses:
- **AUTO** (default): Takes all remaining horizontal space (fluid)
- **EXTRA_NARROW**: icons, minimal controls
- **NARROW**: navigation menus, sidebars
- **NARROW_PLUS**: detailed sidebars
- **MEDIUM**: moderate content panels
- **MEDIUM_PLUS**: detailed content
- **WIDE**: main content areas
- **WIDE_PLUS**: wide content, rare in panes

Any other value (e.g. `"EXTRA_WIDE"`) is an error.

### Always Include One AUTO Width Pane
Give at least one pane `width: "AUTO"` (the default when `width` is omitted) so it fills the remaining space. This is a design rule, not a platform check — all-fixed widths are accepted, but then no pane is sized to take up the remaining space.

```sail
/* CORRECT - One AUTO pane for fluid layout */
a!paneLayout(
  panes: {
    a!pane(width: "NARROW", ...),      /* Fixed sidebar */
    a!pane(width: "AUTO", ...),        /* Fluid main content */
    a!pane(width: "MEDIUM", ...)       /* Fixed detail panel */
  }
)
```

## Common Pane Layout Patterns

### 1. Two-Pane: Navigation + Content
```sail
a!paneLayout(
  panes: {
    a!pane(
      width: "NARROW",
      backgroundColor: "#f8f9fa",
      padding: "STANDARD",
      contents: {
        /* Navigation, filters, or tools */
        a!sectionLayout(label: "Filters", contents: {...}),
        a!sectionLayout(label: "Actions", contents: {...})
      }
    ),
    a!pane(
      width: "AUTO",
      contents: {
        /* Main content area */
        a!gridField(...),
        a!columnChartField(...)
      }
    )
  }
)
```

### 2. Three-Pane: Navigation + Content + Detail
```sail
a!paneLayout(
  panes: {
    a!pane(
      width: "NARROW",
      backgroundColor: "#2c3e50",
      contents: {
        /* Left navigation */
        a!richTextDisplayField(
          value: a!richTextItem(text: "App Menu", color: "#FFFFFF")
        )
      }
    ),
    a!pane(
      width: "AUTO",
      contents: {
        /* Main content list/grid */
        a!gridField(...)
      }
    ),
    a!pane(
      width: "MEDIUM",
      backgroundColor: "#ecf0f1",
      contents: {
        /* Detail panel */
        a!cardLayout(
          contents: {
            a!richTextDisplayField(value: "Item Details"),
            a!textField(...)
          }
        )
      }
    )
  }
)
```

### 3. Panes Below Header: headerContentLayout + paneLayout
```sail
a!headerContentLayout(
  header: { /* Page title header bar */
    a!cardLayout(
      contents: {
        a!headingField(
          text: "Prerequisite Verification Review",
          size: "LARGE",
          headingTag: "H1",
          fontWeight: "BOLD",
          color: "#FFFFFF",
          marginBelow: "NONE"
        )
      },
      height: "AUTO",
      style: "#1E40AF",
      padding: "MORE",
      marginBelow: "NONE",
      showBorder: false
    )
  },
  contents: a!paneLayout( /* Pane layout in headerContentLayout contents */
    panes: {
      a!pane(
        contents: {
          /* Side Pane Contents */
        },
        width: "NARROW_PLUS"
      ),
      a!pane(
        contents: {
          /* Main Pane Contents */
        },
        width: "AUTO"
      )
    }
  ),
  contentsPadding: "NONE"
)
```

## Common Anti-Patterns to Avoid

### ❌ No AUTO Width Pane
```sail
/* WRONG - All fixed widths, no fluid layout */
a!paneLayout(
  panes: {
    a!pane(width: "NARROW", ...),
    a!pane(width: "WIDE", ...)     /* Should be AUTO */
  }
)
```

### ❌ Using PaneLayout for Simple Forms
```sail
/* WRONG - Unnecessary complexity for a form */
a!paneLayout(
  panes: {
    a!pane(
      width: "AUTO",
      contents: {
        a!textField(...),
        a!buttonWidget(...)
      }
    ),
    a!pane(width: "NARROW", contents: {...})
  }
)

/* CORRECT - Use formLayout */
a!formLayout(
  contentsWidth: "MEDIUM",
  contents: {a!textField(...)},
  buttons: a!buttonLayout(...)
)
```

### ❌ Too Many Panes
```sail
/* WRONG - Maximum is 3 panes */
a!paneLayout(
  panes: {
    a!pane(...),
    a!pane(...),
    a!pane(...),
    a!pane(...)  /* TOO MANY */
  }
)
```
