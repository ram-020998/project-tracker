# SAIL Chart Components Usage Instructions

## Contents
- [Overview](#overview)
- [Two Data Approaches](#two-data-approaches)
- [Chart Types](#chart-types)
- [Common Chart Parameters](#common-chart-parameters)
- [Record Data: Config Components](#record-data-config-components)
- [Literal Data: categories + series](#literal-data-categories--series)
- [Scatter Chart](#scatter-chart)
- [Color Guidelines](#color-guidelines)
- [Best Practices](#best-practices)
- [Common Mistakes](#common-mistakes)

## Overview
SAIL provides area, bar, column, line, pie, and scatter charts, with configuration for styling, data series, reference lines, and custom colors.

Examples use the short record reference form (`'recordType!Case.fields.status'`) for readability; expressions you save must use UUID-qualified references (see SKILL.md).

## Two Data Approaches

**1. Record data: `data` + `config` (the default).** Use it whenever the chart shows records — Appian does the grouping and aggregation.
```sail
a!columnChartField(
  label: "Cases by Status",
  data: 'recordType!Case',  /* or a!recordData(recordType: ..., filters: ...) */
  config: a!columnChartConfig(
    primaryGrouping: a!grouping(field: 'recordType!Case.relationships.status.fields.label', alias: "status"),
    measures: a!measure(function: "COUNT", field: 'recordType!Case.fields.id', alias: "count")
  )
)
```

**2. Literal data: `categories` + `series`.** Use it when the values are already computed in the expression rather than aggregated from records.
- Column, line, bar, area: `categories` (one label per data point) + `series` (one `a!chartSeries` per series, `data` a list of numbers).
- Pie: `series` ONLY — each `a!chartSeries` is one slice with a single `data` value. `a!pieChartField` has no `categories` parameter, so one passed is silently ignored.

Rules:
- ❌ `data` must be a record type reference or `a!recordData()` — never a list of `a!map()`. That fails with `Cannot index property 'uuid' of type Text into type List of Null`. For literal values use `categories` + `series`.
- ⚠️ **Scatter charts only work with record data** — they have no `categories`/`series` form.

## Chart Types

| Function | Shows | Best for (examples) |
|---|---|---|
| `a!areaChartField` | Filled areas under lines | Cumulative data, stacked values, volume over time (revenue accumulation, resource utilization, inventory levels) |
| `a!barChartField` | Horizontal bars | Comparing many categories, rankings (sales by region, product comparisons, survey results) |
| `a!columnChartField` | Vertical bars | Comparing values across categories or time periods (monthly sales, quarterly performance, year-over-year) |
| `a!lineChartField` | Connected points | Trends over time, continuous data, multiple series (stock prices, temperatures, web traffic) |
| `a!pieChartField` | Slices | Part-to-whole, percentage distributions, 5-7 slices max (market share, budget allocation, demographics) |
| `a!scatterChartField` | Points on X/Y axes | Correlations, distributions, outliers (price vs. quality, age vs. income). Record data only |

## Common Chart Parameters

These display parameters belong to the chart **field** (`a!columnChartField`, etc.) in both approaches — never to the `config` function.

- **label**: always set it — it is the chart's accessible name. When a section heading already shows the title, keep the `label` and set `labelPosition: "COLLAPSED"`.
- **labelPosition**: "ABOVE" (default), "ADJACENT", "JUSTIFIED", "COLLAPSED"
- **instructions**: explanatory text shown below the label
- **height**: values vary by chart type (below)
- **showWhen**: conditional display
- **accessibilityText**: additional screen reader description
- **xAxisTitle** / **yAxisTitle**: axis labels (not on pie charts); **yAxisMin** / **yAxisMax**
- **referenceLines**: list of `a!chartReferenceLine()`
- **showLegend**: column, line, bar, area, scatter — not pie (for pie use `seriesLabelStyle: "LEGEND"`)
- **showDataLabels**, **showTooltips**, **allowDecimalAxisLabels**
- **colorScheme**: "CLASSIC" (default), "MIDNIGHT", "OCEAN", "MOSS", "BERRY", "PARACHUTE", "RAINFOREST", "SUNSET", or `a!colorSchemeCustom(colors: {...})`
- **stacking**: column, bar and area only (line, pie and scatter have none) — "NONE", "NORMAL", "PERCENT_TO_TOTAL" (stacks to 100%). Default is "NONE" for column and bar, "NORMAL" for area. "PERCENT" and "STACKED" are errors.
- `a!lineChartField` has `connectNulls`.

**Height options:**
- Column, Line, Area: `MICRO`, `SHORT`, `MEDIUM`, `TALL`
- Scatter, Pie: `SHORT`, `MEDIUM`, `TALL`
- Bar: `MICRO`, `SHORT`, `MEDIUM`, `TALL`, `AUTO`

## Record Data: Config Components

The `*ChartConfig` functions only describe *what to aggregate*. Everything about *how the chart looks* — axis titles, axis min/max, `referenceLines`, `colorScheme`, `showLegend`, `showDataLabels`, `showTooltips`, `stacking`, `height`, pie `style` — is a parameter of the chart **field**, next to `data` and `config`. Unknown keyword parameters are silently ignored, so a display option placed inside the config has no effect and raises no error.

### Area / Bar / Column / Line Chart Config
`a!areaChartConfig()`, `a!barChartConfig()`, `a!columnChartConfig()` and `a!lineChartConfig()` take the same parameters: `primaryGrouping`, `secondaryGrouping`, `measures`, `sort`, `dataLimit`, `link`, and `showIntervalsWithNoData`.
```sail
a!columnChartField(
  label: "Cases by Status",
  data: 'recordType!Case',
  config: a!columnChartConfig(
    primaryGrouping: a!grouping(field: 'recordType!Case.relationships.status.fields.label', alias: "status"),
    secondaryGrouping: a!grouping(/* optional: splits each column into series */),
    measures: {a!measure(function: "COUNT", field: 'recordType!Case.fields.id', alias: "count")},
    sort: a!sortInfo(field: "count", ascending: false),  /* optional: sort by a grouping/measure alias */
    dataLimit: 100,                    /* default 100, valid 1-5000 */
    link: a!dynamicLink(/* optional: runs when a data point is clicked; use fv!selection */),
    showIntervalsWithNoData: true      /* optional: only for date/time groupings */
  ),
  /* Display options are field parameters, not config parameters */
  xAxisTitle: "Status",
  yAxisTitle: "Cases",
  yAxisMin: 0,
  referenceLines: {a!chartReferenceLine(label: "Target", value: 50)},
  colorScheme: "OCEAN",
  showLegend: true,
  showDataLabels: false,
  showTooltips: true,
  allowDecimalAxisLabels: false,
  stacking: "NONE",
  height: "MEDIUM"
)
```

### Pie Chart Config: a!pieChartConfig()
`a!pieChartConfig()` takes only `primaryGrouping`, `measures`, `sort`, `dataLimit` and `link` (no secondary grouping). Donut style and label placement are set on the field:
```sail
a!pieChartField(
  label: "Cases by Priority",
  data: 'recordType!Case',
  config: a!pieChartConfig(
    primaryGrouping: a!grouping(field: 'recordType!Case.relationships.priority.fields.label', alias: "priority"),
    measures: {a!measure(function: "COUNT", field: 'recordType!Case.fields.id', alias: "count")},
    dataLimit: 10
  ),
  style: "DONUT",                      /* "PIE" (default) or "DONUT" */
  seriesLabelStyle: "LEGEND",          /* "ON_CHART" (default), "LEGEND", or "NONE" */
  showDataLabels: true,
  showAsPercentage: true,
  colorScheme: "OCEAN"
)
```
There is no `showAsDonut` parameter, and `"IN_LEGEND"` is not a valid `seriesLabelStyle` (it is `"LEGEND"`).

### a!grouping()
```sail
a!grouping(
  field: 'recordType!Case.fields.createdAt',  /* Record field or related record field reference */
  alias: "created",                           /* Short name used to reference this grouping (e.g. in sort) */
  interval: "MONTH_SHORT_TEXT",               /* Optional: only for Date/Date and Time/Time fields */
  formatValue: null                           /* Optional: display value; fv!value is the raw value */
)
```

### Grouping Field Selection (Primary & Secondary)
Group by human-readable values (Text, Date, DateTime, Boolean), **never by numeric IDs** (Integer, Decimal). This applies to BOTH `primaryGrouping` AND `secondaryGrouping`.

1. Base record has a Text field? → use it directly
2. Base record has a Date/DateTime? → use it with `interval`
3. Base record only has an Integer FK? → navigate to the related record's Text field (for a lookup, its `label`)

```sail
/* ❌ WRONG - grouping by Integer ID */
primaryGrouping: a!grouping(field: 'recordType!Case.fields.statusId', alias: "status")

/* ✅ CORRECT - Text field in base record */
primaryGrouping: a!grouping(field: 'recordType!Case.fields.region', alias: "region")

/* ✅ CORRECT - Related Text field when base record only has the FK */
primaryGrouping: a!grouping(field: 'recordType!Case.relationships.status.fields.label', alias: "status")
```

| Field Type | Pattern |
|------------|---------|
| Text (in base record) | `...fields.textField` directly |
| Integer FK (no text in base) | `...relationships.X.fields.label` (the related record's text field) |
| Date (group by date) | `...fields.dateField` with `interval: "DATE_TEXT"` |
| Date (group by month) | `...fields.dateField` with `interval: "MONTH_SHORT_TEXT"` |
| Date (group by year) | `...fields.dateField` with `interval: "YEAR"` |
| Boolean | `...fields.booleanField` directly |

### a!measure()
`a!measure` is only valid inside a chart or KPI config (or `a!aggregationFields`); evaluated anywhere else it errors.
```sail
a!measure(
  field: 'recordType!Case.fields.amount',  /* Record field or related record field reference */
  function: "SUM",             /* "COUNT", "SUM", "AVG", "MIN", "MAX", "DISTINCT_COUNT" */
  alias: "totalAmount",        /* Short name used to reference this measure (e.g. in sort) */
  label: "Total Amount",       /* Text shown in the legend/tooltip */
  formatValue: "DOLLAR"        /* "AUTO" (default), "INTEGER", "DECIMAL", "DOLLAR", "EURO", "POUND", "YEN", "SWISS_FRANC", or a text() format */
)
```
- `"DISTINCT_COUNT"` counts distinct values (e.g. distinct customers); `"COUNT"` counts every row.
- `SUM`/`AVG` need a numeric field; other types fail ("Cannot apply aggregation function [SUM] to field").
- `a!grouping` and `a!measure` `field` values are record field (or related record field) references, not text names.

### a!chartReferenceLine()
Pass it in the chart field's `referenceLines` parameter.
```sail
a!chartReferenceLine(
  label: "Target",
  value: 75000,
  color: "#10B981",            /* Hex color or a chart color name (e.g. "GREEN") */
  style: "DASH"                /* "SOLID", "DOT", "DASH" (default), "DASHDOT", "SHORTDASH" */
)
```
`"DASHED"` is an error — the dashed style is `"DASH"`, and it is the default.

### a!colorSchemeCustom()
A custom palette (up to 12 hex colors), passed to the chart field's `colorScheme` — on the field, never inside `config`. It works for both record and literal charts. Evaluated outside a chart's `colorScheme` it errors. There is no `a!chartCustomColorScheme()` function — calling it fails with "The function a!chartCustomColorScheme is unavailable".
```sail
colorScheme: a!colorSchemeCustom(colors: {"#3B82F6", "#10B981", "#F59E0B", "#EF4444"})
```

## Literal Data: categories + series

### a!chartSeries()
- **label**: series name (shown in the legend)
- **data**: a list of numbers (column/line/bar/area) OR a single number (one pie slice)
- **color**: hex code or a chart color name (see Color Guidelines)

### Column / Line / Bar / Area
All four take the same shape; change the function name. For stacking on column, bar or area, add `stacking: "NORMAL"` or `"PERCENT_TO_TOTAL"`.
```sail
a!lineChartField(
  label: "Revenue and Expenses",
  labelPosition: "COLLAPSED",
  categories: {"Jan", "Feb", "Mar", "Apr", "May", "Jun"},
  series: {
    a!chartSeries(label: "Revenue", data: {85000, 92000, 88000, 105000, 98000, 112000}, color: "#3B82F6"),
    a!chartSeries(label: "Expenses", data: {52000, 48000, 51000, 55000, 49000, 53000}, color: "#EF4444")
  },
  xAxisTitle: "Month",
  yAxisTitle: "Amount ($)",
  showLegend: true,
  height: "TALL"
)
```

### Pie: hard-coded series (slices known in advance)
```sail
a!pieChartField(
  label: "Budget by Department",
  series: {
    a!chartSeries(label: "Personnel", data: 450000, color: "#3B82F6"),
    a!chartSeries(label: "Operations", data: 280000, color: "#10B981"),
    a!chartSeries(label: "Marketing", data: 180000, color: "#F59E0B")
  },
  style: "DONUT",
  seriesLabelStyle: "ON_CHART",
  height: "MEDIUM"
)
```

### Pie: series from a list with a!forEach
Each generated `a!chartSeries()` is still ONE slice. `colorScheme` colours the slices automatically, so no per-series `color` is needed.
```sail
a!localVariables(
  local!casesByPriority: {
    a!map(priority: "Low", count: 142),
    a!map(priority: "Medium", count: 119),
    a!map(priority: "High", count: 24)
  },
  a!pieChartField(
    label: "Cases by Priority",
    series: a!forEach(
      items: local!casesByPriority,
      expression: a!chartSeries(label: fv!item.priority, data: fv!item.count)
    ),
    colorScheme: "OCEAN",
    showDataLabels: true,
    showAsPercentage: true,
    height: "MEDIUM"
  )
)
```

## Scatter Chart
Scatter charts have no `config` parameter and there is no `a!scatterChartConfig()` function. Put the grouping and the two axis measures directly on `a!scatterChartField`. Each axis is an aggregation defined with `a!measure`, not a raw field:
```sail
a!scatterChartField(
  label: "Quality vs Price",
  data: 'recordType!Product',  /* Record type reference or a!recordData() */
  primaryGrouping: a!grouping(field: 'recordType!Product.fields.name', alias: "product"),  /* one point per product */
  xAxisMeasure: a!measure(function: "AVG", field: 'recordType!Product.fields.qualityScore', alias: "quality"),
  yAxisMeasure: a!measure(function: "AVG", field: 'recordType!Product.fields.price', alias: "price"),
  /* optional: secondaryGrouping (colors points, adds a legend), sort, dataLimit (default 5000), link */
  xAxisTitle: "Quality Score",
  yAxisTitle: "Price ($)",
  height: "MEDIUM"
)
```

## Color Guidelines

Chart colors (`a!chartSeries` and `a!chartReferenceLine` `color`) use their own name list, not the semantic text colors:
- **Chart color names**: "ACCENT", "BLUEGRAY", "GREEN", "GOLD", "ORANGE", "PURPLE", "RED", "SKYBLUE", "LIMEGREEN", "YELLOW", "AMBER", "PINK", "VIOLETRED"
- **Hex codes**: "#3B82F6", "#10B981", etc. (6-digit is conventional)
- ❌ "POSITIVE", "NEGATIVE", "SECONDARY", "STANDARD" are errors on a chart series ("Invalid chart color")

**How to apply:** on literal charts, set `color` on each `a!chartSeries()`; on record charts (or any chart without per-series colors), set the field's `colorScheme` to a built-in scheme or `a!colorSchemeCustom()`.

**Recommended palettes:**
- Single series: primary `"#3B82F6"` (blue), success `"#10B981"` (green), warning `"#F59E0B"` (amber), error `"#EF4444"` (red)
- Multi-series (balanced): `{"#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"}` (blue, green, amber, purple, pink)
- Multi-series (professional/dark): `{"#1E40AF", "#047857", "#92400E", "#5B21B6", "#831843"}`

## Best Practices

### ✅ DO:
- Choose the chart type for the data and the message
- Set `label` on every chart
- Limit pie charts to 5-7 slices
- Use consistent colors across related charts
- Provide clear axis titles with units
- Include reference lines for targets or thresholds
- Set a height that keeps the chart readable
- Use `showDataLabels: true` for small datasets (<10 points)
- Format values (dollar, percent, decimal) and include tooltips for detail

### ❌ DON'T:
- Use 3D or overly decorative styles
- Show too many series in one chart (3-5 max)
- Use similar colors that are hard to distinguish, or red/green only (colorblind users)
- Start the Y axis at arbitrary values (use 0 for most cases)
- Use pie charts for precise comparisons

## Common Mistakes

```sail
/* ❌ WRONG - data + config with a list of maps: "Cannot index property 'uuid' of type Text into type List of Null" */
a!columnChartField(
  label: "Values",
  data: {a!map(category: "A", value: 100)},
  config: a!columnChartConfig(
    primaryGrouping: a!grouping(field: "category"),
    measures: {a!measure(field: "value", function: "SUM")}
  )
)
/* ✅ CORRECT - categories + series for literal values */
a!columnChartField(
  label: "Values",
  categories: {"A", "B", "C"},
  series: {a!chartSeries(label: "Values", data: {100, 150, 120}, color: "#3B82F6")}
)

/* ❌ WRONG - categories on a pie: not a pie parameter, silently ignored, slices are never named */
a!pieChartField(
  label: "Market Share",
  categories: {"Company A", "Company B"},
  series: {a!chartSeries(label: "Market Share", data: {32, 28})}
)
/* ✅ CORRECT - one series per slice */
a!pieChartField(
  label: "Market Share",
  series: {
    a!chartSeries(label: "Company A", data: 32, color: "#3B82F6"),
    a!chartSeries(label: "Company B", data: 28, color: "#10B981")
  }
)

```

- ❌ `stacking: "STACKED"`, `stacking: "PERCENT"` — errors. ✅ `"NORMAL"`, `"PERCENT_TO_TOTAL"`, `"NONE"`.
- ❌ `color: "NEGATIVE"`, `color: "POSITIVE"` — semantic text colors are errors on a series. ✅ `color: "#EF4444"`, `color: "RED"`, `color: "GREEN"`.
