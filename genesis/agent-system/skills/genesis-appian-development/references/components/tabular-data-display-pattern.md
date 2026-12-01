# Rich Custom Tabular Data Display Pattern

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

## Overview
The custom tabular pattern is an alternative to `a!gridField` for tables whose cells need more than one component. It builds a table from `a!cardLayout`, `a!columnsLayout` and `a!forEach`, so a cell can hold nested layouts and several components.

## GridField vs Custom Tabular Pattern

**Use `a!gridField` when** each cell is a single component (one text, rich text, tag, button or progress bar) and the data needs no complex layout inside cells. Prefer it: it brings sorting, paging, selection and grid semantics for screen readers (`grid-field-instructions.md`).

**Use the custom pattern when** cells need:
- **Multiple component types** in one cell (e.g. avatar stamp + name + status tag)
- **Nested layouts** in a cell (sideBySideLayout with icon + text + tag)
- **Stacked components** (title over subtitle over progress bar)
- **Custom cell backgrounds**, non-standard structure (merged cells, custom headers), or styling beyond gridField's

**Accessibility:** a layout-based table has no grid semantics, so give each "cell" `accessibilityText` naming its column header and row header (rule SIMULATED-GRID-A11Y, `accessibility-reference.md` "Simulated Grids"), and give icon-only buttons `accessibilityText`.

## Core Structure

- An outer card with `padding: "NONE"`, so the horizontal lines run flush to its edges.
- A header card (`showBorder: false`, `padding: "MORE"`) holding a `columnsLayout` of SMALL STRONG labels.
- `a!horizontalLine(color: "SECONDARY", weight: "THIN", marginBelow: "NONE")` under the header.
- `a!forEach` over the rows: each row is a borderless card with the same padding holding a `columnsLayout` with `alignVertical: "MIDDLE"`, followed by `if(not(fv!isLast), a!horizontalLine(...), {})` as the separator.

## Complete Example

