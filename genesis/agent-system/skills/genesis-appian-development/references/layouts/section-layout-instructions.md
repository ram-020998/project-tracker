# a!sectionLayout Instructions

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Overview

`a!sectionLayout` groups content under a heading with optional collapse/expand functionality. It provides visual organization within forms and interfaces.

**Syntax:**
```sail
a!sectionLayout(
  label, 
  contents, 
  validations, 
  validationGroup, 
  isCollapsible, 
  isInitiallyCollapsed, 
  showWhen, 
  divider, 
  marginBelow, 
  accessibilityText, 
  labelIcon, 
  iconAltText, 
  labelSize, 
  labelHeadingTag, 
  labelColor, 
  dividerColor, 
  dividerWeight, 
  marginAbove,
  labelFontWeight
)
```

---

## Common Parameter Mistakes

### Mistake 1: Using `showBorder` Parameter

**WRONG:**
```sail
a!sectionLayout(
  label: "Case Details",
  showBorder: true,  /* ❌ This parameter does NOT exist! */
  contents: {...}
)
```

**WHY IT FAILS:** `a!sectionLayout` does **NOT** have a `showBorder` parameter. Unknown keyword parameters are silently ignored — there is no error, and no border is drawn, so the mistake is easy to miss.

**CORRECT ALTERNATIVES:**

**Option A: Use divider parameters for visual separation**
```sail
a!sectionLayout(
  label: "Case Details",
  divider: "ABOVE",           /* ✅ Adds line above section */
  dividerColor: "SECONDARY",  /* ✅ Sets divider color */
  dividerWeight: "THIN",      /* ✅ Sets divider thickness */
  contents: {...}
)
```

**Option B: Wrap in a!cardLayout if you need borders**
```sail
a!cardLayout(
  contents: {
    a!sectionLayout(
      label: "Case Details",
      contents: {...}
    )
  },
  showBorder: true,  /* ✅ cardLayout has showBorder */
  style: "NONE",
  padding: "STANDARD"
)
```

---

## Visual Separation Parameters

### Divider Parameters

Use these to add horizontal lines above or below the section:

```sail
a!sectionLayout(
  label: "Section Title",
  divider: "ABOVE",           /* "NONE" (default), "ABOVE", "BELOW" */
  dividerColor: "SECONDARY",  /* "SECONDARY" (default), "STANDARD", "ACCENT", or hex */
  dividerWeight: "THIN",      /* "THIN" (default), "MEDIUM", "THICK" */
  contents: {...}
)
```

### Margin Parameters

Control spacing around the section:

```sail
a!sectionLayout(
  label: "Section Title",
  marginAbove: "STANDARD",   /* Spacing above */
  marginBelow: "STANDARD",   /* Spacing below */
  contents: {...}
)
```

**Valid margin values:** `"NONE"`, `"EVEN_LESS"`, `"LESS"`, `"STANDARD"`, `"MORE"`, `"EVEN_MORE"`. `marginAbove` defaults to `"NONE"`; `marginBelow` defaults to `"STANDARD"`.

---

## Collapsible Sections

### Basic Collapsible Section

```sail
a!sectionLayout(
  label: "Advanced Settings",
  isCollapsible: true,              /* Makes section collapsible */
  isInitiallyCollapsed: true,       /* Starts collapsed */
  labelHeadingTag: "H3",            /* REQUIRED for accessibility when collapsible */
  contents: {
    a!textField(label: "Setting 1", ...),
    a!dropdownField(label: "Setting 2", ...)
  }
)
```

**IMPORTANT:** When `isCollapsible: true`, you **MUST** set `labelHeadingTag` for accessibility (screen readers).

### Collapsible with Icon

```sail
a!sectionLayout(
  label: "Case Details",
  labelIcon: "folder-open",         /* Icon next to label */
  iconAltText: "Case information",  /* Screen reader text for icon */
  isCollapsible: true,
  labelHeadingTag: "H2",
  contents: {...}
)
```

---

## Styling Options

### Label Styling

```sail
a!sectionLayout(
  label: "Important Information",
  labelSize: "LARGE",               /* "LARGE_PLUS", "LARGE", "MEDIUM_PLUS", "MEDIUM" (default), "SMALL", "EXTRA_SMALL" */
  labelColor: "STANDARD",           /* "ACCENT" (default), "STANDARD", "POSITIVE", "NEGATIVE", "SECONDARY", or hex */
  labelFontWeight: "SEMI_BOLD",     /* "LIGHT", "REGULAR", "SEMI_BOLD", "BOLD"; default varies with labelSize */
  labelIcon: "exclamation-circle",
  contents: {...}
)
```

Section labels are ACCENT-colored unless you set `labelColor` — set `labelColor: "STANDARD"` for a neutral heading. There is no `"EXTRA_LARGE"` label size; it is an error.

---

## Common Patterns

### Pattern 1: Simple Section in Form

```sail
a!formLayout(
  titleBar: "Employee Details",
  contents: {
    a!sectionLayout(
      label: "Personal Information",
      contents: {
        a!textField(label: "First Name", value: local!firstName, saveInto: local!firstName),
        a!textField(label: "Last Name", value: local!lastName, saveInto: local!lastName)
      }
    ),
    a!sectionLayout(
      label: "Contact Information",
      marginAbove: "MORE",  /* Add spacing between sections */
      contents: {
        a!textField(label: "Email", value: local!email, saveInto: local!email),
        a!textField(label: "Phone", value: local!phone, saveInto: local!phone)
      }
    )
  }
)
```

### Pattern 2: Read-Only Summary Section Inside Card (for borders)

```sail
a!cardLayout(
  contents: {
    a!sectionLayout(
      label: "Case Summary",
      labelColor: "ACCENT",
      labelSize: "LARGE",
      contents: {
        /* Show values with display components, not read-only inputs */
        a!richTextDisplayField(
          label: "Title",
          value: a!defaultValue(ri!record['recordType!Case.fields.title'], "N/A")
        ),
        a!richTextDisplayField(
          label: "Status",
          value: a!defaultValue(ri!record['recordType!Case.relationships.status.fields.label'], "N/A")
        )
      }
    )
  },
  showBorder: true,   /* Card provides the border */
  style: "NONE",
  padding: "STANDARD",
  shape: "ROUNDED"
)
```

---

## Decision Guide

| Scenario | Solution |
|----------|----------|
| Read-only values | Display components (`a!richTextDisplayField` with a `label`), not `readOnly` inputs |
| Simple content grouping | Basic `a!sectionLayout` with `label` and `contents` |
| Visual separation between sections | Use `divider: "ABOVE"` and `marginAbove: "MORE"` |
| Need borders around section | Wrap in `a!cardLayout(showBorder: true)` |
| Optional/advanced content | Use `isCollapsible: true` with `labelHeadingTag` |
| Styled section header | Use `labelSize`, `labelColor`, `labelIcon` |

---

## Validation Messages

Section-level `validations` display above the section. Use them for rules that span several fields in the section:

```sail
a!sectionLayout(
  label: "Required Information",
  contents: {
    a!textField(label: "Field 1", ...),
    a!textField(label: "Field 2", ...)
  },
  validations: if(
    and(
      a!isNullOrEmpty(local!field1),
      a!isNullOrEmpty(local!field2)
    ),
    "At least one field in this section must be completed",
    null
  )
)
```
