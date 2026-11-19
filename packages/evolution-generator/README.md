# Generator

## Why Generator?

The Generator is designed to simplify and expedite your workflow. It allows for quick and easy corrections, reducing the time spent on repetitive tasks. Our primary goal is to make the creation of transit surveys as straightforward as possible. By automating the generation of survey components, we are not only enhancing productivity and efficiency, but also contributing to the implementation of sustainable practices in transportation. This tool is part of our commitment to promoting sustainable development within the transport sector.

## Table of Contents

-   [Why Generator?](#why-generator)
-   [How to Run?](#how-to-run)
-   [Project Structure](#project-structure)
-   [Start your own survey](#start-your-own-survey)
-   [Excel or CSV source](#excel-or-csv-source)
-   [Generate Excel](#generate-excel)
-   [Generate Widgets](#generate-widgets)
    -   [Widgets Fields](#widgets-fields)
    -   [Widgets Example](#widgets-example)
-   [Generate Sections](#generate-sections)
    -   [Sections Fields](#sections-fields)
    -   [Sections Example](#sections-example)
-   [Generate Conditionals](#generate-conditionals)
    -   [Conditionals Fields](#conditionals-fields)
    -   [Conditionals Example](#conditionals-example)
-   [Generate Choices](#generate-choices)
    -   [Choices Fields](#choices-fields)
    -   [Choices Example](#choices-example)
-   [Generate InputRange](#generate-inputrange)
    -   [InputRange Fields](#inputrange-fields)
    -   [InputRange Example](#inputrange-example)
-   [Generate Validations](#generate-validations)
    -   [Validations Fields](#validations-fields)
    -   [Validations Example](#validations-example)
-   [Generate Labels](#generate-labels)
    -   [Labels Fields](#labels-fields)
    -   [Labels Example](#labels-example)
-   [Last Updated](#last-updated)

## How to Run?

To run this script, follow these steps:

1. Install Poetry.

    For Windows users (with PowerShell):

    ```bash
    <!-- Install Poetry -->
    (Invoke-WebRequest -Uri https://install.python-poetry.org -UseBasicParsing).Content | py -

    <!-- Add Poetry to the PATH -->
    $Env:Path += ";C:\Users\<YourUserName>\AppData\Roaming\Python\Scripts"; setx PATH "$Env:Path"
    ```

    For Linux and Mac users:

    ```bash
    <!-- Install Poetry -->
    curl -sSL https://install.python-poetry.org | python3 -
    ```

    Verify the installation of Poetry

    ```bash
    poetry --version
    ```

2. Install all the Python dependencies.

    ```bash
    cd evolution/packages/evolution-generator
    poetry install
    ```

3. Navigate to the root folder of your project and run the following command:

    ```bash
    yarn generateSurvey
    ```

## Project Structure

The Generator is designed to facilitate both manual and automated survey generation. It is capable of generating many files automatically, but some files require manual coding to meet specific survey requirements. The project is organized into key directories and files, each serving a specific role in the survey creation process. Here's a brief overview of the project's layout:

```plaintext
survey/
├─ common/ - Contains common files used across the survey.
│  ├─ choices.tsx - Contains the choices for the InputRadio and InputCheckbox widgets. (Generator)
│  ├─ conditionals.tsx - Contains the conditional logic for displaying widgets. (Generator)
│  ├─ customValidations.tsx - Contains custom validation functions for widgets. (Manual)
│  ├─ customWidgets.tsx - Contains custom widgets for the survey. (Manual)
│  ├─ helpPopup.tsx - Contains the help popups for the survey. (Manual)
│  ├─ inputRange.tsx - Contains the input range configurations for the InputRange widget. (Generator)
│  ├─ validations.ts - Contains the validation functions of the Validations sheet. (Generator)
├─ sections/ - Contains all the sections for the survey.
│  ├─ sectionName/
│  |  ├─ groups.ts - Contains the groups for the section. (Manual)
│  |  ├─ preload.ts - Contains the preload function for the section. (Manual)
│  |  ├─ sectionConfigs.ts - Contains the configuration for the section. (Generator)
│  |  ├─ template.tsx - Contains the template for the section. (Manual)
│  |  ├─ widgets.tsx - Contains the widgets for the section. (Generator)
│  |  ├─ widgetsNames.ts - Contains the names of the widgets for the section. (Generator)
├─ sections.ts - Contains the configurations for all the sections. (Generator)
├─ widgetsConfigs.tsx - Contains the configurations for all the widgets. (Generator)

references/
├─ generateSurveyExample.xlsx - Contains the example Excel file for generating the survey. (Generator)

locales/
├─ en/
│  ├─ sectionName.yml - Contains the English labels for the section. (Generator)
│  ├─ validations.yaml - Contains the English error messages of the Validations sheet. (Generator)
├─ fr/
│  ├─ sectionName.yml - Contains the French labels for the section. (Generator)
│  ├─ validations.yaml - Contains the French error messages of the Validations sheet. (Generator)
```

> **Note:** For sections that utilize template, `template.tsx` should be implemented as a React component.
> **Note:** For sections that use a template, `template.tsx` should be implemented as a React component.

## Start your own survey

Every survey made with the Generator has a `generatorConfigs.yaml`: it says where the survey is generated, which files the survey definition is edited in, and which scripts run. The Generator stops with a message showing what to fix when this file is missing or incomplete.

1.  Copy the demo survey definition to your project: the Excel file `example/demo_generator/references/Household_Travel_Generate_Survey.xlsx`, or its folder of CSV files `example/demo_generator/references/Household_Travel_Generate_Survey_csv` if you'd rather edit CSV files (see [Excel or CSV source](#excel-or-csv-source)).

    ```bash
    cd projectName
    cp ./evolution/example/demo_generator/references/Household_Travel_Generate_Survey.xlsx ./survey/references/<Name_Excel_File>.xlsx
    ```

2.  Create `survey/references/generatorConfigs.yaml` in your project with this content, and adapt it to your project. The paths are relative to `evolution/packages/evolution-generator`.

    ```YAML
    survey_folder_path: ../../../survey
    survey_definition:
        # The files you edit: excel or csv. The other format is written from it.
        source: excel
        excel_file_path: ../../../survey/references/<Name_Excel_File>.xlsx
        csv_folder_path: ../../../survey/references/<Name_Excel_File>_csv

    enabled_scripts:
        generate_excel: false
        generate_section_configs: true
        generate_sections: true
        generate_widgets_configs: true
        generate_widgets: true
        generate_conditionals: true
        generate_choices: true
        generate_input_range: true
        generate_validations: true
        generate_labels: true
        generate_UI_tests: true
        generate_questionnaire_list: true
        generate_questionnaire_dictionary: true
    ```

    | Key                                 | Description                                                                                                         |
    | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
    | `survey_folder_path`                | Folder of the survey the files are generated in                                                                     |
    | `survey_definition.source`          | The files you edit: `excel` or `csv` (see [Excel or CSV source](#excel-or-csv-source))                              |
    | `survey_definition.excel_file_path` | The Excel file (`.xlsx`). Required with `source: excel`                                                             |
    | `survey_definition.csv_folder_path` | The folder of CSV files, one per sheet. Required with `source: csv`; with `source: excel`, where the copy is written |
    | `enabled_scripts.<script>`          | Whether each script runs: `true` or `false`                                                                         |

    The survey languages are read from the survey definition: one per `label::<language>` column of the Widgets sheet (e.g. `label::fr`, `label::en`). Every translated value is then required in each language where it is needed, e.g. `title_fr` and `title_en` in the Sections sheet for a section in the navigation menu, and a translated column in another language (e.g. a typo such as `title_fe`) is reported.

3.  Create a script entry in your `package.json`. The path of the config file is relative to `evolution/packages/evolution-generator` too.

    ```json
    "scripts": {
        "generateSurvey": "yarn workspace evolution-generator run generateSurvey --config_path ../../../survey/references/generatorConfigs.yaml"
    }
    ```

4.  Navigate to the root folder of your project and run the following command:

    ```bash
    yarn generateSurvey
    ```

_Note_: It is also possible to run a single or many specific generation scripts by adding the `--only` parameter to the command line. For example `yarn generateSurvey --only conditionals,labels,widgets` would call the `generate_conditionals`, `generate_labels` and `generate_widgets` scripts, no matter the value in the config file.

## Excel or CSV source

The survey definition is a set of tables (Sections, Widgets, Labels, and the optional Conditionals, Choices, InputRange and Validations), with the columns described below. They can be edited in either of two forms, and `survey_definition.source` in `generatorConfigs.yaml` says which one is yours:

| `source` | You edit                                        | The Generator reads | The Generator writes                              |
| -------- | ----------------------------------------------- | ------------------- | ------------------------------------------------- |
| `excel`  | the Excel file, one sheet per table             | `excel_file_path`   | the CSV copy in `csv_folder_path`, when it is set |
| `csv`    | the CSV files, one `<Sheet name>.csv` per table | `csv_folder_path`   | nothing: the Excel file, if any, isn't used       |

**With `source: excel`**, the CSV copy makes the changes to the Excel file easy to review in git diffs. Leave out `csv_folder_path` to not write it. The copy's folder gets a `README.md` saying it is written from the Excel file, and the checksums of its files (`.excel_copy_checksums.json`): if a CSV file was edited by hand, the Generator stops instead of overwriting it, and tells you to either switch to `source: csv` or delete the folder.

**With `source: csv`**, the CSV files hold exactly the same columns as the sheets: the first row is the header, an empty cell is a blank value, and true/false cells are `TRUE`/`FALSE` (or `1`/`0`). A `TRUE` or `FALSE` cell is read as true/false in every table, as Excel does when you type it, so a choice value saved from an Excel true/false cell stays the same. The only difference: a choice value written as the text `TRUE` or `FALSE` in the Excel file (a cell formatted as text) becomes true/false once the source is `csv`. The files are read as UTF-8, with or without the byte order mark Excel's "CSV UTF-8" adds. `Sections.csv`, `Widgets.csv` and `Labels.csv` are required; a missing `Conditionals.csv`, `Choices.csv`, `InputRange.csv` or `Validations.csv` is an empty table. `generate_excel` can't be enabled, since it downloads the Excel file.

**To switch from Excel to CSV**, run the Generator once with `source: excel` and a `csv_folder_path`, so the copy is up to date, then set `source: csv`. On the next run, the Generator removes the copy's `README.md`: the folder is now the source. It keeps the checksums, so if the source becomes `excel` again, a CSV file edited since stops the Generator instead of being overwritten. The Excel file can be deleted, or kept and listed as `excel_file_path` (it isn't read).

To check a survey definition without generating anything:

```bash
yarn verifyExcel '/absolute/path/to/file.xlsx'
yarn verifyExcel '/absolute/path/to/folder_csv'
yarn verifyExcel --config_path '/absolute/path/to/generatorConfigs.yaml'
```

## Generate Excel

This step is optional but can greatly improve your workflow if you're frequently updating your project's Excel document. By using Microsoft 365 cloud storage, you can avoid manually uploading your document every time you make a change. Here's how you can set it up:

1.  Make sure the `generatorConfigs.yaml` has the correct settings: the file is downloaded to `excel_file_path`, so the source must be `excel`.

    ```YAML
    survey_definition:
        source: excel
        excel_file_path: ../../../survey/references/<Name_Excel_File>.xlsx

    enabled_scripts:
        generate_excel: true
    ```

2.  Copy the `generateSurveyExample.xlsx` to your own Microsoft 365 Cloud.

3.  Update the `.env` file with the correct environment variables. You can ask the project manager for the correct values or follow the instructions below to get them.

    ```properties
    # Download Excel file with Office 365 and SharePoint
    SHAREPOINT_URL = "https://polymtlca0-my.sharepoint.com/personal/<your_email_polymtl_ca>/"
    EXCEL_FILE_PATH = "/personal/<your_email_polymtl_ca>/Documents/<folderName>/<yourExcelName>.xlsx"
    OFFICE365_USERNAME_EMAIL = "<yourOffice365UsernameEmail>"
    OFFICE365_PASSWORD = "<yourOffice365Password>"
    ```

## Generate Widgets

Widgets are the building blocks of your survey. They define the structure and interaction of your survey questions, providing a dynamic and engaging experience for respondents. The `Widgets` tab in Excel is used to generate these widgets in the `widgets.tsx` file. Each row in the `Widgets` tab corresponds to a widget in your survey.

### Widgets Fields

| Field                            | Description                                                                | Type              |
| -------------------------------- | -------------------------------------------------------------------------- | ----------------- |
| question_name                    | Name of the question                                                       | string            |
| [input_type](#input)             | Type of input for the question                                             | string            |
| active                           | Widget activation status                                                   | boolean           |
| section                          | Section to which the question belongs                                      | string            |
| group                            | Group to which the question belongs (optional)                             | string?           |
| path                             | Path of the response object for the question                               | string            |
| label::fr                        | French label for the question                                              | string            |
| label::en                        | English label for the question                                             | string            |
| label_one::fr                    | French label for one-person interviews (optional)                          | string?           |
| label_one::en                    | English label for one-person interviews (optional)                         | string?           |
| [parameters](#paramsWidgets)     | Additional widget parameters (optional)                                    | string?           |
| [appearance](#appearanceWidgets) | Additional widget appearance options (optional)                            | string?           |
| [conditional](#cond)             | Conditional logic for displaying the widget (optional)                     | string?           |
| [validation](#val)               | Validation logic for the widget (optional)                                 | string?           |
| [choices](#choices)              | Name of the list of choices (required for Radio, Select and Checkbox)      | string?           |
| [help_popup](#help)              | Help popup name for the question (optional)                                | string?           |
| [input_range](#range)            | Input range name (required for Range)                                      | string?           |
| comments                         | Additional comments for the question (optional)                            | string?           |
| confirm_popup                    | Confirmation popup name for the question (optional)                        | string?           |
| contains_html                    | Whether the label contains HTML markup (optional)                          | boolean?          |
| two_columns                      | Whether the question is shown on two columns (optional)                    | boolean?          |
| [custom_path](#choices)          | Response path of the text typed for `custom_choice` (optional, Radio only) | string?           |
| [custom_choice](#choices)        | Choice value that shows a text input, e.g. `other` (optional, Radio only)  | string?           |
| default_value                    | Default value when the widget is first shown (optional)                    | string or number? |
| include_not_applicable           | Whether to include a “not applicable” option (optional)                    | boolean?          |

> <span id="input">**Note:**</span> The `input_type` field specifies the type of input for the question and can be one of the following: Custom, BuiltIn, Radio, RadioNumber, Select, String, Number, InfoText, Range, Checkbox, NextButton, or Text. It may be written in any case (e.g. `Builtin` is read as `BuiltIn`).

> <span id="builtInLabels">**Note:**</span> A `BuiltIn` widget has its labels from Evolution, so its label columns are optional. Filling them overrides the builtin label, read from `<section>:<widgetName>`, when `section` and `question_name` are those of the builtin widget, e.g. `segments` and `segmentMode`. The other keys of Evolution's `locales/<language>/<section>.yml` are kept, and can be overridden in the `Labels` sheet.

> <span id="booleans">**Note:**</span> The true/false fields (`active`, `contains_html`, `two_columns`, `include_not_applicable`) must be TRUE or FALSE. TRUE and FALSE written as text (in any case, e.g. `True`), and `1` and `0` (a spreadsheet sometimes turns TRUE/FALSE into them), are also accepted, but not other text such as `yes` or `VRAI`. The same goes for the true/false fields of the other sheets (`in_nav`, `template` and `has_preload` of Sections, `hidden` of Choices).

> <span id="unusedAndInactive">**Note:**</span> A column the input type doesn't use (e.g. `choices` on an `InfoText`) would be ignored by the generator, so it is an error. On a `Custom` widget, it is only a warning, without stopping the generation: a widget made `Custom` often keeps the values it had before, for the day it can be generated again. An inactive widget (`active` FALSE or 0) is left out: it isn't checked, and the generator doesn't write it, its labels or its UI test. The errors and warnings still name the rows of the sheet.

> <span id="cond">**Note:**</span> The `conditional` field allows you to define conditional logic for displaying the widget based on other responses. For example, you can specify a condition like `nbPersonsSevenOrMoreConditional` to show the widget only if the number of people is 7 or more.

> <span id="val">**Note:**</span> The `validation` field is optional and names the validation of the widget's answer. Blank means `requiredValidation`. It must be one of:
>
> -   a validation of Evolution, e.g. `emailValidation` (see `evolution-common/src/services/widgets/validations/validations.ts`);
> -   a `validation_name` of the `Validations` sheet, e.g. `between7And18Validation` (see [Generate Validations](#generate-validations));
> -   a name ending with `CustomValidation` (in any case, e.g. `homeCustomValidation` or `homecustomvalidation`), written by hand in `customValidations.tsx`.

> <span id="choices">**Note:**</span> The `choices` field names the list of choices of the question: a `choicesName` of the `Choices` sheet, or a name ending with `CustomChoices` (from `customChoices.tsx`). It is required for `Radio`, `Select` and `Checkbox`, optional for `RadioNumber` (its additional choices), `Custom` and `BuiltIn`, and not used by the other input types. A `Radio` can show a text input for one of its choices (e.g. "Other, specify"): `custom_choice` is that choice's value, and `custom_path` the response path where the text is saved. They must be set together, and only on a `Radio`.

> <span id="help">**Note:**</span> The `help_popup` field is optional and allows you to specify the name of the help popup for the question. This is useful for providing additional information or context to respondents. It applies to question input types only (not `InfoText` or `NextButton`).

> <span id="range">**Note:**</span> The `input_range` field names the slider configuration of a `Range` widget: an `input_range_name` of the `InputRange` sheet. It is required for `Range` and not used by the other input types.

> <span id="paramsWidgets">**Note:**</span> The `parameters` field is optional and holds the options of the input type, written `name=value` (or `name` alone for a flag) and separated by new lines, semicolons or spaces, e.g. `min=0;max=5;overMaxAllowed`. Parameter names may be written in any case (e.g. `Max` is read as `max`), and each one is only accepted for the input types below:
>
> | Parameter         | Input types                    | Value                                                                                                                                                                                                                                                                                                       |
> | ----------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
> | `customLabels`    | every type but Custom, BuiltIn | `customLabels={{someCustomLabels}}`: a function of `customLabels.tsx` writes the label instead of the label columns, which are then optional.                                                                                                                                                               |
> | `builtInFunction` | BuiltIn                        | `builtInFunction={{yourBuiltInFunctionName}}`: the Evolution function that builds the widget (optional until the generator writes BuiltIn widgets).                                                                                                                                                         |
> | `min`, `max`      | RadioNumber (required)         | The smallest and largest numbers shown: a whole number, or the response path of a number from the root of the response, e.g. `max=household.size`. A path can't contain placeholders such as `{_activePersonId}` or `${currentPerson}`: they aren't replaced. Literal bounds can define at most 20 numbers. |
> | `overMaxAllowed`  | RadioNumber                    | No value: adds a "max or more" choice.                                                                                                                                                                                                                                                                      |
> | `formatter`       | String                         | Formats the input as it is typed: `accessCodeFormatter`, `eightDigitsAccessCodeFormatter`, `canadianPostalCodeFormatter`, or a name ending with `CustomFormatter`.                                                                                                                                          |
> | `suffixLabel`     | String, Number                 | `suffixLabel=namespace:key`: a translatable label on the right side of the input, e.g. `suffixLabel=home:home.size.valueSuffix`.                                                                                                                                                                            |

> <span id="appearanceWidgets">**Note:**</span> The `appearance` field is optional and only used by question input types (not `InfoText`, `NextButton`, `Custom` or `BuiltIn`). `join_with=${questionName}` shows the widget in the same box as `question_name`, e.g. the fields of an address. `question_name` must be the active widget just before or after this one, in the same section and group.

### Widgets Example

In this example, we define a widget for the question `end_email`. This widget is an active InputString, and the path to the response object for the question is `end.email`. The French and English labels for the question, the conditional logic for displaying the widget, and the validation logic are also provided. The corresponding TypeScript code and a visual representation of this widget are shown below:

| Field         | Value                           |
| ------------- | ------------------------------- |
| question_name | end_email                       |
| input_type    | String                          |
| active        | TRUE                            |
| section       | end                             |
| group         |                                 |
| path          | end.email                       |
| label::fr     | \*\*Courriel\*\*                |
| label::en     | \*\*E-mail\*\*                  |
| conditional   | hasAcceptGivingEmailConditional |
| validation    | emailValidation                 |

```typescript
// end/widgets.tsx
export const end_email: WidgetConfig.InputStringType = {
    ...defaultInputBase.inputStringBase,
    path: 'end.email',
    label: (t: TFunction) => t('end:end.email'),
    conditional: conditionals.hasAcceptGivingEmailConditional,
    validations: builtInValidations.emailValidation
};
```

![Email question example](./src/assets/images/emailQuestionExample.png)

## Generate Sections

Sections in your survey help organize questions into logical groups, making it easier for respondents to navigate and complete the survey. The table below outlines the fields used to define sections in the `Sections` tab, along with an example and the expected output in a `sections.ts` file and `sectionConfigs.ts`.

### Sections Fields

| Field                  | Description                                                                                     | Type     |
| ---------------------- | ----------------------------------------------------------------------------------------------- | -------- |
| section                | Name of the section                                                                             | string   |
| abbreviation           | Short abbreviation for the section data dictionary (optional)                                   | string?  |
| title_fr               | French label for the section (optional)                                                         | string?  |
| title_en               | English label for the section (optional)                                                        | string?  |
| in_nav                 | Section visibility in the navigation                                                            | boolean  |
| template               | Template name for the section (optional)                                                        | string?  |
| has_preload            | Whether this section has a preload file (optional)                                              | boolean? |
| parent_section         | Parent section of the current section (optional)                                                | string?  |
| enable_conditional     | Optional. Name of the conditional that controls whether the section can be opened from the nav. | string?  |
| completion_conditional | Optional. Name of the conditional that marks the section as completed in the nav.               | string?  |

> **Note:** `enable_conditional` and `completion_conditional` must be valid TypeScript names. Names ending with `CustomConditional` are imported from `customConditionals`; all other names are taken from generated `conditionals` (see [Generate Conditionals](#generate-conditionals)).

### Sections Example

In this example, we define a section named `household`. This section is visible in the navigation and contains the group `householdMembers`. The French and English labels for the section are also provided. The corresponding TypeScript code for this section is shown below:

| section   | title_fr               | title_en         | in_nav | parent_section | groups           |
| --------- | ---------------------- | ---------------- | ------ | -------------- | ---------------- |
| home      | Domicile               | Home             | TRUE   |                |                  |
| household | Ménage                 | Household        | TRUE   |                | householdMembers |
| end       | Fin                    | End              | TRUE   |                |                  |
| completed | Questionnaire complété | Survey completed | FALSE  |                |                  |

```typescript
// household/sectionConfigs.ts

export const currentSectionName: string = 'household';
const previousSectionName: SectionConfig['previousSection'] = 'home';
const nextSectionName: SectionConfig['nextSection'] = 'end';

// Config for the section
export const sectionConfig: SectionConfig = {
    previousSection: previousSectionName,
    nextSection: nextSectionName,
    title: {
        fr: 'Ménage',
        en: 'Household'
    },
    navMenu: {
        type: 'inNav',
        menuName: {
            fr: 'Ménage',
            en: 'Household'
        }
    },
    widgets: widgetsNames,
    // Allow to click on the section menu
    enableConditional: function (interview) {
        return isSectionCompleted({ interview, sectionName: previousSectionName });
    },
    // Determine if the current section is completed
    completionConditional: function (interview) {
        return isSectionCompleted({ interview, sectionName: currentSectionName });
    }
};

export default sectionConfig;
```

```typescript
// sections.ts

// Export all the sections configs
const sectionsConfigs: SurveySections = {
    home: homeConfigs,
    household: householdConfigs,
    end: endConfigs,
    completed: completedConfigs
};
export default sectionsConfigs;
```

## Generate Conditionals

In your survey logic, conditionals play a key role in determining whether a widget will appear. The table below outlines the fields used to define conditionals in the `Conditionals` tab, along with an example and the corresponding TypeScript code. The `Conditionals` tab is optional: a survey without any conditional can leave it out, and no `conditionals.tsx` is generated then.

### Conditionals Fields

| Field                                   | Description                                                              | Type                      |
| --------------------------------------- | ------------------------------------------------------------------------ | ------------------------- |
| [conditional_name](#cond_name)          | Name of the conditional                                                  | string                    |
| logical_operator                        | Logical operator (optional)                                              | && or \|\|                |
| path                                    | Path to the response object for comparison                               | string                    |
| [comparison_operator](#comp)            | Operator for comparison                                                  | ===, ==, >, <, >= or <=   |
| value                                   | Value for the comparison                                                 | number or string          |
| [parentheses](#par)                     | Parentheses (optional)                                                   | ( or )                    |
| [value_when_hidden](#value_when_hidden) | Value to use when the widget is hidden (conditional is false) (optional) | boolean, number or string |

> <span id="cond_name">**Note:**</span> The `conditional_name` must be a valid TypeScript name (letters, digits, `_` or `$`, not starting with a digit), not ending with `CustomConditional`, e.g. `hasDrivingLicense`. It can't be a JavaScript reserved word (e.g. `class`) nor `checkConditionals`, `WidgetConditional` or `odSurveyHelpers`, which `conditionals.tsx` imports. Wherever a conditional is referenced by name, a name ending with `CustomConditional` is imported from `customConditionals.tsx`, which is written by hand, so a conditional of this sheet can't use that ending.

> <span id="comp">**Note:**</span> The `comparison_operator` field helps compare the respondent’s response with the specified value. It determines how the respondent's answer should be evaluated in the conditional logic. For example, `>=` signifies that the condition is true when the response at `path` is greater than or equal to the value.

> <span id="par">**Note:**</span> The `parentheses` field is optional and allows you to add priority to the conditional logic by using opening and closing parentheses. This is useful for specifying the order in which conditions should be evaluated. For example, you can use parentheses to create complex conditions like `conditional1 || (conditional2 && conditional3)`, where `conditional2 && conditional3` is evaluated first due to the parentheses.

> <span id="value_when_hidden">**Note:**</span> The `value_when_hidden` field is optional. When the conditional is **false** (so the widget is hidden), this value is used as the widget’s effective value (instead of leaving it empty/undefined).

### Conditionals Example

In this example, we are creating a conditional named `hasDrivingLicenseConditional`. This conditional checks if the age of the person is 16 or older and if the person has a driving license. The table below shows the fields and their corresponding values for this conditional.

| conditional_name             | logical_operator | path                                   | comparison_operator | value | parentheses | value_when_hidden |
| ---------------------------- | ---------------- | -------------------------------------- | ------------------- | ----- | ----------- | ----------------- |
| hasDrivingLicenseConditional |                  | [${relativePath}](#rel).age            | >=                  | 16    |             | no                |
| hasDrivingLicenseConditional | &&               | [${relativePath}](#rel).drivingLicense | ===                 | yes   |             |                   |

> <span id="rel">**Note:**</span> `${relativePath}` in `path` is used to obtain the relative path within the same group, making it easier to reference response objects that share a common parent (or group) with the current widget. Example: `${relativePath}.age`

> **Note:** In the `Conditionals` sheet (Excel), in the `path` column, you can use these “current” keywords to avoid writing ids by hand:
>
> -   `${currentPerson}`
> -   `${currentJourney}`
> -   `${currentTrip}`
> -   `${currentVisitedPlace}`
> -   `${currentSegment}`
> -   Example: `${currentSegment}.mode`

The corresponding TypeScript code for this conditional is shown below:

```typescript
// conditionals.tsx
export const hasDrivingLicenseConditional: Conditional = (interview, path) => {
    const relativePath = path.substring(0, path.lastIndexOf('.')); // Remove the last key from the path
    return checkConditionals({
        interview,
        valueWhenHidden: 'no',
        conditionals: [
            {
                path: `${relativePath}.age`,
                comparisonOperator: '>=',
                value: 16
            },
            {
                logicalOperator: '&&',
                path: `${relativePath}.drivingLicense`,
                comparisonOperator: '===',
                value: 'yes'
            }
        ]
    });
};
```

## Generate Choices

Choices in your survey define the available options for `InputRadio` or `InputCheckbox` widgets. The table below outlines the fields in the `Choices` tab used to define choices, along with an example and the expected output in a `choices.tsx` file. The `Choices` tab is optional: a survey without any choice can leave it out, and no `choices.tsx` is generated then.

### Choices Fields

| Field                        | Description                                           | Type             |
| ---------------------------- | ----------------------------------------------------- | ---------------- |
| choicesName                  | Name for the choices group                            | string           |
| value                        | Unique value for the choice                           | string or number |
| label::fr                    | French label for the choice                           | string or number |
| label::en                    | English label for the choice                          | string or number |
| label_one::fr                | French label for one-person interviews (optional)     | string or number |
| label_one::en                | English label for one-person interviews (optional)    | string or number |
| [spreadChoicesName](#spread) | Spreading another choicesName (optional)              | string?          |
| [conditional](#choice_cond)  | Conditional name for displaying the choice (optional) | string?          |

> <span id="spread">**Note:**</span> The `spreadChoicesName` field is useful to avoid repetition. If you are using the same choices as another `choicesName`, you can specify the existing `choicesName` in `spreadChoicesName` to reuse the choices without duplicating them.

> <span id="choice_cond">**Note:**</span> The `conditional` field must be a valid TypeScript name. It must be a `conditional_name` of the `Conditionals` sheet (see [Generate Conditionals](#generate-conditionals)), unless it ends with `CustomConditional`: such a conditional is imported from `customConditionals.tsx`.

### Choices Example

In this example, we define two sets of choices: `yesNoChoices` and `yesNoDontKnowChoices`. The `yesNoChoices` set includes two options: "yes" and "no". The `yesNoDontKnowChoices` set extends the `yesNoChoices` set by adding an additional option: "don't know". This demonstrates how you can reuse and extend choice sets to create more complex selections. The corresponding TypeScript code and a visual representation of these choices are shown below:

| choicesName          | value    | label::fr      | label::en    | spreadChoicesName | conditional |
| -------------------- | -------- | -------------- | ------------ | ----------------- | ----------- |
| yesNoChoices         | yes      | Oui            | Yes          |                   |             |
| yesNoChoices         | no       | Non            | No           |                   |             |
| yesNoDontKnowChoices |          |                |              | yesNoChoices      |             |
| yesNoDontKnowChoices | dontKnow | Je ne sais pas | I don't know |                   |             |

```typescript
// choices.tsx
export const yesNoChoices: Choices = [
    {
        value: 'yes',
        label: {
            fr: 'Oui',
            en: 'Yes'
        }
    },
    {
        value: 'no',
        label: {
            fr: 'Non',
            en: 'No'
        }
    }
];

export const yesNoDontKnowChoices: Choices = [
    ...yesNoChoices,
    {
        value: 'dontKnow',
        label: {
            fr: 'Je ne sais pas',
            en: "I don't know"
        }
    }
];
```

![Yes or no choices example](./src/assets/images/yesNoChoicesExample.png)
![Yes, no or I don't know choices example](./src/assets/images/yesNoDontKnowChoicesExample.png)

## Generate InputRange

The `InputRange` tab in Excel is used to generate slider components in the `inputRange.tsx` file. These sliders allow users to select a value within a specified range. The table provided in the example below will generate the corresponding TypeScript code, defining the `confidentInputRange` object in `inputRange.tsx`.

### InputRange Fields

| Field                       | Description                                                                                               | Type    |
| --------------------------- | --------------------------------------------------------------------------------------------------------- | ------- |
| input_range_name            | Name of the input range, used in the `input_range` column of the Widgets sheet (unique, valid identifier) | string  |
| label_min::fr               | French label for the minimum value                                                                        | string  |
| [label_middle::fr](#middle) | French label for the middle value (optional)                                                              | string? |
| label_max::fr               | French label for the maximum value                                                                        | string  |
| label_min::en               | English label for the minimum value                                                                       | string  |
| [label_middle::en](#middle) | English label for the middle value (optional)                                                             | string? |
| label_max::en               | English label for the maximum value                                                                       | string  |
| min_value                   | Minimum value for the input range, less than `max_value`                                                  | integer |
| max_value                   | Maximum value for the input range                                                                         | integer |
| [unit::fr](#unit)           | Unit shown after the value in French (optional)                                                           | string? |
| [unit::en](#unit)           | Unit shown after the value in English (optional)                                                          | string? |
| [input_color](#color)       | Color of the slider track (optional, `blue` by default)                                                   | string? |

> **Note:** The label and unit columns are named `<field>::<language>`, one per survey language (see the `label::<language>` columns of the Widgets sheet). This example is for a survey in French and English.

> <span id="middle">**Note:**</span> `label_middle::<language>` must be set in every survey language, or left blank in all of them.

> <span id="unit">**Note:**</span> `unit::<language>` must be set in every survey language, or left blank in all of them. When blank, the slider shows the value alone.

> <span id="color">**Note:**</span> `input_color` can be one of: `blue`, `red-yellow-green`, `red-white-green`, `green-yellow-red` or `green-white-red`.

> **Note:** A negative `min_value` leaves room for a "no answer" zone at the start of the slider: no value label is shown below 0.

> **Note:** The labels and units are written in `locales/<language>/inputRange.yaml`, under `<input_range_name>.<column>` (e.g. `confidentInputRange.label_min`), and `inputRange.tsx` translates them with `t()`. The slider shows them as plain text: unlike the widget labels, they get no formatting (e.g. `**bold**`).

### InputRange Example

In this example, we define an InputRange named `confidentInputRange`. This InputRange allows users to select a value representing their confidence level, ranging from "Not at all confident" to "Very confident". The corresponding TypeScript code, its English translations and a visual representation of this InputRange are shown below:

| input_range_name    | label_min::fr        | label_max::fr | label_min::en        | label_max::en  | min_value | max_value | unit::fr | unit::en |
| ------------------- | -------------------- | ------------- | -------------------- | -------------- | --------- | --------- | -------- | -------- |
| confidentInputRange | Pas du tout confiant | Très confiant | Not at all confident | Very confident | -10       | 100       | %        | %        |

```typescript
// inputRange.tsx
export const confidentInputRange: Pick<
    InputRangeType,
    'labels' | 'minValue' | 'maxValue' | 'formatLabel' | 'trackClassName'
> = {
    labels: [
        (t: TFunction) => t('inputRange:confidentInputRange.label_min'),
        (t: TFunction) => t('inputRange:confidentInputRange.label_max')
    ],
    minValue: -10,
    maxValue: 100,
    formatLabel: (value, t) => {
        return value < 0 ? '' : `${value} ${t('inputRange:confidentInputRange.unit')}`;
    },
    trackClassName: 'input-slider-blue'
};
```

```yaml
# locales/en/inputRange.yaml
confidentInputRange:
    label_min: Not at all confident
    label_max: Very confident
    unit: '%'
```

![InputRange example](./src/assets/images/inputRangeExample.png)

## Generate Validations

The optional `Validations` tab lets you write simple validations of the answers without writing code: number bounds, required answers, integers, or a comparison of another answer with a value. It generates `src/survey/common/validations.ts`, one validation function per `validation_name`, and the error messages in `locales/<language>/validations.yaml`. A widget uses one by writing its `validation_name` in its `validation` column (see [Widgets Fields](#widgets-fields)). Enable it with `generate_validations: true` in `generatorConfigs.yaml`, or run it alone with `yarn generateSurvey --only validations`.

A validation that needs more (a text format such as a postal code, several answers combined, a geography, the list of persons, ...) is still written by hand in `customValidations.tsx`, with a name ending with `CustomValidation`.

### Validations Fields

Each row is **one error** the validation can show. The rows sharing a `validation_name` make up that validation, their errors in the order of the rows.

| Field                                         | Description                                                                         | Type                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------- |
| [validation_name](#validation_name)           | Name of the validation, used in the `validation` column of the Widgets sheet        | string                     |
| [error_name](#error_name)                     | Name of this error in its validation, unique in the validation                      | string                     |
| [path](#validation_path)                      | Path of the answer to check (optional, blank means the answer of the widget itself) | string?                    |
| [comparison_operator](#validation_comparison) | When the error is shown                                                             | see below                  |
| [value](#validation_value)                    | What the answer is compared with (blank for `isBlank` and `isNotInteger`)           | number, string or boolean? |
| error_message::fr                             | French error message                                                                | string                     |
| error_message::en                             | English error message                                                               | string                     |
| is_warning                                    | Whether the error is only a warning (optional, false by default)                    | boolean?                   |

> **Note:** The error message columns are named `error_message::<language>`, one per survey language, and each is required (see the `label::<language>` columns of the Widgets sheet). This example is for a survey in French and English. The messages are formatted like the labels (e.g. `**bold**`), and may use `{{nickname}}`, `{{count}}` and `{{gender:...}}`.

> <span id="validation_name">**Note:**</span> `validation_name` must be a valid identifier (letters, digits, `_` or `$`, not starting with a digit, and not a reserved word such as `class`). It can't be the name of a validation of Evolution (e.g. `ageValidation`, use it directly in the Widgets sheet instead), and can't end with `CustomValidation` in any case, which names a validation written by hand.

> <span id="error_name">**Note:**</span> `error_name` must be a valid identifier, and is the key of the error message: `validations:<validation_name>.<error_name>`, e.g. `validations:between7And18Validation.tooLow`.

> <span id="validation_path">**Note:**</span> `path` is blank to check the answer of the widget itself. Otherwise, it is the path of another answer, e.g. `household.size`. Like in the `Conditionals` sheet, it may start with one of these keywords, followed by a dot: `${relativePath}` (the widget's group, e.g. `${relativePath}.age`), `${currentPerson}`, `${currentJourney}`, `${currentTrip}`, `${currentVisitedPlace}` or `${currentSegment}` (e.g. `${currentPerson}.age`).

> <span id="validation_comparison">**Note:**</span> The row describes **the error**: the error is shown when the condition is true. `comparison_operator` is one of:
>
> | comparison_operator  | The error is shown when the answer...     | value                     |
> | -------------------- | ----------------------------------------- | ------------------------- |
> | `isBlank`            | is blank                                  | blank                     |
> | `isNotInteger`       | is not an integer                         | blank                     |
> | `>`, `<`, `>=`, `<=` | is greater than, less than, ... the value | number                    |
> | `===`, `!==`         | is equal to, not equal to the value       | number, string or boolean |
>
> Every operator except `isBlank` is only checked on an answer that isn't blank. So a validation **without** an `isBlank` row lets the participant leave the question blank (an optional question), and a validation with one makes it required.

> <span id="validation_value">**Note:**</span> `value` must be a number for `>`, `<`, `>=` and `<=` (not a text like `seven`), and the answer is then compared as a number. A number with `===` or `!==` is also compared as a number. A number in a cell formatted as text (e.g. `"7"`) is read as a number, as in a CSV file, where every cell is text.

### Validations Example

In this example, `between7And18Validation` makes the question required, and only accepts an integer between 7 and 18, warning above 16. `childrenCountValidation` lets the question be left blank, and checks another answer: it shows an error when the household has a single member.

| validation_name         | error_name    | path           | comparison_operator | value | error_message::fr                             | error_message::en                    | is_warning |
| ----------------------- | ------------- | -------------- | ------------------- | ----- | --------------------------------------------- | ------------------------------------ | ---------- |
| between7And18Validation | required      |                | isBlank             |       | Cette réponse est requise.                    | This answer is required.             |            |
| between7And18Validation | notInteger    |                | isNotInteger        |       | Ce nombre doit être un entier.                | This number must be an integer.      |            |
| between7And18Validation | tooLow        |                | <                   | 7     | Ce nombre doit être supérieur ou égal à 7.    | This number must be 7 or more.       |            |
| between7And18Validation | tooHigh       |                | >                   | 18    | Ce nombre doit être inférieur ou égal à 18.   | This number must be 18 or less.      |            |
| between7And18Validation | unusual       |                | >                   | 16    | Êtes-vous certain de ce nombre?               | Are you sure of this number?         | TRUE       |
| childrenCountValidation | householdSize | household.size | <=                  | 1     | Le ménage n'a pas assez de membres pour cela. | The household is too small for that. |            |

The corresponding TypeScript code is shown below:

```typescript
// validations.ts
export const between7And18Validation: ValidationFunction = (value) => {
    return [
        {
            validation: _isBlank(value),
            errorMessage: (t: TFunction) =>
                t("validations:between7And18Validation.required"),
        },
        {
            validation: !_isBlank(value) && !Number.isInteger(Number(value)),
            errorMessage: (t: TFunction) =>
                t("validations:between7And18Validation.notInteger"),
        },
        {
            validation: !_isBlank(value) && Number(value) < 7,
            errorMessage: (t: TFunction) =>
                t("validations:between7And18Validation.tooLow"),
        },
        {
            validation: !_isBlank(value) && Number(value) > 18,
            errorMessage: (t: TFunction) =>
                t("validations:between7And18Validation.tooHigh"),
        },
        {
            validation: !_isBlank(value) && Number(value) > 16,
            errorMessage: (t: TFunction) =>
                t("validations:between7And18Validation.unusual"),
            isWarning: true,
        },
    ];
};

export const childrenCountValidation: ValidationFunction = (
    _value,
    _customValue,
    interview,
) => {
    return [
        {
            validation:
                !_isBlank(
                    surveyHelper.getResponse(interview, "household.size"),
                ) &&
                Number(surveyHelper.getResponse(interview, "household.size")) <=
                    1,
            errorMessage: (t: TFunction) =>
                t("validations:childrenCountValidation.householdSize"),
        },
    ];
};
```

```yaml
# locales/en/validations.yaml
between7And18Validation:
    required: This answer is required.
    notInteger: This number must be an integer.
    tooLow: This number must be 7 or more.
    tooHigh: This number must be 18 or less.
    unusual: Are you sure of this number?
childrenCountValidation:
    householdSize: The household is too small for that.
```

> **Note:** A widget using it writes `validations: validations.between7And18Validation`, and its `widgets.tsx` imports `validations.ts` as `validations`, like `choices` and `conditionals`. Evolution's own validations are imported as `builtInValidations`, e.g. `validations: builtInValidations.emailValidation`.

## Generate Labels

<!-- TODO: Modify the generate_labels.py and documentation to support en_cati, fr_cati, etc. -->

In the context of your survey logic, labels play a crucial role in presenting questions to respondents in different languages. This Excel table below outlines the fields in the `Labels` tab used to define labels, along with an example and the expected output in an `introduction.yml` file.

### Labels Fields

| Field         | Description                           | Type   |
| ------------- | ------------------------------------- | ------ |
| section       | Section to which the question belongs | string |
| path          | Path of the response                  | string |
| label::fr     | French label                          | string |
| label::en     | English label                         | string |
| label_one::fr | French label for one person           | string |
| label_one::en | English label for one person          | string |

> **Note:** A label can add a key to any namespace, including a section's (e.g. `household`, next to the widget labels) or one generated from another sheet (`choices`, `sectionConfigs`, `inputRange`, `validations`). Each locales file is rewritten whole with the translations of every sheet, whichever script runs (e.g. `--only choices` or `--only labels`). A key the other sheet already generates, or that would contain or be inside one of its keys (e.g. `yesNo` when the Choices sheet generates `yesNo.yes`), is refused.

### Labels Example

In this example, we define a label for the question `introduction.whichOrganization`. Labels are used to present questions to respondents in different languages. In this case, we provide translations for both French and English, as well as special labels for the one-person case. The text within the double asterisks `**` will be displayed in bold. The corresponding YAML output for the English translation is also shown.

| path                           | section      | label::fr                                                          | label::en                                                         | label_one::fr                                 | label_one::en                               |
| ------------------------------ | ------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------- |
| introduction.whichOrganization | introduction | À quelle [\*\*organisation\*\*](#asterisks) êtes-vous affilié(e) ? | Which [\*\*organization\*\*](#asterisks) are you affiliated with? | À quelle organisation es-tu affilié(e) ?      | Which organization are you affiliated with? |
| household.transitFares         | household    | {{nickname}} possède-t-il/elle un titre de transport en commun ?   | Does {{nickname}} have a transit fare?                            | Possèdes-tu un titre de transport en commun ? | Do you have a transit fare?                 |

> <span id="asterisks">**Note:**</span> You can use `{{nickname}}` in your labels to dynamically insert the person's nickname or a default value if not set.

> <span id="asterisks">**Note:**</span> You can use `{{count}}` in your labels to dynamically insert the number of people in the household.

> <span id="asterisks">**Note:**</span> You can use `{{gender:man/woman}}` or `{{gender:woman}}` in your labels to automatically insert the appropriate gendered ending or word, depending on the respondent's gender. For example, `Conduc{{gender:teur/trice}}` will render as "Conducteur" or "Conductrice", and `Ami{{gender:e}}` will render as "Ami" or "Amie".

> <span id="asterisks">**Note:**</span> You can use `label_one::fr` and `label_one::en` to provide a special label for one-person interviews (when `count` is 1).

> <span id="asterisks">**Note:**</span> Labels between double asterisks `**` will be displayed in bold font.

> <span id="asterisks">**Note:**</span> Labels between double underscores `__` will be displayed in blue italic font.

> <span id="asterisks">**Note:**</span> Labels between double `_green_` will be displayed in green font.

> <span id="asterisks">**Note:**</span> Labels between double `_red_` will be displayed in red font.

```yaml
# en/introduction.yml
introduction.whatOrganization: Which <strong>organization</strong> are you affiliated with?
introduction.whatOrganization_one: Which organization are you affiliated with?
household.transitFares: Does {{nickname}} have a transit fare?
household.transitFares_one: Do you have a transit fare?
```

## Last Updated

2026-11-20 by Samuel Duhaime-Morissette
