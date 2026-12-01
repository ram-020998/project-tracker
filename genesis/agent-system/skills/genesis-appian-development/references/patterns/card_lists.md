# Card Group List Items

Examples in this file use the short record reference form (`'recordType!Case.fields.status'`) for
readability. An expression you save must use the UUID-qualified form (see `SKILL.md`).

A list of items as cards: an `a!cardGroupLayout` whose `cards` is an `a!forEach` over the rows,
each row a linked `a!cardLayout` holding an `a!sideBySideLayout` of stamp (`MINIMIZE`), text
(`AUTO`) and meta (`MINIMIZE`). A linked card must not contain links, buttons or inputs (see
`accessibility-reference.md` "Cards").

## List of people

```sail
a!localVariables(
  local!employees: a!queryRecordType(
    recordType: 'recordType!Employee',
    fields: {
      'recordType!Employee.fields.id',
      'recordType!Employee.fields.firstName',
      'recordType!Employee.fields.lastName',
      'recordType!Employee.fields.jobTitle',
      'recordType!Employee.relationships.department.fields.label'
    },
    pagingInfo: a!pagingInfo(startIndex: 1, batchSize: 50)
  ).data,
  a!cardGroupLayout(
    label: "Employees",
    labelPosition: "COLLAPSED",
    cards: a!forEach(
      items: local!employees,
      expression: a!cardLayout(
        contents: {
          a!sideBySideLayout(
            items: {
              a!sideBySideItem(
                item: a!stampField(
                  text: upper(
                    left(a!defaultValue(fv!item['recordType!Employee.fields.firstName'], ""), 1)
                    & left(a!defaultValue(fv!item['recordType!Employee.fields.lastName'], ""), 1)
                  ),
                  backgroundColor: "#3B82F6",
                  contentColor: "#FFFFFF",
                  size: "TINY",
                  shape: "ROUNDED",
                  labelPosition: "COLLAPSED"
                ),
                width: "MINIMIZE"
              ),
              a!sideBySideItem(
                item: a!richTextDisplayField(
                  labelPosition: "COLLAPSED",
                  value: {
                    a!richTextItem(
                      text: fv!item['recordType!Employee.fields.firstName']
                        & " " & fv!item['recordType!Employee.fields.lastName'],
                      style: "STRONG",
                      size: "MEDIUM",
                      color: "#262626"
                    ),
                    char(10),
                    a!richTextItem(
                      text: a!defaultValue(fv!item['recordType!Employee.fields.jobTitle'], "N/A"),
                      color: "#6B7280",
                      size: "SMALL"
                    )
                  }
                ),
                width: "AUTO"
              ),
              a!sideBySideItem(
                item: a!tagField(
                  label: "Department",
                  labelPosition: "COLLAPSED",
                  tags: a!tagItem(
                    text: fv!item['recordType!Employee.relationships.department.fields.label'],
                    backgroundColor: "#3B82F6"
                  ),
                  size: "SMALL"
                ),
                width: "MINIMIZE"
              )
            },
            alignVertical: "MIDDLE",
            spacing: "STANDARD"
          )
        },
        link: a!recordLink(
          recordType: 'recordType!Employee',
          identifier: fv!item['recordType!Employee.fields.id']
        ),
        style: "#FFFFFF",
        showBorder: true,
        showShadow: false,
        padding: "STANDARD",
        shape: "ROUNDED"
      )
    ),
    cardWidth: "NARROW_PLUS",
    spacing: "DENSE"
  )
)
```

## Variations

| Variation | Change |
|---|---|
| Task list (title, description, assignee; status, due date, priority on the right) | Stamp `size: "SMALL"`, `shape: "SEMI_ROUNDED"` with a type icon. The meta item is a rich-text field with `align: "RIGHT"` stacking status, a `calendar` icon + due date and a priority icon + label, separated by `char(10)`. Set the sideBySide `alignVertical: "TOP"` so the meta column lines up with the title; `cardWidth: "MEDIUM_PLUS"` |
| Unread / new state (messages) | The sender line `style: if(<unread>, "STRONG", "PLAIN")` and the card `style: if(<unread>, "#F9FAFB", "#FFFFFF")`; a timestamp meta item with `align: "RIGHT"` in `SMALL` `#9CA3AF` text |
| Quick action on each item (Reply) | The card has **no** `link` (a linked card cannot hold a button); add a third `MINIMIZE` item holding an `a!buttonArrayLayout(align: "END", marginBelow: "NONE")` with one `size: "SMALL"`, `style: "OUTLINE"` button |
| Progress on each item | Use the flush progress bar in `kpis.md` "Flush progress bar" |

## Photo cards

For items with a prominent image (properties, products, media). The photo is an
`a!billboardLayout`, which gives every image the same height whatever the source aspect ratio; an
`a!fullOverlay` puts a tag or rich text over the photo. The text sits in a nested borderless card
because the outer card has `padding: "NONE"` so the photo is flush.

```sail
a!cardLayout(
  contents: {
    a!billboardLayout(
      backgroundMedia: a!webImage(
        source: fv!item['recordType!Property.fields.imageUrl'],
        altText: fv!item['recordType!Property.fields.address']
      ),
      backgroundColor: "#F0F0F0",
      height: "SHORT_PLUS",
      marginBelow: "NONE",
      overlay: a!fullOverlay(
        alignVertical: "TOP",
        style: "NONE",
        contents: a!tagField(
          label: "Listing status",
          labelPosition: "COLLAPSED",
          tags: a!tagItem(
            text: fv!item['recordType!Property.relationships.status.fields.label'],
            backgroundColor: "#FF9900"
          )
        )
      )
    ),
    a!cardLayout(
      contents: {
        a!richTextDisplayField(
          labelPosition: "COLLAPSED",
          value: {
            a!richTextItem(
              text: dollar(fv!item['recordType!Property.fields.price'], 0),
              size: "MEDIUM_PLUS",
              style: "STRONG"
            ),
            char(10),
            fv!item['recordType!Property.fields.bedrooms'] & " Beds • "
              & fv!item['recordType!Property.fields.bathrooms'] & " Baths",
            char(10),
            a!richTextItem(
              text: fv!item['recordType!Property.fields.address'],
              size: "SMALL",
              color: "#6B7280"
            )
          }
        )
      },
      style: "NONE",
      padding: "STANDARD",
      showBorder: false
    )
  },
  link: a!recordLink(
    recordType: 'recordType!Property',
    identifier: fv!item['recordType!Property.fields.id']
  ),
  style: "NONE",
  shape: "SEMI_ROUNDED",
  padding: "NONE",
  showBorder: true
)
```

This card is the `expression` of the same `a!forEach` inside an `a!cardGroupLayout`
(`cardWidth: "MEDIUM"`, `spacing: "STANDARD"`).
