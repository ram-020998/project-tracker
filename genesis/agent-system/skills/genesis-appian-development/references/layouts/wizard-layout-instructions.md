# SAIL WizardLayout Usage Instructions

## Contents
- [Overview](#overview)
- [Core WizardLayout Parameters](#core-wizardlayout-parameters)
- [Wizard Styles - Choosing the Right Indicator](#wizard-styles---choosing-the-right-indicator)
- [ContentsWidth - Controlling Step Content Width](#contentswidth---controlling-step-content-width)
- [Correct Approaches](#correct-approaches)
- [Function Variables - Referencing Wizard State](#function-variables---referencing-wizard-state)
- [Wizard Step Configuration Best Practices](#wizard-step-configuration-best-practices)
- [Decision Matrix: Wizard Style Selection](#decision-matrix-wizard-style-selection)
- [Common Anti-Patterns to Avoid](#common-anti-patterns-to-avoid)
- [Wizard vs Form](#wizard-vs-form)
- [Advanced Patterns](#advanced-patterns)

## Overview
WizardLayout is the top-level container for multi-step forms in SAIL. It provides built-in step navigation, progress indicators, and automatic Next/Back button management to guide users through complex data collection processes.

✅ Use WizardLayout for multi-step forms with sequential data collection
❌ Don't use WizardLayout for single-step forms—use FormLayout instead

```sail
/* GOOD - Multi-step insurance quote request */
a!wizardLayout(
  titleBar: a!headerTemplateFull(
    title: "Request a Quote",
    secondaryText: "Customize your coverage",
    backgroundColor: "#434343"
  ),
  isTitleBarFixed: false,
  showTitleBarDivider: false,
  style: "DOT_VERTICAL",
  contentsWidth: "MEDIUM",
  steps: {
    a!wizardStep(
      label: "About You",
      instructions: "Tell us about yourself",
      contents: a!columnsLayout(
        columns: {
          a!columnLayout(
            contents: a!textField(
              label: "First Name",
              value: local!firstName,
              saveInto: local!firstName,
              required: true
            )
          ),
          a!columnLayout(
            contents: a!textField(
              label: "Last Name",
              value: local!lastName,
              saveInto: local!lastName,
              required: true
            )
          )
        }
      )
    ),
    a!wizardStep(label: "Coverage Options", contents: {}),
    a!wizardStep(label: "Quote", contents: {})
  },
  /* Next and Back are automatic; add only Submit (last step) and Cancel */
  primaryButtons: a!buttonWidget(
    label: "Submit",
    submit: true,
    style: "SOLID",
    loadingIndicator: true,
    showWhen: fv!isLastStep
  ),
  secondaryButtons: a!buttonWidget(
    label: "Cancel",
    style: "OUTLINE",
    value: true,
    saveInto: ri!cancel,
    submit: true,
    validate: false
  )
)
```

## Core WizardLayout Parameters
- **titleBar**: Text or header template for wizard title
- **steps**: Array of a!wizardStep() definitions
- **style**: Visual style of step indicator (DOT_VERTICAL, CHEVRON_HORIZONTAL, etc.)
- **contentsWidth**: Width constraint for step contents
- **primaryButtons/secondaryButtons**: Arrays of `a!buttonWidget()` added beside the automatic Next (primary) and Back (secondary) buttons. There is no `buttons` parameter and no `a!buttonLayout()` on a wizard
- **showStepHeadings**: Whether step labels appear above content
- **focusOnFirstInput**: Automatic focus management between steps

## Wizard Styles - Choosing the Right Indicator

### Available Style Options
- **DOT_VERTICAL** (default): Dots on left side, good for many steps
- **DOT_HORIZONTAL**: Dots above content, good for few steps
- **CHEVRON_VERTICAL**: Chevrons on left, good for process flows
- **CHEVRON_HORIZONTAL**: Chevrons above, good for linear workflows
- **LINE_VERTICAL**: Connected lines on left, shows progression
- **LINE_HORIZONTAL**: Connected lines above, compact layout
- **MINIMAL**: Minimal step indicator, takes the least space

### When to Use Each Style
```sail
a!wizardLayout(
  style: "DOT_VERTICAL",        // 4+ steps, tall content
  style: "DOT_HORIZONTAL",      // 2-3 steps, compact content
  style: "CHEVRON_VERTICAL",    // Process with decision points
  style: "CHEVRON_HORIZONTAL",  // Linear workflow, few steps
  style: "LINE_VERTICAL",       // Emphasize step progression
  style: "LINE_HORIZONTAL",     // Minimal space, clear flow
  style: "MINIMAL"              // Mobile-friendly, minimal UI
)
```

## ContentsWidth - Controlling Step Content Width

### Available ContentsWidth Values
Valid values are `"EXTRA_NARROW"`, `"NARROW"`, `"MEDIUM"`, `"WIDE"`, `"FULL"` (anything else, e.g. `"EXTRA_WIDE"`, is an error). The default depends on context — see the table below.
- **FULL**: Edge-to-edge, uses full container width
- **WIDE**: 1120px maximum width, centered
- **MEDIUM**: 800px maximum width, centered
- **NARROW**: 560px maximum width, centered
- **EXTRA_NARROW**: 400px maximum width, centered

### Dynamic Defaults by Context
| Context | Default ContentsWidth (when not set) | Reasoning |
|---------|----------------------|-----------|
| Page | NARROW | Prevents overly wide forms |
| Dialog | FULL | Works with dialog constraints |

## Correct Approaches

### Approach 1: Dialog-Optimized Wizard
```sail
a!wizardLayout(
  titleBar: "Quick Setup",
  style: "LINE_HORIZONTAL",      /* ✅ Compact for dialogs */
  contentsWidth: "FULL",         /* ✅ Let dialog control width */
  isTitleBarFixed: true(),       /* ✅ Auto-set in dialogs */
  showButtonDivider: true(),     /* ✅ Auto-set in dialogs */
  steps: {...}
)
```

### Approach 2: Conditional Step Flow
```sail
a!wizardLayout(
  steps: {
    a!wizardStep(
      label: "User Type",
      contents: {
        a!radioButtonField(
          label: "I am a:",
          choiceLabels: {"Individual", "Business"},
          choiceValues: {"INDIVIDUAL", "BUSINESS"},
          value: local!userType,
          saveInto: local!userType
        )
      }
    ),
    a!wizardStep(
      label: "Personal Details",
      showWhen: local!userType = "INDIVIDUAL",  /* ✅ Conditional step */
      contents: {...}
    ),
    a!wizardStep(
      label: "Business Details", 
      showWhen: local!userType = "BUSINESS",    /* ✅ Conditional step */
      contents: {...}
    )
  }
)
```

## Function Variables - Referencing Wizard State

### Available Function Variables
- **fv!activeStepIndex**: Current step number (1-based)
- **fv!isFirstStep**: Boolean, true only on first step
- **fv!isLastStep**: Boolean, true only on last visible step

### Where They Are Available
These variables exist only in the wizard's `primaryButtons` and `secondaryButtons`. They are **not** in scope inside `a!wizardStep()` — not in a step's `label`, `contents`, `showWhen`, `disableNextButton`, or `validations`. Referencing them there fails with "Could not find variable 'fv!activeStepIndex'".

```sail
/* ✅ CORRECT - fv! variables in the wizard's buttons */
a!wizardLayout(
  steps: {...},
  primaryButtons: {
    a!buttonWidget(
      label: "Submit",
      submit: true,
      showWhen: fv!isLastStep            /* ✅ Submit only on the last step */
    )
  },
  secondaryButtons: {
    a!buttonWidget(
      label: "Save Draft",
      saveInto: local!saveDraft,
      showWhen: not(fv!isFirstStep)      /* ✅ Hidden on the first step */
    )
  }
)

/* ❌ WRONG - fv! variables inside a step */
a!wizardStep(
  label: "Review",
  contents: {
    a!richTextDisplayField(value: "Step " & fv!activeStepIndex)  /* ❌ Could not find variable */
  },
  disableNextButton: fv!activeStepIndex = 1                       /* ❌ Could not find variable */
)
```

Each step's own parameters already apply only to that step, so a step does not need to know its index: put the step's condition directly in its `disableNextButton`, and put step-specific text directly in its `contents`. The step indicator already shows progress, so don't build "Step X of Y" text by hand.

```sail
/* ✅ CORRECT - step-specific logic without fv! variables */
a!wizardStep(
  label: "Account Details",
  contents: {
    a!richTextDisplayField(value: "Welcome! Let's get started."),
    a!textField(label: "Username", value: local!username, saveInto: local!username, required: true)
  },
  disableNextButton: a!isNullOrEmpty(local!username)
)
```

## Wizard Step Configuration Best Practices

### Complete WizardStep Structure
```sail
a!wizardStep(
  label: "Step Name",                    /* Required: Shows in indicator */
  instructions: "Helper text",           /* Optional: Shows above content */
  contents: {...},                       /* Required: Step content */
  showWhen: true(),                      /* Optional: Conditional display */
  disableNextButton: false(),            /* Optional: Control navigation */
  validations: {...}                     /* Optional: Step-level validations */
)
```

### Progressive Disclosure Pattern
```sail
/* ✅ GOOD - Show details based on previous choices */
a!wizardStep(
  label: "Product Configuration",
  contents: {
    a!dropdownField(
      label: "Product Type",
      placeholder: "Select a product type",
      value: local!productType,
      saveInto: local!productType,
      choiceLabels: {"Basic", "Premium", "Enterprise"},
      choiceValues: {"BASIC", "PREMIUM", "ENTERPRISE"}
    ),
    /* Additional options only for Premium/Enterprise, after the control that reveals them */
    a!checkboxField(
      label: "Add-on Features",
      ...,
      showWhen: contains({"PREMIUM", "ENTERPRISE"}, local!productType)
    ),
    a!integerField(
      label: "User Licenses",
      ...,
      showWhen: contains({"PREMIUM", "ENTERPRISE"}, local!productType)
    )
  }
)
```

## Decision Matrix: Wizard Style Selection

| Number of Steps | Content Height | Recommended Style | Reasoning |
|-----------------|----------------|-------------------|-----------|
| 2-3 steps | Short | DOT_HORIZONTAL | Clean, doesn't take sidebar space |
| 4-6 steps | Medium | DOT_VERTICAL | Sidebar indicator, room for labels |
| 7+ steps | Any | LINE_VERTICAL | Connected flow, handles many steps |
| Any | Tall/scrolling | VERTICAL styles | Keeps indicator always visible |
| Mobile/minimal | Any | MINIMAL | Responsive, takes least space |

## Common Anti-Patterns to Avoid

### ❌ Using WizardLayout for Single-Step Forms
```sail
/* WRONG - Only one step */
a!wizardLayout(
  steps: {
    a!wizardStep(
      label: "Contact Information",
      contents: {
        a!textField(label: "Name", ...),
        a!textField(label: "Email", ...)
      }
    )
  }
)

/* CORRECT - Use FormLayout instead */
a!formLayout(
  titleBar: "Contact Information",
  contents: {
    a!textField(label: "Name", ...),
    a!textField(label: "Email", ...)
  }
)
```

### ❌ Overriding Automatic Button Behavior
```sail
/* WRONG - Trying to configure Next/Back buttons */
a!wizardLayout(
  primaryButtons: {
    a!buttonWidget(label: "Next", ...), /* ❌ Next is automatic */
    a!buttonWidget(label: "Submit", submit: true())
  },
  secondaryButtons: {
    a!buttonWidget(label: "Back", ...), /* ❌ Back is automatic */
    a!buttonWidget(label: "Cancel", ...)
  }
)

/* CORRECT - Only add additional buttons */
a!wizardLayout(
  primaryButtons: {
    a!buttonWidget(                      /* ✅ Additional primary button */
      label: "Save Draft",
      saveInto: local!saveDraft
    ),
    a!buttonWidget(                      /* ✅ Submit only on last step */
      label: "Submit",
      submit: true(),
      showWhen: fv!isLastStep
    )
  },
  secondaryButtons: {
    a!buttonWidget(label: "Cancel", ...) /* ✅ Additional secondary button */
  }
)
```

### ❌ Inconsistent Step Validation Patterns
```sail
/* WRONG - Mixed validation approaches */
a!wizardStep(
  contents: {
    a!textField(
      label: "Name",
      validations: if(isnull(local!name), "Name is required", null) /* ❌ Inconsistent */
    )
  },
  disableNextButton: isnull(local!email) /* ❌ Different field validation */
)

/* CORRECT - Consistent validation strategy */
a!wizardStep(
  contents: {
    a!textField(
      label: "Name",
      value: local!name,
      saveInto: local!name,
      required: true()                   /* ✅ Use built-in validation */
    ),
    a!textField(
      label: "Email",
      value: local!email,
      saveInto: local!email,
      required: true()                   /* ✅ Consistent approach */
    )
  },
  disableNextButton: or(              /* ✅ Clear disable logic */
    a!isNullOrEmpty(local!name),
    a!isNullOrEmpty(local!email)
  )
)
```

## Wizard vs Form

```
Is user input split into logical steps?
├─ Yes: Are there 2+ distinct phases?
│  ├─ Yes → WizardLayout
│  └─ No → FormLayout (with sections)
└─ No → FormLayout
```

Choosing the interface type itself (dashboard, summary view, form) is in
`appian-workflow-patterns.md` "Interface Types".

## Advanced Patterns

### Pattern 1: Data Collection with Summary
```sail
a!wizardLayout(
  steps: {
    /* Data collection steps */
    a!wizardStep(label: "Basic Info", contents: {...}),
    a!wizardStep(label: "Preferences", contents: {...}),
    
    /* Summary step with review */
    a!wizardStep(
      label: "Review",
      contents: {
        a!sectionLayout(
          label: "Please review your information",
          contents: {
            a!richTextDisplayField(
              value: {
                a!richTextItem(text: "Name: ", style: "STRONG"),
                local!firstName & " " & local!lastName,
                char(10),
                a!richTextItem(text: "Email: ", style: "STRONG"), 
                local!email
              }
            )
          }
        )
      }
    )
  }
)
```

### Pattern 2: Conditional Navigation
```sail
a!wizardStep(
  label: "Account Type",
  disableNextButton: a!isNullOrEmpty(local!accountType),
  contents: {
    a!radioButtonField(
      label: "Select account type:",
      choiceLabels: {"Personal", "Business"},
      choiceValues: {"PERSONAL", "BUSINESS"},
      value: local!accountType,
      saveInto: {
        local!accountType,
        /* Reset dependent values when changing */
        a!save(local!businessName, null),
        a!save(local!taxId, null)
      }
    )
  }
)
```

Remember: WizardLayout automatically handles step navigation, progress indication, and button management. Focus on organizing your content into logical steps and let the wizard handle the navigation flow.