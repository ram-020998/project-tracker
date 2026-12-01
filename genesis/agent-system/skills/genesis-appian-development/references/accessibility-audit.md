## Purpose

This skill enables programmatic accessibility auditing of Appian interfaces by inspecting the SAIL component tree returned by `testInterface`. It covers the SAIL Testing checks that can be performed by examining SAIL parameters rather than requiring manual browser testing or screen reader verification.

## How It Works

1. **Retrieve the interface** — use `getInterface` to get the SAIL expression source
2. **Evaluate the interface** — use `testInterface` to render the component tree with test inputs
3. **Inspect the component tree** — walk the rendered output looking for accessibility violations against the rules in `accessibility-reference.md`
4. **Report findings** — list each violation with the component path, the rule violated, and the fix

When auditing, evaluate the interface with representative test inputs so that conditional components are rendered. If the interface has multiple states (create vs. edit, expanded vs. collapsed), evaluate each state separately.

## Rules

The rules — Rule IDs, the components each applies to, and what to check — are in
`accessibility-reference.md`, grouped by component and category. Rules marked "flag for review" there
(simulated grids, signature alternatives, images of text, dynamic content order) can only be
suspected from the tree; report them for a person to confirm.

## Audit Workflow

### Full Interface Audit

1. Get the interface UUID (from `listInterfaces` or provided by the user)
2. Get the interface definition with `getInterface` to read the SAIL source
3. Call `testInterface` with representative inputs to get the rendered component tree
4. Walk the component tree and check each component against the rules in `accessibility-reference.md`
5. For interfaces with multiple states, call `testInterface` multiple times with different inputs
6. Compile findings into a table: Rule ID | Component Path | Issue | Recommended Fix

### Quick Checks (Single Component Type)

When the user asks about a specific component or rule:
1. Search the rendered tree for that component type
2. Check only that component's rules in `accessibility-reference.md`
3. Report pass/fail with specifics

### Writing Accessible Interfaces

The rules every build applies, and when the full set applies, are in `accessibility-reference.md`
"Building vs auditing". When the user asks for an accessible interface, apply the full rule set
while writing it, including NO-DATETIME-FIELD.

## Limitations

These SAIL Testing checks cover what can be verified by inspecting component parameters. They do NOT cover:

- **Color contrast** — requires visual rendering and color analysis tooling
- **Target size** (24x24px minimum) — requires DOM measurement
- **Keyboard navigation order** — requires runtime keyboard testing
- **Screen reader announcements** — requires assistive technology testing
- **Visual inspection items** — placeholder text usage, focus visibility, content reflow at 200%/400% zoom

For complete WCAG 2.2 compliance, these programmatic checks must be supplemented with manual testing. See `accessibility-reference.md` "Manual Testing: Color, Magnification, Keyboard" for those checklist items.
