# Figma Variables and Text Styles to SAIL Values

Maps the variables, text styles and effect styles of the Appian SAIL Component Library (Figma) to
SAIL parameter values. Read the bound variable name from the design (`get_variable_defs` on the
node), find it here, and use the SAIL value in the right column. The Figma name and the SAIL
value do not resemble each other (`Brand/Appian Blue` is `"ACCENT"`), so resolve through the
tables and never by pattern-matching names.

This file translates what `get_variable_defs` returns: bound variables, text styles and effect
styles. Values of a component's own variant and boolean properties (Choice Style, Label Position)
are in [figma-components.md](figma-components.md), next to the property. Button Style and Stamp
size sit here, beside their colors and sizes. A parameter's full list of valid values is in
[component-reference.md](../component-reference.md) and the Appian documentation (`SKILL.md`
"Looking Up a Function or Component"). For which parameters to check on each instance see
[figma-components.md](figma-components.md).

## Contents

- [Shape](#shape)
- [Size](#size)
- [Margin, padding and spacing](#margin-padding-and-spacing)
- [Border](#border)
- [Colors](#colors)
- [Text styles](#text-styles)
- [Effects](#effects)
- [Images](#images)
- [Billboard and overlays](#billboard-and-overlays)
- [Grids](#grids)

---

## Shape

`shape` on `a!cardLayout`, `a!boxLayout`, `a!stampField`, `a!messageBanner`, `a!agentChatField` (`shape` on `a!agentChatField` is 26.7 and later).

| Figma variable | Radius | SAIL value |
|---|---|---|
| `Squared` | 0px | `"SQUARED"` (default) |
| `Semi Rounded` | 4px | `"SEMI_ROUNDED"` |
| `Rounded` | 8px | `"ROUNDED"` |
| `More Rounded` | 20px | none: validation rejects `"MORE_ROUNDED"` on cards and stamps |

Judge a card, box, banner or stamp corner from a screenshot, then cross-check with
`get_variable_defs` on that node. If the code export's radius class and the screenshot disagree,
trust the screenshot and tell the user. A button's shape is a site setting and a card's is its
own, so the button's shape says nothing about the card.

Buttons, inputs and dialogs take their shape from the **site**, not from the component. See
[Site-level settings](figma-to-sail.md#site-level-settings).

## Size

### Height

`height` on `a!cardLayout`; `cardHeight` on `a!cardGroupLayout`.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Height/Extra Short` | 60 | `"EXTRA_SHORT"` |
| `Height/Short` | 120 | `"SHORT"` |
| `Height/Short Plus` | 180 | `"SHORT_PLUS"` |
| `Height/Medium` | 240 | `"MEDIUM"` |
| `Height/Medium Plus` | 300 | `"MEDIUM_PLUS"` |
| `Height/Tall` | 360 | `"TALL"` |
| `Height/Tall Plus` | 480 | `"TALL_PLUS"` |
| `Height/Extra Tall` | 600 | `"EXTRA_TALL"` |

When the design has no fixed height and the card should size to its content, use `"AUTO"`.

### Width

`cardWidth` on `a!cardGroupLayout`; `width` on `a!pane` and `a!columnLayout`. `a!cardGroupLayout`
and `a!pane` stop at `"WIDE_PLUS"`: `Width/Extra Wide` (1440) is accepted by `a!columnLayout` only.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Width/Extra Narrow` | 80 | `"EXTRA_NARROW"` |
| `Width/Narrow` | 240 | `"NARROW"` |
| `Width/Narrow Plus` | 320 | `"NARROW_PLUS"` |
| `Width/Medium` | 400 | `"MEDIUM"` (default) |
| `Width/Medium Plus` | 560 | `"MEDIUM_PLUS"` |
| `Width/Wide` | 800 | `"WIDE"` |
| `Width/Wide Plus` | 1120 | `"WIDE_PLUS"` |
| `Width/Extra Wide` | 1440 | `"EXTRA_WIDE"` |

`a!columnLayout` has no "hug content" width. Its choices are `"AUTO"` (even split with sibling
`AUTO` columns), `"1X"` to `"10X"`, or the fixed sizes above. A column that holds a small
fixed-size element (a stamp, an icon) next to a wide one needs an explicit fixed width, or it
takes an even share of the row. For a row where a small element hugs its content, use a side by
side layout instead ([figma-components.md](figma-components.md#hug-content-element-next-to-text)).

### Form width

`contentsWidth` on `a!formLayout` and `a!wizardLayout`. Both also accept `"EXTRA_WIDE"` and
`"FULL"`, which the library has no variable for.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Form Width/Extra Narrow` | 400 | `"EXTRA_NARROW"` |
| `Form Width/Narrow` | 560 | `"NARROW"` |
| `Form Width/Medium` | 800 | `"MEDIUM"` |
| `Form Width/Wide` | 1120 | `"WIDE"` |

### Dialog

Dialog size is not an interface parameter. A record action opens in a dialog, and its size is set
on the record action: `dialogWidth` and `dialogHeight` on the action (`addRecordTypeAction`,
`updateRecordTypeAction`). Dialog corner shape is a site setting.

| Figma | Pixels | `dialogHeight` |
|---|---|---|
| `Dialog/Height/Short` | 340 | `"SHORT"` |
| `Dialog/Height/Medium` | 480 | `"MEDIUM"` |
| `Dialog/Height/Tall` | 640 | `"TALL"` |
| `Dialog/Height/Extra Tall` | 820 | `"EXTRA_TALL"` |

| Figma | Pixels | `dialogWidth` |
|---|---|---|
| `Dialog/Width/Narrow` | 480 | `"NARROW"` |
| `Dialog/Width/Medium` | 720 | `"MEDIUM"` |
| `Dialog/Width/Medium Plus` | 960 | `"MEDIUM_PLUS"` (default) |
| `Dialog/Width/Wide` | 1200 | `"WIDE"` |
| `Dialog/Width/Extra Wide` | 1440 | `"EXTRA_WIDE"` |

The actions also accept `"AUTO"` (default) and `"FIT"` for height, and `"FIT"` for width.

### Stamp

`size` on `a!stampField`. Map by the rendered pixel size, not by the variant label: a 40px stamp
is `"TINY"`, not `"SMALL"` (60px).

| Figma | Pixels | SAIL value |
|---|---|---|
| `Stamp/Extra Tiny` | 26 | `"EXTRA_TINY"` |
| `Stamp/Tiny` | 40 | `"TINY"` |
| `Stamp/Small` | 60 | `"SMALL"` |
| `Stamp/Medium` | 85 | `"MEDIUM"` (default) |
| `Stamp/Large` | 140 | `"LARGE"` |

A stamp's `shape`, `align` and `link` are easy to leave at the default while `icon`, `text` and
colors get set. Check them on every instance.

### Icon

`size` on `a!richTextIcon`.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Icon/Small` | 12 | `"SMALL"` |
| `Icon/Standard` | 14 | `"STANDARD"` (default) |
| `Icon/Medium` | 17 | `"MEDIUM"` |
| `Icon/Medium Plus` | 24 | `"MEDIUM_PLUS"` |
| `Icon/Large` | 32 | `"LARGE"` |
| `Icon/Large Plus` | 52 | `"LARGE_PLUS"` |
| `Icon/Extra Large` | 72 | `"EXTRA_LARGE"` |

## Margin, padding and spacing

### Margin

`marginAbove` and `marginBelow` on most components.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Margin/None` | 0 | `"NONE"` |
| `Margin/Even Less` | 4 | `"EVEN_LESS"` |
| `Margin/Less` | 7 | `"LESS"` |
| `Margin/Standard` | 14 | `"STANDARD"` (default) |
| `Margin/More` | 28 | `"MORE"` |
| `Margin/Even More` | 56 | `"EVEN_MORE"` |

Measure the gaps instead of guessing them. See
[Build](figma-to-sail.md#build).

### Padding

`padding` on `a!cardLayout`, `a!boxLayout`, `a!sectionLayout`. It is one enum, not independent
horizontal and vertical values, and the lower tiers differ by axis:

| SAIL value | Vertical | Horizontal |
|---|---|---|
| `"NONE"` | 0 | 0 |
| `"EVEN_LESS"` | 4 | 6 |
| `"LESS"` | 8 | 12 |
| `"STANDARD"` | 18 | 24 |
| `"MORE"` | 32 | 32 |
| `"EVEN_MORE"` | 64 | 64 |

Check both axes against this table before deciding a design's padding has no match. A design
with unequal vertical and horizontal padding often matches a tier exactly. The Figma Card
component is bound to `Card/Padding/Less` (8 / 12), which is `padding: "LESS"`; a card bound to
`Card/Padding/Standard` (18 / 24) is `"STANDARD"`. On a card (`a!cardLayout`) the default is
`"LESS"`, not `"STANDARD"`.

### Spacing

`spacing` on `a!columnsLayout`, `a!cardGroupLayout`. This is the gap between siblings, not the
padding inside one element. Do not reuse one for the other.

| Figma | Pixels | SAIL value |
|---|---|---|
| `Spacing/None` | 0 | `"NONE"` |
| `Spacing/Dense` | 10 | `"DENSE"` |
| `Spacing/Standard` | 20 | `"STANDARD"` (default) |
| `Spacing/Sparse` | 40 | `"SPARSE"` |

## Border

| Figma | Pixels | SAIL |
|---|---|---|
| `Width/Input` | 1 | default input border |
| `Width/Card` | 1 | `showBorder: true` on a card; `borderWeight: "THIN"` (default; `borderWeight` is 26.7 and later) |
| `Width/Medium` | 2 | `borderWeight: "MEDIUM"` |
| `Width/Thick` | 3 | `borderWeight: "THICK"` |

## Colors

### Brand

Not tied to one parameter. `Brand/Appian Blue` (#2322f0) is the library's accent color, and
`"ACCENT"` in SAIL renders as the **site's** accent color, which is not always this blue
([Site-level settings](figma-to-sail.md#site-level-settings)). The other `Brand/*` colors (Dark
Blue, Pale Blue, Cheddar, Pomegranate, Power Green, Turbo Purple) have no named SAIL value, so use
the hex from `get_variable_defs`.

### Text

`color` on `a!richTextItem`. `Text/Primary` is `"STANDARD"` (default) and `Text/Secondary` is
`"SECONDARY"`. `Text/Placeholder`, `Text/Subtle`, `Text/On Accent` and `Text/Disabled` come from
the component (`placeholder`, `instructions`, `style` and `color`, `disabled: true`), so they need
no color parameter.

### Semantic

| Figma | Hex | SAIL value |
|---|---|---|
| `Semantic/Info` | #115ebb | `"ACCENT"` in rich text |
| `Semantic/Positive` | #117c00 | `"POSITIVE"` |
| `Semantic/Negative` | #b2002c | `"NEGATIVE"` |
| `Semantic/Warn` | #d97706 | `"WARN"` |
| `Semantic/Info Background` | #ebf4ff | card `style: "INFO"` |
| `Semantic/Positive Background` | #edf7ee | card `style: "SUCCESS"` |
| `Semantic/Negative Background` | #fdedf0 | card `style: "ERROR"` |
| `Semantic/Warn Background` | #fff5e6 | card `style: "WARN"` |

### Surface

Only some `Surface/*` variables have a SAIL parameter:

| Figma | SAIL |
|---|---|
| `Surface/Container Background` (#f0f0f0) | card `style: "STANDARD"` |
| `Surface/Background Alt` | alternating grid rows (`shadeAlternateRows`) |
| `Surface/Container Border` | `showBorder: true` on a card |
| `Surface/Secondary` | tag `"SECONDARY"` |

`Surface/Background`, `Input Border`, `Subtle Border`, `Disabled Background` and `Light Gray` are
component defaults and need no parameter.

### Cards

`style` on `a!cardLayout`.

| Figma variable | SAIL `style` |
|---|---|
| `Component/Card/Background` | `"NONE"` (white) |
| `Component/Card/Background Standard` | `"STANDARD"` (#f0f0f0) |
| `Component/Card/Background Accent` | `"ACCENT"` |
| `Component/Card/Background Info` | `"INFO"` |
| `Component/Card/Background Positive` | `"SUCCESS"` |
| `Component/Card/Background Negative` | `"ERROR"` |
| `Component/Card/Background Warn` | `"WARN"` |
| `Component/Card/Background Charcoal` / `Navy` / `Plum` | `"CHARCOAL_SCHEME"` / `"NAVY_SCHEME"` / `"PLUM_SCHEME"` |
| `Component/Card/Border` | `showBorder: true` |

### Buttons

`style` and `color` on `a!buttonWidget`. The Figma Button's `Style` variant maps one to one:
`Outline` is `"OUTLINE"` (default), `Ghost` is `"GHOST"`, `Link` is `"LINK"`, `Solid` is
`"SOLID"`. There is no separate color variant. Read the bound fill or border variable on the
instance with `get_variable_defs`:

| Bound variable resolves to | SAIL `color` |
|---|---|
| `Brand/Appian Blue` (`Component/Button/Primary Background`, `Secondary Border`) | `"ACCENT"` (default) |
| `Semantic/Negative` (`Component/Button/Destructive Background`) | `"NEGATIVE"` |
| a secondary gray | `"SECONDARY"` |
| anything else | the hex value |

Text color follows `style` and `color`. `Component/Button/Disabled *` is `disabled: true`.

### Tags

`backgroundColor` and `textColor` on `a!tagItem`. Set both when the design shows colored text.

| Figma variable | SAIL `backgroundColor` |
|---|---|
| `Component/Tag/Accent Background` | `"ACCENT"` |
| `Component/Tag/Positive Background` | `"POSITIVE"` |
| `Component/Tag/Negative Background` | `"NEGATIVE"` |
| `Component/Tag/Secondary Background` | `"SECONDARY"` (#dddddd), text `"STANDARD"` |
| `Component/Tag/Warn Background` | `"WARN"` |

If the instance exposes no color variant, pick the color that matches the tag's meaning (a red
tag is `"NEGATIVE"`).

### Inputs and links

Input borders (`Component/Input/Border *`) and `Component/Link/Default` and `Visited` are component
defaults. `Component/Input/Background Disabled` is `disabled: true`.

### Message banners

`a!messageBanner`. The Figma component exposes only `Shape` and `Show Border`, so the type
comes from the colors. Set `backgroundColor`, `highlightColor` and `icon` together from one
row. `highlightColor` is the decorative bar and is independent of the fill. Also check `shape`
and `showDecorativeBar`.

| Type | Background and bar color | `backgroundColor` | `highlightColor` | `icon` |
|---|---|---|---|---|
| Info | #ebf4ff / #115ebb | `"INFO"` | `"INFO"` | `"info-circle"` |
| Success | #edf7ee / #117c00 | `"SUCCESS"` | `"POSITIVE"` | `"check-circle"` |
| Error | #fdedf0 / #b2002c | `"ERROR"` | `"NEGATIVE"` | `"exclamation-circle"` |
| Warn | #fff5e6 / #d97706 | `"WARN"` | `"WARN"` | `"exclamation-triangle"` |

`backgroundColor` and `highlightColor` use different names for the same type (`"SUCCESS"` and
`"POSITIVE"`), so they do not share one enum.

### Dark color schemes

`backgroundColor` takes `"CHARCOAL_SCHEME"`, `"NAVY_SCHEME"` or `"PLUM_SCHEME"` on
`a!cardLayout`, `a!formLayout`, `a!wizardLayout`, `a!headerContentLayout` and `a!pane`.

Text on a dark card, header card or title bar uses `color: "STANDARD"`, which adjusts to the
background, which a hex white does not. The one exception is a subtitle the design shows visibly
dimmer than the title: use `"#DDDDDD"`. The same applies to `titleColor` and
`secondaryTextColor` on a title bar template.

## Text styles

Figma has no heading or rich text component. Every text layer is a text style on a text layer,
so decide the SAIL mechanism from the **style name**, never from size or weight. A heading and a
section label can look identical.

| Figma text style | SAIL mechanism |
|---|---|
| `Heading/*` | `a!headingField` (a real heading, not rich text). Set `size`, `headingTag`, `fontWeight`, and check `align` and `link` |
| `Body/*` | `a!richTextItem` inside an `a!richTextDisplayField`'s `value` |
| `Section Label/*` | the `label` and `labelSize` of the `a!sectionLayout` or `a!boxLayout` itself |
| `Label/Component` | the `label` of the input the text belongs to |
| `Label/Box` | the `label` of an `a!boxLayout`. If the text is **not** attached to a real box layout (for example "Claim progress" above a milestone list), use `a!headingField(size: "EXTRA_SMALL", fontWeight: "SEMI_BOLD", headingTag: "H2")` |

One visual block of text that mixes styles (a bold name then plain text) is one
`a!richTextDisplayField` with one `a!richTextItem` per run. Start a new component only when the
layers show a real gap. Text layers that touch (each starts where the previous ends) are one
block with line breaks (`char(10)`).

### Heading and section label sizes

| Figma size | Pixels | `a!headingField` `size` | `labelSize` |
|---|---|---|---|
| Extra Small | 14 | `"EXTRA_SMALL"` | `"EXTRA_SMALL"` |
| Small | 17 | `"SMALL"` | `"SMALL"` |
| Medium | 22 | `"MEDIUM"` | `"MEDIUM"` |
| Medium Plus | 26 | `"MEDIUM_PLUS"` | `"MEDIUM_PLUS"` |
| Large | 30 | `"LARGE"` | `"LARGE"` |
| Large Plus | 52 | `"LARGE_PLUS"` | `"LARGE_PLUS"` |

`fontWeight` takes `"LIGHT"`, `"REGULAR"`, `"SEMI_BOLD"`, `"BOLD"`. Headings are Regular;
section labels are Bold or SemiBold. Label font weight on sections and boxes and the `"LIGHT"` and
`"SEMI_BOLD"` rich text weights are 26.7 and later.

Every `Heading/*` token that appears in the variable definitions of the frame must end up as at
least one `a!headingField`. A card's customer name in `Heading/Small` is a heading even though
it is bold and small. Bold rich text is not a substitute, because a screen reader cannot tell it
is a heading. `get_variable_defs` on a parent only lists tokens used somewhere inside it; read
the code export, or run it on the text node, to attribute a token to a layer.

### Body text

`size` on `a!richTextItem`.

| Figma pixel size | SAIL `size` |
|---|---|
| 12 | `"SMALL"` |
| 14 | `"STANDARD"` (default) |
| 17 | `"MEDIUM"` |
| 24 | `"MEDIUM_PLUS"` |
| 32 | `"LARGE"` |
| 52 | `"LARGE_PLUS"` |
| 72 | `"EXTRA_LARGE"` |

The style decides what goes with the size:

| Figma style | SAIL |
|---|---|
| `Body/Plain Text/*` | the size alone |
| `Body/Bold Text/*` | `style: "STRONG"` |
| `Body/Secondary Text/*` (Open Sans Light) | `color: "SECONDARY"` |
| `Body/Italic/*` | `style: "EMPHASIS"` |
| `Body/Placeholder Text/*` | the input's `placeholder` |
| `Body/Link/*`, `Body/Plain Text/Standard Link` | an `a!richTextItem` with a link, or `a!linkField` |
| `Body/Instruction Text/Standard` (13px) | the input's `instructions` |

## Effects

`Elevation/Card Shadow` is `showShadow: true` on `a!cardLayout`.

## Images

For a decorative stock photo in the design (not a specific uploaded brand asset), use the
built-in example image instead of inventing a document reference:
`a!documentImage(document: a!EXAMPLE_TITLE_BAR_IMAGE())`. This is for the image parameter of
`a!headerTemplateImage` and similar. `a!headerTemplateSimple` has no image or background
parameter; use `a!headerTemplateImage` or `a!headerTemplateFull`.

## Billboard and overlays

`height` on `a!billboardLayout`:

| Figma | Pixels | SAIL value |
|---|---|---|
| `Height/Extra Short` | 100 | `"EXTRA_SHORT"` |
| `Height/Short` | 200 | `"SHORT"` |
| `Height/Short Plus` | 250 | `"SHORT_PLUS"` |
| `Height/Medium` | 300 | `"MEDIUM"` (default) |
| `Height/Medium Plus` | 375 | `"MEDIUM_PLUS"` |
| `Height/Tall` | 450 | `"TALL"` |
| `Height/Tall Plus` | 600 | `"TALL_PLUS"` |
| `Height/Extra Tall` | 750 | `"EXTRA_TALL"` |

`"AUTO"` has no Figma value: it grows with the content.

`width` on `a!columnOverlay`: Narrow 240 `"NARROW"`, Medium 400 `"MEDIUM"` (default), Wide 800
`"WIDE"`.

`style` on `a!barOverlay`, `a!columnOverlay`, `a!fullOverlay`:

| Figma | Background | SAIL `style` |
|---|---|---|
| `Style/Dark` | rgba(0,0,0,0.75) | `"DARK"` (default) |
| `Style/Semi Dark` | rgba(0,0,0,0.4) | `"SEMI_DARK"` |
| `Style/None` | transparent | `"NONE"` |
| `Style/Semi Light` | rgba(255,255,255,0.4) | `"SEMI_LIGHT"` |
| `Style/Light` | rgba(255,255,255,0.9) | `"LIGHT"` |

## Grids

A Grid with a Record Grid Filter and a "Clear Filters" button is a records-powered grid with
user filters. See [figma-components.md](figma-components.md#grid-with-filters).

`borderStyle` on `a!gridField`. Set it on every grid, because the documentation gives different
defaults on different pages. Read the strokes on the
Figma cells, not the grid's row-border variable (`Component/Grid/Row Border` only describes
separator lines):

| The design shows | `borderStyle` |
|---|---|
| row separators only | `"LIGHT"` |
| row separators and an outer frame, no column lines | `"LIGHT_WITH_OUTER_BORDERS"` |
| strokes on every cell, including the outer frame | `"STANDARD"` |

Grid header background is `Surface/Container Background`, row background `Surface/Background`,
hover `Surface/Background Alt`, and `shadeAlternateRows` follows the Figma `Shade Alternate`
property.
