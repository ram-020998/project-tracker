# KPI Cards

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

A KPI row is an `a!cardGroupLayout` with one card per metric. Pick `cardWidth` from the card count
using the rules in `layouts/card-layout-instructions.md` "Choosing cardWidth Based on Card Count"
(4 KPIs → `NARROW`, 5+ → `EXTRA_NARROW`). Query the values with `a!aggregationFields` — see
`query-record-type-patterns.md` "Aggregation Queries".

## One KPI card

```sail
a!localVariables(
  local!orderTotals: a!queryRecordType(
    recordType: 'recordType!Order',
    fields: a!aggregationFields(
      measures: {
        a!measure(function: "SUM", field: 'recordType!Order.fields.amount', alias: "revenue"),
        a!measure(function: "COUNT", field: 'recordType!Order.fields.id', alias: "orderCount")
      }
    ),
    pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 1)
  ).data,
  local!revenue: if(a!isNotNullOrEmpty(local!orderTotals), local!orderTotals[1].revenue, 0),
  local!orderCount: if(a!isNotNullOrEmpty(local!orderTotals), local!orderTotals[1].orderCount, 0),
  a!cardGroupLayout(
    label: "Key metrics",
    labelPosition: "COLLAPSED",
    cards: {
      a!cardLayout(
        contents: {
          a!sideBySideLayout(
            items: {
              a!sideBySideItem(
                item: a!stampField(
                  icon: "dollar",
                  backgroundColor: "#2C3E50",
                  contentColor: "#FFFFFF",
                  size: "TINY",
                  shape: "ROUNDED", /* ROUNDED = circle; SEMI_ROUNDED = square with slight rounding */
                  labelPosition: "COLLAPSED"
                ),
                width: "MINIMIZE"
              ),
              a!sideBySideItem(
                item: a!richTextDisplayField(
                  labelPosition: "COLLAPSED",
                  value: {
                    a!richTextItem(text: "Total Revenue", color: "#6B7280", size: "STANDARD"),
                    char(10),
                    a!richTextItem(
                      text: dollar(local!revenue, 0), /* 0 decimals for a whole-dollar amount */
                      style: "STRONG",
                      size: "LARGE",
                      color: "#262626"
                    ),
                    char(10),
                    a!richTextIcon(icon: "arrow-up", color: "#7F8C8D", size: "SMALL"),
                    " ",
                    a!richTextItem(
                      text: text(local!orderCount, "##,###") & " orders", /* thousands separator */
                      color: "#7F8C8D",
                      size: "SMALL",
                      style: "STRONG"
                    )
                  }
                ),
                width: "AUTO"
              )
            },
            alignVertical: "MIDDLE",
            spacing: "STANDARD"
          )
        },
        style: "#FFFFFF",
        showBorder: true,
        padding: "MORE",
        shape: "ROUNDED"
      )
      /* ...one a!cardLayout per further KPI, same shape */
    },
    cardWidth: "NARROW", /* 4 KPIs per row */
    spacing: "STANDARD"
  )
)
```

The card body is label (STANDARD, grey) / value (LARGE, STRONG) / trend line (SMALL icon + SMALL
STRONG grey text), separated by `char(10)`. A ratio value can be `completed & " / " & total`, with
`fixed(completed / total * 100, 1) & "% completion rate"` as the trend line.

## Variations

**Flush progress bar** (the bar runs to the card's left, right and bottom edges): give the outer
card `padding: "NONE"`, put the text in a nested borderless card that supplies the padding, and put
the bar after it.

```sail
a!cardLayout(
  contents: {
    a!cardLayout(
      contents: { /* the sideBySide of stamp + text, as above */ },
      showBorder: false,
      padding: "MORE"
    ),
    a!progressBarField(
      label: "Task completion",
      labelPosition: "COLLAPSED",
      percentage: tointeger(local!completedTasks / local!totalTasks * 100),
      color: "#7F8C8D",
      style: "THICK",
      showPercentage: false,
      marginBelow: "NONE"
    )
  },
  style: "#FFFFFF",
  showBorder: true,
  padding: "NONE", /* no outer padding, so the bar is flush */
  shape: "ROUNDED"
)
```

**Gauge instead of a stamp** — to emphasise a percentage, put an `a!gaugeField` in the `MINIMIZE`
slot:

```sail
a!sideBySideItem(
  item: a!gaugeField(
    label: "Conversion rate",
    labelPosition: "COLLAPSED",
    percentage: local!conversionRate,
    primaryText: fixed(local!conversionRate, 0) & "%",
    secondaryText: "Rate",
    color: "#95A5A6",
    size: "SMALL"
  ),
  width: "MINIMIZE"
)
```

**Status flag** — for a qualitative assessment ("EXCELLENT"), add a third `MINIMIZE` item after the
text:

```sail
a!sideBySideItem(
  item: a!tagField(
    label: "Rating",
    labelPosition: "COLLAPSED",
    tags: a!tagItem(text: "EXCELLENT", backgroundColor: "#2C3E50"),
    size: "SMALL"
  ),
  width: "MINIMIZE"
)
```
