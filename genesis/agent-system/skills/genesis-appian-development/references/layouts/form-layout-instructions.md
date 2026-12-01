# SAIL FormLayout Usage Instructions

## Overview
FormLayout is the top-level container for form-based interfaces in SAIL. It provides built-in width constraints and form-specific styling without requiring additional layout components for basic header styling, setting page background color, or constraining content width.

✅ Use FormLayout for single-step forms
❌ Don't use FormLayout for multi-step wizards-use wizardLayout instead

```sail
/* GOOD - Data entry form */
a!formLayout(
  titleBar: "Employee Registration",
  contentsWidth: "MEDIUM",
  contents: {
    a!textField(label: "First Name", value: local!firstName, saveInto: local!firstName),
    a!textField(label: "Last Name", value: local!lastName, saveInto: local!lastName),
    a!dropdownField(label: "Department", ...)
  },
  buttons: a!buttonLayout(
    primaryButtons: a!buttonWidget(label: "Submit", style: "SOLID", submit: true),
    secondaryButtons: a!buttonWidget(
      label: "Cancel",
      style: "OUTLINE",
      value: true,
      saveInto: ri!cancel,
      submit: true,
      validate: false
    )
  )
)
```
The title goes in `titleBar`, never `label:`. Cancel is an `OUTLINE` button that saves `true` into
`ri!cancel` and submits without validating; the examples below abbreviate it as `/* Cancel */`.

## Core FormLayout Parameters
- **titleBar**: Text or CardLayout for form header
- **contents**: Array of form components and layouts
- **contentsWidth**: Width of form contents (not including the header)
- **buttons**: ButtonLayout for form actions
- **backgroundColor**: Form background color
- **validations**: Form-level error messages
- **focusOnFirstInput**: Optional automatic focus management

## ContentsWidth - Limiting width of form contents

### Available ContentsWidth Values
Valid values are `"EXTRA_NARROW"`, `"NARROW"`, `"MEDIUM"`, `"WIDE"`, `"FULL"`. Explicitly set the right contentsWidth for form contents:
- **FULL**: Edge-to-edge, uses full container width
- **WIDE**: 1120px maximum width, centered
- **MEDIUM**: 800px maximum width, centered
- **NARROW**: 560px maximum width, centered - one column of fields only
- **EXTRA_NARROW**: 400px maximum width, centered - USE RARELY, only for very short forms

These are form widths: they are larger than the column/pane/card widths of the same name (a NARROW column is 240px; a NARROW form is 560px).

### Defaults by Context
When `contentsWidth` is not set, the width depends on where the form is shown:

| Context | Default ContentsWidth |
|---------|----------------------|
| Page (not a dialog) | NARROW |
| Dialog | FULL |
| Contents is an `a!paneLayout()` | always FULL (contentsWidth is ignored) |

Because the page default is NARROW, a form left unset renders as a 560px column on a page — set the width explicitly.

### When to Use Each Width
```sail
a!formLayout(
  contentsWidth: "FULL",        // To maximize horizontal space or when using columnsLayout inside form contents to govern layout
  contentsWidth: "WIDE",        // Dashboard-style forms with multiple columns, e.g. split into two AUTO columns
  contentsWidth: "MEDIUM",      // Standard single-column forms
  contentsWidth: "NARROW",      // Simple login/signup forms
  contentsWidth: "EXTRA_NARROW" // Rarely used - too narrow
)
```

## Decision Matrix: ContentsWidth vs ColumnsLayout

| Scenario | Solution | Reasoning |
|----------|----------|-----------|
| Single-column form | `contentsWidth: "MEDIUM"` | Simple, built-in constraint |
| Multi-column layout | `contentsWidth: "FULL"` + columnsLayout | Need column control |
| Full-width dashboard | `contentsWidth: "FULL"` | No constraints needed |
| Narrow login form | `contentsWidth: "NARROW"` | Very simple mini forms in cards |

For the multi-column case, AUTO margin columns sit either side of the fixed-width content columns
(see "Complex, Multi-Column Form Structure" below).

## TitleBar Options - Different Ways to Add Headers

FormLayout provides multiple ways to create headers, from simple text to complex styled headers with images and sidebars.

### 1. Simple Text String
`titleBar: "Employee Registration"` — the most basic header, as in the first example above.

### 2. Header Templates

Appian provides pre-built header templates for common design patterns.

#### a!headerTemplateSimple
A clean, simple header that aligns with content width.

```sail
a!formLayout(
  titleBar: a!headerTemplateSimple(
    title: "Project Settings",
    secondaryText: "Configure your project preferences and team access",
    titleColor: "#1F2937",
    secondaryTextColor: "#6B7280",
    stampIcon: "cog",
    stampColor: "ACCENT"
  ),
  contentsWidth: "MEDIUM",
  contents: {...}
)
```
**Parameters:**
- `title`: Main heading text
- `secondaryText`: Subtitle or description
- `titleColor`: Color for main title (hex or enumeration)
- `secondaryTextColor`: Color for subtitle
- `stampIcon`: Optional decorative icon
- `stampColor`: Color for the stamp icon