```sail
a!localVariables(
  local!vendors: a!queryRecordType(
    recordType: 'recordType!Vendor',
    fields: {
      'recordType!Vendor.fields.name',
      'recordType!Vendor.fields.overallScore',
      'recordType!Vendor.fields.totalCost',
      'recordType!Vendor.fields.statusId',
      'recordType!Vendor.relationships.status.fields.label'
    },
    pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 50)
  ).data,
  a!cardLayout(
    /* Outer card: padding NONE so the horizontal lines run flush to its edges */
    style: "#FFFFFF",
    shape: "ROUNDED",
    showBorder: true,
    padding: "NONE",
    contents: {
      /* Header row: the same column widths as the data rows */
      a!cardLayout(
        showBorder: false,
        padding: "MORE",
        marginBelow: "NONE",
        contents: a!columnsLayout(
          spacing: "STANDARD",
          columns: a!forEach(
            items: {
              a!map(text: "VENDOR", width: "MEDIUM", align: "LEFT"),
              a!map(text: "OVERALL SCORE", width: "NARROW", align: "CENTER"),
              a!map(text: "TOTAL COST", width: "NARROW", align: "CENTER"),
              a!map(text: "ACTIONS", width: "NARROW", align: "CENTER")
            },
            expression: a!columnLayout(
              width: fv!item.width,
              contents: a!richTextDisplayField(
                labelPosition: "COLLAPSED",
                align: fv!item.align,
                value: a!richTextItem(text: fv!item.text, size: "SMALL", style: "STRONG")
              )
            )
          )
        )
      ),
      a!horizontalLine(color: "SECONDARY", weight: "THIN", marginBelow: "NONE"),
      /* Data rows */
      a!forEach(
        items: local!vendors,
        expression: a!localVariables(
          local!name: fv!item['recordType!Vendor.fields.name'],
          local!score: fv!item['recordType!Vendor.fields.overallScore'],
          local!status: fv!item['recordType!Vendor.relationships.status.fields.label'],
          {
            a!cardLayout(
              showBorder: false,
              padding: "MORE",
              marginBelow: "NONE",
              contents: a!columnsLayout(
                spacing: "STANDARD",
                alignVertical: "MIDDLE",
                columns: {
                  /* Complex cell: stamp + text + tag */
                  a!columnLayout(
                    width: "MEDIUM",
                    contents: a!sideBySideLayout(
                      alignVertical: "MIDDLE",
                      spacing: "STANDARD",
                      items: {
                        a!sideBySideItem(
                          width: "MINIMIZE",
                          item: a!stampField(
                            labelPosition: "COLLAPSED",
                            text: upper(left(local!name, 2)),
                            backgroundColor: "ACCENT",
                            size: "TINY",
                            shape: "ROUNDED"
                          )
                        ),
                        a!sideBySideItem(
                          width: "MINIMIZE",
                          item: a!richTextDisplayField(
                            labelPosition: "COLLAPSED",
                            accessibilityText: "Vendor",
                            value: a!richTextItem(text: local!name, style: "STRONG")
                          )
                        ),
                        a!sideBySideItem(
                          item: a!tagField(
                            labelPosition: "COLLAPSED",
                            accessibilityText: "Status, " & local!name,
                            size: "SMALL",
                            tags: a!tagItem(
                              text: upper(local!status),
                              backgroundColor: if(
                                fv!item['recordType!Vendor.fields.statusId'] = cons!VM_STATUS_COMPLIANT_ID,
                                "POSITIVE",
                                "SECONDARY"
                              )
                            )
                          )
                        )
                      }
                    )
                  ),
                  /* Stacked cell: value over a progress bar */
                  a!columnLayout(
                    width: "NARROW",
                    contents: {
                      a!richTextDisplayField(
                        labelPosition: "COLLAPSED",
                        accessibilityText: "Overall score, " & local!name,
                        align: "CENTER",
                        marginBelow: "EVEN_LESS",
                        value: a!richTextItem(text: local!score, size: "LARGE", style: "STRONG")
                      ),
                      a!progressBarField(
                        label: "Overall score, " & local!name,
                        labelPosition: "COLLAPSED",
                        percentage: local!score,
                        style: "THIN",
                        showPercentage: false
                      )
                    }
                  ),
                  /* Multi-line rich text cell (also works in a gridField) */
                  a!columnLayout(
                    width: "NARROW",
                    contents: a!richTextDisplayField(
                      labelPosition: "COLLAPSED",
                      accessibilityText: "Total cost, " & local!name,
                      align: "CENTER",
                      value: {
                        a!richTextItem(text: dollar(fv!item['recordType!Vendor.fields.totalCost'], 0), size: "MEDIUM", style: "STRONG"),
                        char(10),
                        a!richTextItem(text: "36 months", size: "SMALL", color: "SECONDARY")
                      }
                    )
                  ),
                  /* Actions cell (also works in a gridField) */
                  a!columnLayout(
                    width: "NARROW",
                    contents: a!buttonArrayLayout(
                      align: "CENTER",
                      marginBelow: "NONE",
                      buttons: {
                        a!buttonWidget(label: "View", icon: "eye", accessibilityText: local!name, style: "OUTLINE", color: "SECONDARY", size: "SMALL"),
                        a!buttonWidget(icon: "trash", accessibilityText: "Delete " & local!name, style: "OUTLINE", color: "SECONDARY", size: "SMALL")
                      }
                    )
                  )
                }
              )
            ),
            /* Row separator, except after the last row */
            if(
              not(fv!isLast),
              a!horizontalLine(color: "SECONDARY", weight: "THIN", marginBelow: "NONE"),
              {}
            )
          }
        )
      )
    }
  )
)
```

## Column Structure Guidelines
- **Match widths**: header and data columns must use identical `width` values, or the columns do not line up
- **Consistent spacing**: the same `spacing` on every `columnsLayout`
- **Consistent padding**: the same `padding` on every card wrapping the header and rows
- **Vertical alignment**: `alignVertical: "MIDDLE"` on the row `columnsLayout`

## Variations

- **Section card wrapper (optional).** The outer card above can carry a title: put a borderless `padding: "MORE"` card with `a!headingField(text: ..., size: "MEDIUM_PLUS", headingTag: "H2", fontWeight: "SEMI_BOLD", marginBelow: "EVEN_LESS")` and a SMALL description first, then a horizontal line, then the header. Use the wrapper when the table needs a title, sits on a dashboard with other cards, or needs rounded corners to match card-based content (match `shape` and `style` to the rest of the page). Skip it — render the header, lines and rows directly — when the table is the only content on the page, should blend with the page background, or is embedded in other content.
- **Alternating row colours:** on the row card, `style: if(mod(fv!index, 2) = 0, "#F9FAFB", "#FFFFFF")`.
