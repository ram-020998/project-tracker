# SAIL Card Choice Field Usage Instructions

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Overview
CardChoiceField displays selectable options as styled cards rather than radio buttons or checkboxes. Each card shows text and an optional icon through a predefined template. Use it when options need more context than a plain text label: plans, features or configurations to choose between, categories with descriptions or visual identifiers, or picking a chart type, layout or view.

## CardChoiceField vs Custom Pattern vs Simple Fields

**Use `a!cardChoiceField` when** every card has the same structure — a title, a description and an optional icon — with no conditional content and the standard selection highlighting is enough. It is simpler, so prefer it whenever a template meets the requirement.

**Use the custom card choice pattern** (`a!cardGroupLayout` of linked `a!cardLayout`s) **when cards need**:
- **Multiple component types** in one card (stamp + text + tag + icon)
- **Conditional elements** (e.g. a "NO FEES" tag on only one option)
- **Custom selection indicators** (checkmarks, coloured borders, custom backgrounds)
- **Complex or differing layouts** (3+ content areas, sideBySideLayout with 3+ items, several clickable areas)

**❌ Use simple form fields instead for:**
- **Simple text choices** → `a!radioButtonField()` or `a!checkboxField()`
- **Large lists (15+ items)** → `a!dropdownField()` with search
- **Hierarchical choices** → cascading `a!dropdownField()`s (the second's choices filtered by the first's value) — dropdowns have no option grouping
- **Single-word selections** → `a!radioButtonField(choiceLayout: "COMPACT")` — `a!tagField()` is display-only and cannot be selected

## CardChoiceField Implementation

### Core Parameters
- **data**: the options — a record type reference or `a!recordData()` (for a managed value set, its reference table), or a list of maps for a fixed set of options
- **cardTemplate**: the card layout; reads each option through `fv!data` (record data: `fv!data['recordType!Plan.fields.label']`). `fv!index`, `fv!identifier`, `fv!isFirst`, `fv!isLast` are also available
- **value** / **saveInto**: the selected card id(s) (a list for multiple selections)
- **maxSelections**: 1 for radio behaviour, >1 for checkbox behaviour
- **label**: always set it (the group's accessible name)
- **showShadow**: drop shadows on cards (default false)
- **spacing**: `"STANDARD"` (default, recommended), `"MORE"`, `"EVEN_MORE"`
- **align**: `"START"` (default, recommended), `"CENTER"`, `"END"`
- **disabled**: prevents interaction (greyed out)

### Templates
All three take `id` (required, unique), `primaryText`, `secondaryText`, `icon`, `iconColor`, `iconAltText`, `tooltip`, `showWhen`:
- `a!cardTemplateTile()` → simple tile layout
- `a!cardTemplateBarTextStacked()` → bar with title stacked over subtitle
- `a!cardTemplateBarTextJustified()` → bar with left-aligned, justified text

### Examples

```sail
/* Options from a reference table */
a!cardChoiceField(
  label: "Choose Your Plan",
  data: a!recordData(
    recordType: 'recordType!Plan',
    filters: a!queryFilter(field: 'recordType!Plan.fields.isActive', operator: "=", value: true)
  ),
  sort: a!sortInfo(field: 'recordType!Plan.fields.sortOrder', ascending: true),
  cardTemplate: a!cardTemplateBarTextStacked(
    id: fv!data['recordType!Plan.fields.id'],
    primaryText: fv!data['recordType!Plan.fields.label'],
    secondaryText: fv!data['recordType!Plan.fields.description']
  ),
  value: local!selectedPlanId,
  saveInto: local!selectedPlanId,
  maxSelections: 1
)

/* A fixed set of options as literal data, with tiles and icons */
a!cardChoiceField(
  label: "Content Type",
  data: {
    a!map(id: "document", title: "Document", icon: "file-text-o"),
    a!map(id: "image", title: "Image", icon: "picture-o"),
    a!map(id: "video", title: "Video", icon: "video-camera"),
    a!map(id: "audio", title: "Audio", icon: "music")
  },
  cardTemplate: a!cardTemplateTile(id: fv!data.id, primaryText: fv!data.title, icon: fv!data.icon),
  value: local!contentType,
  saveInto: local!contentType,
  maxSelections: 1
)
```

## Custom Card Choice Pattern

`a!cardGroupLayout` over `a!forEach`; each card is linked with `a!dynamicLink(value: fv!item.id, saveInto: local!selectedId)` and styled by whether it is selected (`style` for the background, `borderColor` for the border). Set `accessibilityText: "Selected"` on the selected card and none on the others, so screen readers hear the state the styling shows. The same pattern works over a query result when the options come from records.

```sail
a!localVariables(
  local!paymentMethods: {
    a!map(id: "card", name: "Credit Card", description: "Visa, Mastercard, American Express", icon: "credit-card", color: "#3B82F6"),
    a!map(id: "paypal", name: "PayPal", description: "Pay with your PayPal account", icon: "shield", color: "#EAB308"),
    a!map(id: "bank", name: "Bank Transfer", description: "Direct bank transfer", icon: "building", color: "#059669")
  },
  local!selectedPaymentId: "card",
  a!cardGroupLayout(
    label: "Payment Method",
    cardWidth: "MEDIUM",
    spacing: "STANDARD",
    cards: a!forEach(
      items: local!paymentMethods,
      expression: a!localVariables(
        local!isSelected: local!selectedPaymentId = fv!item.id,
        a!cardLayout(
          link: a!dynamicLink(value: fv!item.id, saveInto: local!selectedPaymentId),
          /* Selection state for screen readers: "Selected" only on the selected card */
          accessibilityText: if(local!isSelected, "Selected", null),
          style: if(local!isSelected, "#EFF6FF", "#FFFFFF"),
          borderColor: if(local!isSelected, "ACCENT", "STANDARD"),
          shape: "ROUNDED",
          padding: "STANDARD",
          showShadow: true,
          contents: a!sideBySideLayout(
            alignVertical: "MIDDLE",
            spacing: "STANDARD",
            items: {
              a!sideBySideItem(
                width: "MINIMIZE",
                item: a!stampField(
                  labelPosition: "COLLAPSED",
                  icon: fv!item.icon,
                  backgroundColor: fv!item.color,
                  contentColor: "#FFFFFF",
                  size: "TINY",
                  shape: "ROUNDED"
                )
              ),
              a!sideBySideItem(
                item: a!richTextDisplayField(
                  labelPosition: "COLLAPSED",
                  value: {
                    a!richTextItem(text: fv!item.name, style: "STRONG"),
                    char(10),
                    a!richTextItem(text: fv!item.description, color: "SECONDARY", size: "SMALL")
                  }
                )
              ),
              /* Conditional element: only one option shows the tag */
              a!sideBySideItem(
                width: "MINIMIZE",
                showWhen: fv!item.id = "paypal",
                item: a!tagField(
                  labelPosition: "COLLAPSED",
                  size: "SMALL",
                  tags: a!tagItem(text: "NO FEES", backgroundColor: "POSITIVE")
                )
              ),
              /* Custom selection indicator (decorative: the card's accessibilityText carries the state) */
              a!sideBySideItem(
                width: "MINIMIZE",
                showWhen: local!isSelected,
                item: a!richTextDisplayField(
                  labelPosition: "COLLAPSED",
                  value: a!richTextIcon(icon: "check", color: "ACCENT", size: "MEDIUM")
                )
              )
            }
          )
        )
      )
    )
  )
)
```
