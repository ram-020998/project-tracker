# Message Banners

Show a status, warning or error message with `a!messageBanner`. Do not build banners from tinted
`a!cardLayout`s or sections of coloured rich text: the banner component is the one screen readers
can announce, and its colours, icon and decorative bar come from its own parameters.

## Skeleton

```sail
a!localVariables(
  local!showBanner: true,
  {
    a!messageBanner(
      primaryText: "Case 1123 was closed",
      secondaryText: "A survey has been sent to the customer.",
      backgroundColor: "SUCCESS",
      highlightColor: "POSITIVE",
      icon: "check-circle",
      shape: "SEMI_ROUNDED",
      announceBehavior: "DISPLAY_AND_ANNOUNCE",
      showWhen: local!showBanner
    ),
    /* Optional actions sit directly after the banner */
    a!buttonArrayLayout(
      align: "END",
      buttons: a!buttonWidget(
        label: "Dismiss",
        icon: "times",
        size: "SMALL",
        style: "OUTLINE",
        accessibilityText: "Dismiss case closed message",
        value: false,
        saveInto: local!showBanner
      ),
      showWhen: local!showBanner
    )
  }
)
```

`primaryText` and `secondaryText` are plain text (first line and the line beneath it). The `icon`
is decorative and is not read by screen readers, so the text must carry the meaning.

## Variations

| Variation | Set |
|---|---|
| Info | `backgroundColor: "INFO"`, `highlightColor: "INFO"` (both defaults), `icon: "info-circle"` |
| Success | `backgroundColor: "SUCCESS"`, `highlightColor: "POSITIVE"`, `icon: "check-circle"` |
| Warning | `backgroundColor: "WARN"`, `highlightColor: "WARN"`, `icon: "exclamation-triangle"` |
| Error | `backgroundColor: "ERROR"`, `highlightColor: "NEGATIVE"`, `icon: "exclamation-triangle"` |
| Closed / locked (no semantic colour) | hex colours: `backgroundColor: "#F2F2F5"`, `highlightColor: "#5C5C66"`, `icon: "lock"` |
| Custom tint | any hex in `backgroundColor` / `highlightColor`; add two digits (`00`-`FF`) to a background hex for transparency. House tints: info `#F0F2FC`/`#143CCC`, success `#EDFCEA`/`#24990F`, warning `#FFF9DB`/`#E5BF00`, error `#FFEFEF`/`#B22D2D` |
| Message appears after an action (save, submit, validation) | `announceBehavior: "DISPLAY_AND_ANNOUNCE"` so the text is read aloud when the banner is evaluated |
| Persistent message (always part of the page) | `announceBehavior: "DISPLAY_ONLY"` (the default); keep or drop the bar with `showDecorativeBar` at the designer's discretion |
| Screen-reader-only notice | `announceBehavior: "ANNOUNCE_ONLY"` with `showWhen: true` — not displayed, but read aloud. `showWhen: false` means neither displayed nor announced |
| Extra spoken context | `accessibilityText` (announced, not shown) |
| Shape and spacing | `shape`: `"SQUARED"` (default), `"SEMI_ROUNDED"`, `"ROUNDED"`; `marginAbove` (default `"NONE"`) and `marginBelow` (default `"STANDARD"`) |

In Appian Mobile the banner always behaves as `"DISPLAY_ONLY"`.

## Actions

Actions may open a dialog, expand or collapse more information, or dismiss the banner. Put them in
an `a!buttonArrayLayout` (or a rich-text link) directly after the banner, shown under the same
condition.

- One button: `style: "OUTLINE"`. Two: `style: "SOLID", color: "ACCENT"` for the prominent action
  and `style: "LINK"` for the secondary one. Use `size: "SMALL"` for all of them, and put no more
  than two actions with a banner.
- A link: set `link` on an `a!richTextItem` with `linkStyle: "STANDALONE"`. Do not place links next
  to each other — adjacent links invite mistaken clicks.
- A dismiss control ("X" or Dismiss): set `accessibilityText: "Dismiss {name of the item}"`. An
  icon-only dismiss needs that text (on a button) or `altText`/`caption` (on a rich-text icon link).
