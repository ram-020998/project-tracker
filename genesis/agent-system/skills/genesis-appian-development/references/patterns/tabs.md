# Tabs

## Prefer `a!tabLayout()` for Standard Tabs

For standard tab navigation, use the native `a!tabLayout()` component. See
`layouts/tab-layout-instructions.md` for usage, parameters, and patterns.

The pattern below is for **custom tab styling only** — use it when you need badges, counts on tab
labels, tabs integrated into a coloured page header, or custom decorative bar styling that the
native component doesn't support.

## Custom Tab Bar

Each tab is a linked card in a `NARROW` column with a bottom decorative bar; the selected tab is
STRONG with an `ACCENT` bar.

```sail
a!localVariables(
  local!tabs: { "Overview", "Details", "History", "Settings" },
  local!selectedTab: 1,
  /* Background of the page or tab-bar container. An unselected tab's bar is set to it, which
     hides the bar, since TRANSPARENT isn't available for decorativeBarColor */
  local!backgroundColor: "#FFFFFF",
  a!cardLayout(
    contents: {
      a!columnsLayout(
        columns: {
          a!forEach(
            items: local!tabs,
            expression: a!columnLayout(
              contents: a!cardLayout(
                contents: a!richTextDisplayField(
                  labelPosition: "COLLAPSED",
                  value: a!richTextItem(
                    text: fv!item,
                    style: if(fv!index = local!selectedTab, "STRONG", "PLAIN")
                  ),
                  align: "CENTER",
                  marginAbove: "STANDARD",
                  marginBelow: "LESS"
                ),
                /* No link on the selected tab */
                link: if(
                  fv!index = local!selectedTab,
                  {},
                  a!dynamicLink(value: fv!index, saveInto: local!selectedTab)
                ),
                style: "NONE",
                padding: "EVEN_LESS",
                marginBelow: "NONE",
                showBorder: false,
                decorativeBarPosition: "BOTTOM",
                decorativeBarColor: if(
                  fv!index = local!selectedTab,
                  "ACCENT",
                  local!backgroundColor
                ),
                /* Selection state for screen readers; removed when not selected */
                accessibilityText: if(fv!index = local!selectedTab, "Selected", null)
              ),
              width: "NARROW"
            )
          ),
          /* Empty filler column: always have an AUTO column */
          a!columnLayout(width: "AUTO")
        },
        marginBelow: "NONE",
        spacing: "NONE",
        showDividers: false
      ),
      a!cardLayout(
        contents: {
          /* Selected tab contents here, e.g. showWhen: local!selectedTab = 1 */
        },
        style: "NONE",
        padding: "STANDARD",
        marginBelow: "NONE",
        showBorder: false
      )
    },
    style: "TRANSPARENT",
    padding: "NONE",
    marginBelow: "STANDARD",
    showBorder: false
  )
)
```

## Variations

**Badge (count) on a tab.** Make `local!tabs` a list of maps (`a!map(title: …, badge: …)`, the
counts from queries) and replace the tab's rich-text field with a sideBySide that shows a tag only
when the count is above zero. Empty `a!sideBySideItem()`s on either side centre the label and badge.

```sail
a!sideBySideLayout(
  items: {
    a!sideBySideItem(),
    a!sideBySideItem(
      item: a!richTextDisplayField(
        labelPosition: "COLLAPSED",
        value: a!richTextItem(
          text: fv!item.title,
          style: if(fv!index = local!selectedTab, "STRONG", "PLAIN")
        ),
        align: "CENTER",
        marginBelow: "NONE"
      ),
      width: "MINIMIZE"
    ),
    a!sideBySideItem(
      item: a!tagField(
        label: "Count",
        labelPosition: "COLLAPSED",
        tags: a!tagItem(text: fv!item.badge, backgroundColor: "#EDEEF2", textColor: "#2E2E35"),
        size: "SMALL",
        marginBelow: "NONE"
      ),
      width: "MINIMIZE",
      showWhen: tointeger(fv!item.badge) > 0
    ),
    a!sideBySideItem()
  },
  alignVertical: "BOTTOM",
  marginAbove: "STANDARD",
  marginBelow: "LESS"
)
```

**Tabs in a dark page header.** Use this only when the tabs belong in the page header, not when
asked to place them elsewhere. In `a!headerContentLayout(header: …)`, put one card with
`style: "#1C2C44"` and `padding: "EVEN_LESS"` (reduced so the tab bar sits nearly flush with the
header's edges). Inside it, a borderless `TRANSPARENT` card with `padding: "MORE"` holds the page
title (`a!headingField(headingTag: "H1", size: "LARGE", fontWeight: "BOLD", color: "#FFFFFF")`),
then the tab bar above with white tab text, `style: "TRANSPARENT"` tab cards, a white (`"#FFFFFF"`)
decorative bar on the selected tab, and the header colour `#1C2C44` as the unselected bar colour.
The page `backgroundColor` is `#F5F6F8`.
