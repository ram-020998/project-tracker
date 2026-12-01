# SAIL StampField Usage Instructions

## Overview
StampField creates an icon and/or text displayed on a colored background shape. It's designed for creating badges, status indicators, avatars, and decorative icons that need visual emphasis with a background.

## When to Use StampField vs Alternatives

### ❌ Don't Use StampField For:
- **Plain icons without backgrounds** → Use `a!richTextIcon()` instead
- **Small badges (less than 40px wide)** → Use `a!richTextIcon()` instead
- **Icons inline with text** → Use `a!richTextIcon()` in `a!richTextDisplayField()`
- **Tags** → Use `a!tagItem()` in `a!tagField()`
- **Large content areas** → Use `a!cardLayout()` instead
- **Complex multi-element badges** → Use `a!cardLayout()` with custom styling

## Core StampField Parameters

### Icon Parameter
- **icon**: must exactly match an alias in `references/rich-text-icon-aliases.md` (check with `grep -x 'name' references/rich-text-icon-aliases.md`). An invalid name is a validation error. The aliases are the 1,227 Font Awesome 4 names; Font Awesome 5+ and Material Icons names often differ — e.g. `bar-chart`, not `chart-bar`.

### Shape Options
- **ROUNDED**: Perfect circle (default; best for avatars, status dots)
- **SEMI_ROUNDED**: Rounded corners (modern badge appearance)  
- **SQUARED**: Sharp corners (traditional badge style)

### Size Options with Dimensions
- **EXTRA_TINY**: Smallest stamp (inline status dots)
- **TINY**: 40px (often the most appropriate size)
- **SMALL**: 60px
- **MEDIUM**: 85px (default)
- **LARGE**: 140px (hero elements, large profile pictures)

### Background Color Options
- **ACCENT**: Default theme color (usually blue)
- **POSITIVE**: Green (success, active, approved)
- **NEGATIVE**: Red (error, rejected, critical)
- **WARN**: Amber (warning, at risk, pending attention)
- **SECONDARY**: Gray (inactive, neutral, secondary info)
- **TRANSPARENT**: No fill; the circle border takes the content color (rare use case)
- **Hex values**: Custom colors like "#3B82F6"

### Content Color Options
- **STANDARD**: Default text color (usually dark on light backgrounds)
- **ACCENT**: Theme accent color
- **POSITIVE**: Green text
- **NEGATIVE**: Red text
- **WARN**: Amber text
- **Hex values**: Custom text colors

## Common Patterns

### 1. Status Badge
```sail
a!stampField(
  labelPosition: "COLLAPSED",
  icon: "check",
  accessibilityText: "Approved",
  backgroundColor: "POSITIVE",
  contentColor: "STANDARD",
  shape: "ROUNDED",
  size: "TINY"
)
```

### 2. User Avatar with Initials
```sail
a!stampField(
  text: "CT",
  backgroundColor: "#3B82F6",
  contentColor: "#FFFFFF", 
  shape: "ROUNDED",
  size: "TINY"
)
```

### 3. Category Badge
```sail
a!stampField(
  text: "VIP",
  backgroundColor: "#7C3AED",
  contentColor: "#FFFFFF",
  shape: "SEMI_ROUNDED", 
  size: "TINY"
)
```

## Best Practices

### ✅ DO:
- Choose shape based on content: ROUNDED for avatars/status, SEMI_ROUNDED for modern badges
- Use TINY size for most UI elements to avoid overwhelming the interface
- Give an icon-only stamp that carries meaning (a status, not decoration) `accessibilityText` describing it. Do not use `tooltip` or `helpTooltip` on a stamp (rule STAMP-NO-TOOLTIP): a tooltip is not reliably reachable by keyboard or touch, so it must not carry the information
- Use consistent sizing within the same UI section
- Set `labelPosition: "COLLAPSED"` when the stamp has no visible label (beside text, in a card)
- Choose colors with sufficient contrast for accessibility

### ❌ DON'T:
- Use stamps for plain icons without backgrounds (use richTextIcon instead)
- Make stamps too large (MEDIUM/LARGE should be rare)
- Put complex content in stamps (use cardLayout instead)
- Mix different stamp sizes randomly in the same area

## Common Mistakes

```sail
/* ❌ WRONG - a stamp with no background just to show an icon */
a!stampField(icon: "cog", backgroundColor: "TRANSPARENT")

/* ✅ CORRECT - a plain icon is a rich text icon */
a!richTextDisplayField(
  labelPosition: "COLLAPSED",
  value: a!richTextIcon(icon: "cog", color: "SECONDARY", altText: "Settings")
)
```

A complex badge with several elements (an icon, a label and a bold value on a tinted background) is an `a!cardLayout()` with an `a!sideBySideLayout()` inside, not an `a!stampField()`.

## Quick Decision Guide

**"Does the element need a colored background shape?"**
- Yes → **StampField**
- No → **RichTextIcon**

StampField is for simple badges and indicators with background shapes. When in doubt, start with TINY size and ROUNDED shape for maximum versatility.