#### a!headerTemplateFull
A full-width header with background color that spans the entire screen.

```sail
a!formLayout(
  titleBar: a!headerTemplateFull(
    title: "Annual Performance Review",
    secondaryText: "Fiscal Year 2024 Employee Evaluation",
    backgroundColor: "#2563EB",
    titleColor: "#FFFFFF",
    secondaryTextColor: "#DBEAFE",
    stampIcon: "star",
    stampColor: "#FFFFFF"
  ),
  contentsWidth: "WIDE",
  contents: {...}
)
```

**Parameters:**
- `title`: Main heading text
- `secondaryText`: Subtitle or description
- `backgroundColor`: Full-width background color
- `titleColor`: Color for main title
- `secondaryTextColor`: Color for subtitle
- `stampIcon`: Optional decorative icon
- `stampColor`: Color for the stamp icon

#### a!sidebarTemplate
Displays a sidebar on desktop that becomes a header on mobile/narrow screens.

```sail
a!formLayout(
  titleBar: a!sidebarTemplate(
    title: "Task Management",
    secondaryText: "Organize and track your daily tasks",
    image: a!webImage(source: "https://example.com/task-icon.png"),
    additionalContents: {
      a!richTextDisplayField(
        value: {
          a!richTextIcon(icon: "clock-o", color: "SECONDARY"),
          " ",
          a!richTextItem(text: "Due: Today", color: "SECONDARY", size: "SMALL")
        },
        labelPosition: "COLLAPSED"
      )
    }
  ),
  contentsWidth: "MEDIUM",
  contents: {...}
)
```

**Parameters:**
- `title`: Main heading text
- `secondaryText`: Subtitle or description
- `image`: Optional decorative image
- `additionalContents`: Extra components below the text

## Form Structure Best Practices

### Basic Form Structure
```sail
a!formLayout(
  titleBar: "Form Title",
  contentsWidth: "MEDIUM",
  contents: {
    a!cardLayout(
      contents: {
        a!sectionLayout(
          label: "Section 1",
          contents: {
            a!textField(...), 
            a!dropdownField(...) 
          }
        )
      },
      style: "NONE",
      showBorder: true,
      showShadow: false,
      shape: "ROUNDED",
      padding: "STANDARD"
    )
  },
  buttons: a!buttonLayout(
    primaryButtons: a!buttonWidget(label: "Submit", style: "SOLID", submit: true),
    secondaryButtons: { /* Cancel */ }
  )
)
```

### Complex, Multi-Column Form Structure
`contentsWidth: "FULL"` hands the width to a columnsLayout: AUTO margin columns, a `WIDE` main
column with one card per section, an `EXTRA_NARROW` spacer and a `MEDIUM` side column for
instructions. Set `inputPurpose` on personal-information fields so the browser can autocomplete them.

```sail
a!formLayout(
  titleBar: a!headerTemplateFull(
    title: "Create Your Account",
    secondaryText: "Join our platform and start your journey today",
    backgroundColor: "#1C2C44",
    titleColor: "#FFFFFF",
    secondaryTextColor: "#E8F4FD"
  ),
  contentsWidth: "FULL", /* layout is delegated to the columnsLayout */
  backgroundColor: "#F5F6F8",
  contents: a!columnsLayout(
    columns: {
      a!columnLayout(width: "AUTO"), /* margin */
      a!columnLayout(
        width: "WIDE",
        contents: {
          a!cardLayout(
            contents: a!sectionLayout(
              label: "Contact Information",
              labelColor: "STANDARD",
              contents: {
                a!textField(
                  label: "Email Address",
                  value: local!email,
                  saveInto: local!email,
                  required: true,
                  inputPurpose: "EMAIL"
                ),
                a!textField(
                  label: "Phone Number",
                  value: local!phone,
                  saveInto: local!phone,
                  inputPurpose: "PHONE_NUMBER"
                )
              }
            ),
            style: "#FFFFFF",
            shape: "ROUNDED",
            showBorder: true,
            padding: "STANDARD",
            marginBelow: "STANDARD"
          )
          /* ...one card per further section ("About You": names side by side in a
             two-column columnsLayout, then a!encryptedTextField for passwords) */
        }
      ),
      a!columnLayout(width: "EXTRA_NARROW"), /* spacer */
      a!columnLayout(
        width: "MEDIUM",
        contents: a!cardLayout(
          contents: a!sectionLayout(
            label: "Getting Started",
            labelColor: "STANDARD",
            contents: { /* a!richTextDisplayField with instructions */ }
          ),
          style: "NONE",
          shape: "ROUNDED",
          showBorder: true,
          padding: "STANDARD"
        )
      ),
      a!columnLayout(width: "AUTO") /* margin */
    }
  ),
  buttons: a!buttonLayout(
    primaryButtons: a!buttonWidget(
      label: "Create Account",
      style: "SOLID",
      submit: true,
      loadingIndicator: true
    ),
    secondaryButtons: { /* Cancel */ }
  )
)
```
