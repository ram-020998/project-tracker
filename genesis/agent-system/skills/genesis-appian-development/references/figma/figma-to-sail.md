# Building an Interface from a Figma Design

Turn a Figma design built from the Appian SAIL Component Library into a SAIL interface. Figma's
tools read the design and the Appian MCP tools create the interface.

Load this when the user gives a Figma link or a screenshot of a mockup. Then load as needed:

- [figma-components.md](figma-components.md): which SAIL component each Figma instance is and what to
  check on it. Use it after reading the layer names and `get_code_connect_suggestions`.
- [figma-mapping.md](figma-mapping.md): Figma variables and text styles mapped to SAIL values. Use it after `get_variable_defs`.

Parameter lists are in [component-reference.md](../component-reference.md). Interface rules are
in [interfaces.md](../interfaces.md) and
[interface-generation-checklist.md](../interface-generation-checklist.md).

## Before you start

- **Ask for a Figma MCP link to one frame.** If the user mentions Figma, they should ideally
  connect the Figma MCP and pass a URL with a `node-id`. A link to the whole file does not say
  which screen to build, so ask for one. With only a screenshot, the rest of this guidance still
  applies, but you must infer variables and component names from the visuals, which is much less
  reliable. List what you inferred as unverified.
- **The design should be built from the library.** The mapping reads component names, variant
  properties and bound variables. Detached instances, outlined shapes and typed-in values lose
  all three, so say so and treat the result as lower confidence.

## Read the design

1. Call `get_metadata` for the target node and read all of it. A large frame returns thousands
   of lines, and the tool may save the output to a file. Open that file and read to the end,
   because mapping from a truncated result drops regions. Then list every distinct instance
   `name` (`Menu Tabs`, `Tab`, `Order Type Tags`). The names are the fastest signal for which
   library component a region is, and five `Tab` instances under `Menu Tabs` mean one tab layout
   with five items.
2. Call `get_design_context` for the node. Its React and Tailwind output approximates the
   visuals and is not structural truth. If it returns only metadata or is flagged sparse, call it
   on each visible child node from `get_metadata` instead, in one parallel batch.
3. Call `get_code_connect_suggestions` for the component names and variants of every instance.
   Leave `excludeMappingPrompt` unset: without it the call returns each component's properties
   (a radio's `Choice Position`, a title bar's `Show Title Divider`).
4. Call `get_variable_defs` on the node, and on any sub-node whose value looks uncertain. It
   returns the variables actually bound, which is the ground truth for color, spacing, radius
   and type.
5. Keep a screenshot to compare against later.

Instance-style node IDs (`I52:879;...`) are rejected by the screenshot and variable tools. Try
`get_design_context` on them, then fall back to the parent's code export. Put anything you could
not read on an UNVERIFIED list.

The Figma server also describes a `figma-design-to-code` skill, written for web code. Skip it if
your client cannot read MCP skill resources. The parts that apply to SAIL are already here.

The Figma library tracks the latest release, so a parameter or value in it may not exist on an older
site. Where the mapping names a release (for example "26.7 and later"), a site on an older release
lacks it. Drop that parameter, keep the rest, and tell the user which release would add it. If
`createInterface` rejects a parameter that carries no release note, treat it the same way.

## Resolve what each instance is

Read the library component name for each instance, because designers rename instances. See
[figma-components.md](figma-components.md#one-figma-component-one-sail-component). The properties
come back for one sampled instance per component type, so re-check each repeated instance
(see [Parameters to check on every instance](figma-components.md#parameters-to-check-on-every-instance)).

## Plan the data

Decide whether to build with static mock data or with record types before writing SAIL. Prefer
record types and confirm with the user, especially when new record types would be created; if you
cannot ask, use static data and say so.

## Build

Create the interface with `createInterface`. Take values from [figma-mapping.md](figma-mapping.md)
and check each component's parameters in
[figma-components.md](figma-components.md#parameters-to-check-on-every-instance).

- **Variables are ground truth, code is an approximation.** A `drop-shadow` class in the code
  export can come from a styled frame as easily as a real Card. Use the real component name.
- **Trace every color.** Take it from `get_variable_defs`, a token in the code export, or a pixel
  in a cropped screenshot. A guessed color looks plausible and is wrong on a branded site. If
  nothing is available, use the closest documented default and add it to the UNVERIFIED list.
- **Prefer named values to hex.** When a parameter accepts both and the design matches a name,
  use the name (`"ACCENT"`, `"STANDARD"`, `style: "NONE"` for a white card). Names follow the
  site's branding, and a hex copied from the library accent shows the wrong color on a branded
  site. Use hex only when no name matches. [figma-mapping.md](figma-mapping.md#colors) lists them.
- **Measure spacing.** Right components and colors still give a wrong layout if the gaps are
  wrong. For each stack of siblings, gap = `next.y - (prev.y + prev.height)` from `get_metadata`,
  and likewise horizontally. Map each gap to the next margin up in
  [figma-mapping.md](figma-mapping.md#margin) (a 20px gap is `"MORE"`, 28px, not `"STANDARD"`, 14px). Set
  `marginAbove` and `marginBelow` on stacked text and fields, because component defaults differ.
  A component that hugs its content, like a 40px stamp, needs a narrow explicit width, because
  the default `"AUTO"` splits a row evenly.
- **When the design contradicts itself** (the same number on rows that should differ, an "Open"
  filter above a grid of mixed statuses), build the most literal reading, and list the
  contradiction and your choice in the report.
- **Skip what the site provides.** See
  [Site chrome and sidebars](figma-components.md#site-chrome-and-sidebars).

## Verify

- `testInterface` returns the component tree and values, not a screenshot. Compare the render
  with the design for each component: a value that comes back `null` where the design shows
  something (`choicePosition: null` on a radio group whose circles sit on the right) is a miss
  even though nothing errored.
- Check the shape of the tree against the layer panel. Components at one visual level are
  siblings in one `contents` array. A container's own settings (`a!pane` `width`,
  `backgroundColor`) belong on the container.
- Prefer the SAIL CLI to `testInterface` whenever it is available, because it can click and type
  on the real page while `testInterface` renders one state without interaction. See
  [site-testing.md](../site-testing.md). If you cannot render the page, say layout fidelity is
  unchecked.
- Invented content is avoided. Any text that the requirements or design do not provide stays out.

## Site-level settings

Some choices in a design live on the site and not on the component, so an interface cannot set
them: button shape, input shape, dialog shape, button label case and page name case. They apply
to every page of the site. Card and box shape are component settings.

- Read the Shape variant on the design's Button and Input instances. Screens that use different
  shapes need different sites.
- An interface takes its colors from the hosting site. Use `"ACCENT"` where the design uses the
  library accent. `testInterface` does not resolve it, so read the site's branding to know the
  result.
- Compare the design with the site's branding (`getSite` reads it) and offer to set the differences
  with `branding` on `updateSite`, naming each setting and value. See `sites.md` "Branding". A shape
  change reaches every page on a shared site, so wait for confirmation. For anything branding cannot
  set, finish with a short manual checklist of site, setting and value for Designer.

## What to report

- What you could not verify (the UNVERIFIED list).
- What is not wired up: buttons and links with no record action, process or page behind them.
- Contradictions in the design and your choice for each.
- Settings the user must check in Designer, as site, setting and value.

Give a per-value fidelity breakdown only when the user asks what did not translate cleanly.
