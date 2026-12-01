# Component-to-Rule Index

During an accessibility audit, find the component here to see which rules apply. Each Rule ID is defined,
with what to check, in `accessibility-reference.md`. While building, always apply the basics: INPUT-LABEL /
INPUT-LABEL-MATCH (including inputs in editable grids), ICON-BUTTON-STANDALONE / ICON-LINK-STANDALONE, and
CHART-LABEL (see `accessibility-reference.md` "Building vs auditing").

| Component | Rule IDs |
|---|---|
| Input Components (all types) (`a!textField`, `a!paragraphField`, `a!integerField`, `a!floatingPointField`, `a!dateField`, `a!dropdownField`, `a!multipleDropdownField`, `a!pickerFieldCustom`, `a!pickerFieldUsers`, `a!pickerFieldGroups`, `a!pickerFieldRecords`, `a!encryptedTextField`) | INPUT-LABEL, INPUT-LABEL-MATCH, INPUT-DUPLICATES, REQUIRED-PARAM, VALIDATION-OOTB, VALIDATION-INCLUDES-NAME, INPUT-INSTRUCTIONS |
| a!textField (additional) | INPUT-PURPOSE |
| a!checkboxField, a!radioButtonField | CHECKBOX-CHOICE-LABELS, CHECKBOX-GROUP-LABEL |
| a!toggleField | TOGGLE-LABEL |
| a!gridField | GRID-LABEL, GRID-ROW-HEADER, GRID-INSTRUCTIONS, GRID-SELECTION-A11Y |
| a!gridColumn | GRID-COLUMN-HEADER, GRID-EMPTY-COLUMNS |
| a!headingField | HEADING-SEMANTIC, HEADING-LEVEL |
| a!sectionLayout | SECTION-LABEL, HEADING-LEVEL |
| a!boxLayout | BOX-LABEL, HEADING-LEVEL |
| a!tabItem | TAB-LABEL |
| a!pane | PANE-A11Y-TEXT |
| a!cardLayout | CARD-LINK-NO-CONTROLS, CARD-LINK-NO-LABEL, CARD-SELECTED |
| a!cardChoiceField | CARD-CHOICE-LABEL |
| a!cardGroupLayout | CARD-GROUP-LABEL |
| a!richTextDisplayField / a!richTextItem | LIST-SEMANTIC, LINK-INLINE-STYLE, HEADING-SEMANTIC |
| Icons (a!richTextIcon, icons in links/buttons) | ICON-LINK-STANDALONE, ICON-LINK-WITH-TEXT, ICON-BUTTON-STANDALONE, ICON-BUTTON-WITH-TEXT, ICON-STANDALONE-INFO, ICON-DECORATIVE |
| a!progressBarField | PROGRESS-LABEL |
| a!fileUploadField | FILE-UPLOAD-LABEL, FILE-UPLOAD-INSTRUCTIONS |
| Chart Components (`a!barChartField`, `a!columnChartField`, `a!lineChartField`, `a!pieChartField`, `a!scatterChartField`, `a!areaChartField`) | CHART-LABEL |
| a!formLayout | FORM-FOCUS, FORM-REQUIRED-LEGEND |
| a!stampField | STAMP-NO-TOOLTIP |
| a!signatureField | SIGNATURE-ALTERNATIVE |
| a!dateTimeField | NO-DATETIME-FIELD |
| a!messageBanner | DYNAMIC-MESSAGE |
| Dynamic Content (showWhen-driven visibility) | DYNAMIC-CONTENT-ORDER |
| Pagination Links (a!richTextIcon / icon links) | PAGINATION-INACTIVE-SILENT |
| Simulated Grids (columnsLayout / sideBySideLayout mimicking tabular data) | SIMULATED-GRID-A11Y |
| a!imageField, a!documentImage | IMAGE-OF-TEXT |
| Breadcrumbs (a!richTextDisplayField) | BREADCRUMB-A11Y |
