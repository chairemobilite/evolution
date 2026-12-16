# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: The Widgets table of the survey definition: WidgetDefinition, one Pydantic model
# per row (one widget), validated on construction; and Widgets, the whole checked table,
# whose validation also runs the rules across rows (question_name unique, group naming a
# Custom or BuiltIn widget of the same section, join_with naming a neighbouring widget).
#
# The input_type decides most of a row's rules: which fields it needs, which ones it
# uses, and which parameters it accepts (see WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD and
# WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER). A field set on a row whose input type
# doesn't use it is reported, since the generator would silently drop it.
#
# This module only defines the shape and the checks; it does not read any input source.
# See survey_definition.py for the bundle of all tables, and scripts/generate_widgets.py
# for TypeScript generation.

import re
from collections.abc import Sequence
from typing import Any, Literal, Self, get_args

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PrivateAttr,
    ValidationError,
    ValidationInfo,
    field_validator,
    model_validator,
)

from survey_definition import field_checks
from survey_definition.row_checks import (
    as_boolean,
    collect_language_fields,
    raise_if_check_fails,
    read_booleans,
    strip_blanks,
)
from survey_definition.survey_table import SurveyTable
from survey_definition.table_checks import (
    collect_table_issues,
    fields_in_survey_languages,
    label_one_fallback_warnings,
)
from survey_definition.validation_context import context_languages

# Field names the Widgets source must provide: the ones every row needs a value for.
# The other fields are optional: a table that never uses them doesn't need them. That
# includes the fields only some input types require (e.g. path, or choices for a Radio,
# see WIDGET_REQUIRED_FIELDS_BY_INPUT_TYPE) and the label fields (one per language):
# a missing one is reported by the rows that need it.
WIDGET_REQUIRED_FIELD_NAMES: tuple[str, ...] = (
    "question_name",
    "input_type",
    "active",
    "section",
)

# Prefixes of the translated fields: one per language, e.g. label::fr, label_one::en.
WIDGET_LABEL_FIELD_PREFIX = "label::"
WIDGET_LABEL_ONE_FIELD_PREFIX = "label_one::"

# The widget types the generator writes (see generate_widgets.py::generate_widget_statement).
WidgetInputType = Literal[
    "Custom",
    "BuiltIn",
    "Radio",
    "RadioNumber",
    "Select",
    "String",
    "Number",
    "InfoText",
    "Range",
    "Checkbox",
    "NextButton",
    "Text",
]
WIDGET_INPUT_TYPES: tuple[WidgetInputType, ...] = get_args(WidgetInputType)
# An input type may be written in any case, e.g. Builtin: it is read as BuiltIn.
_INPUT_TYPE_BY_LOWER_CASE = {
    input_type.lower(): input_type for input_type in WIDGET_INPUT_TYPES
}

# The true/false fields, read by as_boolean: TRUE/FALSE written as text or turned into
# 1/0 by a spreadsheet (e.g. LibreOffice) are accepted; other values stay errors.
_BOOLEAN_FIELD_NAMES = (
    "active",
    "contains_html",
    "two_columns",
    "include_not_applicable",
)

# Widgets written by hand (customWidgets.tsx) or taken from Evolution: the generator only
# exports them, so most fields don't apply. Their path, conditional and choices are still
# read by the questionnaire documentation and UI tests scripts.
HAND_WRITTEN_INPUT_TYPES: frozenset[WidgetInputType] = frozenset({"Custom", "BuiltIn"})

# The input types whose unused fields and parameters are a warning, not an error, and
# aren't checked: a widget made Custom often keeps the values it had before (copied to
# customWidgets.tsx), for the day it can be generated again.
_INPUT_TYPES_KEEPING_UNUSED_FIELDS: frozenset[WidgetInputType] = frozenset({"Custom"})

# Widgets the generator writes as a question: they save an answer at their path.
QUESTION_INPUT_TYPES: frozenset[WidgetInputType] = frozenset(
    {"Radio", "RadioNumber", "Select", "String", "Number", "Range", "Checkbox", "Text"}
)

# The widgets the generator writes: every input type but Custom and BuiltIn. Each has
# a label (or a text, for InfoText).
GENERATED_INPUT_TYPES: frozenset[WidgetInputType] = (
    frozenset(WIDGET_INPUT_TYPES) - HAND_WRITTEN_INPUT_TYPES
)

# Which input types can use each optional field, e.g. only a Range can fill
# input_range. The generator silently drops a field its input type doesn't use, so
# filling one is reported as an error instead. A true/false field only counts when
# true. Columns not listed here (group, path, conditional, labels, ...) fit every type.
WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD: dict[str, frozenset[WidgetInputType]] = {
    # The list of choices; the "additional choices" of a RadioNumber.
    "choices": frozenset({"Radio", "RadioNumber", "Select", "Checkbox"})
    | HAND_WRITTEN_INPUT_TYPES,
    # Only a question has an answer to validate, a help popup and two columns.
    "validation": QUESTION_INPUT_TYPES,
    "help_popup": QUESTION_INPUT_TYPES,
    "two_columns": QUESTION_INPUT_TYPES,
    # Each appearance option has its own input types (see
    # WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE).
    "appearance": GENERATED_INPUT_TYPES,
    # The popup asking to confirm before going to the next section.
    "confirm_popup": frozenset({"NextButton"}),
    # The slider configuration, and its "not applicable" checkbox.
    "input_range": frozenset({"Range"}),
    "include_not_applicable": frozenset({"Range"}),
    # The "Other, specify" text input. Only generate_radio_widget writes them. A
    # Checkbox could have a custom_path too (InputCheckbox.tsx shows a text input
    # under its choices), but its type, InputCheckboxType, has no customPath yet.
    "custom_path": frozenset({"Radio"}),
    "custom_choice": frozenset({"Radio"}),
    # Only generate_string_widget writes a defaultValue.
    "default_value": frozenset({"String"}),
}

# The fields each input type requires, besides the ones every row requires.
WIDGET_REQUIRED_FIELDS_BY_INPUT_TYPE: dict[WidgetInputType, tuple[str, ...]] = {
    "Radio": ("choices",),
    "Select": ("choices",),
    "Checkbox": ("choices",),
    "Range": ("input_range",),
}

# The input types that use each parameter of the parameters field, by its name in the
# table; a parameter set on a row of another input type is reported.
WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER: dict[str, frozenset[WidgetInputType]] = {
    "customLabels": GENERATED_INPUT_TYPES,
    "builtInFunction": frozenset({"BuiltIn"}),
    "min": frozenset({"RadioNumber"}),
    "max": frozenset({"RadioNumber"}),
    "overMaxAllowed": frozenset({"RadioNumber"}),
    "formatter": frozenset({"String"}),
    "suffixLabel": frozenset({"String", "Number"}),
}

# The input types that use each option of the appearance field; an option set on a row
# of another input type is reported. Only a question can be joined with its neighbour;
# every generated widget can be aligned (align in Evolution's TextWidgetConfig,
# ButtonWidgetConfig and BaseQuestionType).
WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE: dict[str, frozenset[WidgetInputType]] = {
    "join_with": QUESTION_INPUT_TYPES,
    "align": GENERATED_INPUT_TYPES,
}

# The values of the align appearance option (Evolution's WidgetDirectionAlign).
WidgetAlign = Literal["left", "center", "right"]
WIDGET_ALIGNS: tuple[WidgetAlign, ...] = get_args(WidgetAlign)

# A parameter name may be written in any case, e.g. Max is read as max.
_PARAMETER_BY_LOWER_CASE = {
    name.lower(): name for name in WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER
}

# The parameters each input type requires. BuiltIn will require builtInFunction once the
# generator writes BuiltIn widgets: for now it only writes a placeholder comment (see
# generate_widgets.py::generate_built_in_widget).
WIDGET_REQUIRED_PARAMETERS_BY_INPUT_TYPE: dict[WidgetInputType, tuple[str, ...]] = {
    "RadioNumber": ("min", "max"),
}

# Most numbers a RadioNumber widget may show (max - min + 1): each one is a button, so a
# wide range makes the question unusable.
RADIO_NUMBER_MAX_CHOICES = 20

# TODO: BUILT_IN_VALIDATIONS and BUILT_IN_FORMATTERS (and the BuiltIn widgets, once
# the generator writes them) are copied from Evolution by hand, so they can go out of
# date when Evolution adds or renames one. Read them from Evolution instead.
# The validations exported by Evolution, written as validations.<name>, see
# evolution-common/src/services/widgets/validations/validations.ts. Any other validation
# must end with 'CustomValidation' and be in the survey's customValidations.tsx.
BUILT_IN_VALIDATIONS: frozenset[str] = frozenset(
    {
        "requiredValidation",
        "optionalValidation",
        "inputRangeValidation",
        "householdSizeValidation",
        "ageValidation",
        "emailValidation",
        "phoneValidation",
        "postalCodeValidation",
        "accessCodeValidation",
        "carNumberValidation",
        "bicycleNumberValidation",
        "twoWheelNumberValidation",
    }
)

# The formatters exported by Evolution, written as formatters.<name>, see
# evolution-common/src/utils/formatters.ts. Any other formatter must end with
# 'CustomFormatter' and be in the survey's customFormatters.tsx.
BUILT_IN_FORMATTERS: frozenset[str] = frozenset(
    {
        "accessCodeFormatter",
        "eightDigitsAccessCodeFormatter",
        "canadianPostalCodeFormatter",
    }
)

# A name in double braces, e.g. {{personSchoolTypeCustomLabels}}.
_BRACED_NAME_PATTERN = re.compile(r"\{\{(.+)\}\}")
# A question name in ${...}, e.g. ${contactEmail}.
_DOLLAR_NAME_PATTERN = re.compile(r"\$\{(.+)\}")
# A translation key with its namespace, e.g. home:home.size.valueSuffix. Only the
# characters of a key: the generator writes it in a TypeScript string, unescaped.
_SUFFIX_LABEL_PATTERN = re.compile(r"[a-zA-Z0-9_.-]+:[a-zA-Z0-9_.-]+")
_INTEGER_PATTERN = re.compile(r"-?\d+")
_DECIMAL_PATTERN = re.compile(r"-?\d+\.\d+")


def _is_inactive_row(row: Any) -> bool:
    """
    Whether a row of the Widgets table is an inactive widget (`active` FALSE or 0): it
    isn't in the survey, so the Widgets table leaves it out, unchecked.
    """
    if isinstance(row, WidgetDefinition):
        return not row.active
    return isinstance(row, dict) and as_boolean(row.get("active")) is False


def _is_ignored(info: ValidationInfo) -> bool:
    """
    Whether the field being validated is one a Custom widget doesn't use (see
    _INPUT_TYPES_KEEPING_UNUSED_FIELDS): it is a warning, so its value isn't checked
    (`input_type` is validated before it).
    """
    input_types = WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD.get(info.field_name)
    input_type = info.data.get("input_type")
    return (
        input_types is not None
        and input_type in _INPUT_TYPES_KEEPING_UNUSED_FIELDS
        and input_type not in input_types
    )


def _name_in(pattern: re.Pattern[str], value: str) -> str | None:
    """The TypeScript identifier wrapped by `pattern` in `value`, e.g. 'someName' in '{{someName}}'; None if there is none."""
    match = pattern.fullmatch(value)
    if match and field_checks.valid_ts_identifier(match.group(1), {}):
        return match.group(1)
    return None


def _is_set(value: Any) -> bool:
    """Whether a value is set: not None, and not False for a true/false value (0 is set)."""
    return value is not None and value is not False


def _split_options(text: str) -> list[tuple[str, str | None]]:
    """
    Split a parameters or appearance value into its (name, value) options, separated by
    new lines, ';' or spaces, e.g. "min=0\\nmax=5\\noverMaxAllowed" gives
    [("min", "0"), ("max", "5"), ("overMaxAllowed", None)]. The value is None for an
    option without '='.
    """
    options = []
    for option in re.split(r"[\s;]+", text.strip()):
        if option:
            name, separator, value = option.partition("=")
            options.append((name, value if separator else None))
    return options


class WidgetParameters(BaseModel):
    """
    The parameters field of a Widgets row, parsed: one attribute per parameter, None
    (False for overMaxAllowed) when not set. Which input types use each parameter is in
    WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER, checked by WidgetDefinition.

    Attributes:
        custom_labels: Name of the function of customLabels.tsx that writes the label
            instead of the label fields (`customLabels={{someCustomLabels}}`).
        built_in_function: Name of the Evolution function that builds a BuiltIn widget
            (`builtInFunction={{someFunction}}`). Optional for now: the generator
            doesn't write BuiltIn widgets yet.
        min: Smallest number of a RadioNumber widget: a whole number, or the response
            path of the number to use, from the root of the response and without
            placeholders such as {_activePersonId} (`min=0`, `min=household.size`).
        max: Largest number of a RadioNumber widget, written like min.
        over_max_allowed: Whether a RadioNumber widget adds a "max or more" choice
            (`overMaxAllowed`, without a value).
        formatter: Function that formats a String widget's input as it is typed
            (`formatter=canadianPostalCodeFormatter`): one of BUILT_IN_FORMATTERS, or a
            name ending with 'CustomFormatter'.
        suffix_label: Translation key, with its namespace, of the text shown after a
            String or Number input (`suffixLabel=home:home.size.valueSuffix`).
    """

    model_config = ConfigDict(strict=True, validate_by_name=True, frozen=True)

    custom_labels: str | None = Field(default=None, alias="customLabels")
    built_in_function: str | None = Field(default=None, alias="builtInFunction")
    min: int | str | None = None
    max: int | str | None = None
    over_max_allowed: bool = Field(default=False, alias="overMaxAllowed")
    formatter: str | None = None
    suffix_label: str | None = Field(default=None, alias="suffixLabel")

    def names_set(self) -> list[str]:
        """The names, as written in the table, of the parameters set."""
        return [
            self.__class__.model_fields[field_name].alias or field_name
            for field_name in self.__class__.model_fields
            if _is_set(getattr(self, field_name))
        ]

    @field_validator("custom_labels", "built_in_function", mode="before")
    @classmethod
    def _is_a_braced_name(cls, value: Any, info: ValidationInfo) -> Any:
        """Read customLabels or builtInFunction as written in the table, {{someName}}, into the name."""
        name = cls._written_name(info)
        _raise_if_no_value(name, value)
        braced_name = _name_in(_BRACED_NAME_PATTERN, value)
        if braced_name is None:
            raise ValueError(f"{name} must be written {name}={{{{someName}}}}")
        return braced_name

    @field_validator("min", "max", mode="before")
    @classmethod
    def _is_a_number_or_a_path(cls, value: Any, info: ValidationInfo) -> Any:
        """Read min or max: a whole number, or a response path without placeholders."""
        name = cls._written_name(info)
        _raise_if_no_value(name, value)
        if _INTEGER_PATTERN.fullmatch(value):
            return int(value)
        # A decimal such as 1.5 is also written like a path of two keys.
        # The generator reads the path with surveyHelper.getResponse, from the root of
        # the response, which doesn't replace a {placeholder} or ${...} token.
        if (
            not _DECIMAL_PATTERN.fullmatch(value)
            and "{" not in value
            and field_checks.valid_response_path(value, {})
        ):
            return value
        raise ValueError(
            f"{name} must be a whole number or a response path without "
            f"placeholders, e.g. household.size, got {value!r}"
        )

    @field_validator("over_max_allowed", mode="before")
    @classmethod
    def _is_a_flag(cls, value: Any) -> Any:
        """Read overMaxAllowed, written alone (no value, None), as true."""
        if value is not None:
            raise ValueError(
                "overMaxAllowed takes no value: write overMaxAllowed alone"
            )
        return True

    @field_validator("formatter", mode="before")
    @classmethod
    def _is_a_known_formatter(cls, value: Any) -> Any:
        """Check formatter: one of BUILT_IN_FORMATTERS, or a name ending with 'CustomFormatter'."""
        _raise_if_no_value("formatter", value)
        if value in BUILT_IN_FORMATTERS or (
            value.endswith("CustomFormatter")
            and field_checks.valid_ts_identifier(value, {})
        ):
            return value
        raise ValueError(
            f"formatter {value!r} must be one of {sorted(BUILT_IN_FORMATTERS)}, or a "
            "name ending with 'CustomFormatter'"
        )

    @field_validator("suffix_label", mode="before")
    @classmethod
    def _is_a_translation_key(cls, value: Any) -> Any:
        """Check suffixLabel: a translation key with its namespace."""
        _raise_if_no_value("suffixLabel", value)
        if not _SUFFIX_LABEL_PATTERN.fullmatch(value):
            raise ValueError(
                f"suffixLabel must be written suffixLabel=namespace:key, got {value!r}"
            )
        return value

    @classmethod
    def parse(
        cls, text: str, input_type: WidgetInputType | None = None
    ) -> "WidgetParameters":
        """
        Parse a parameters value; raise ValueError listing every invalid parameter. The
        parameters are split here; each one's value is checked by its validator above.
        A parameter a Custom widget doesn't use is a warning (see
        _INPUT_TYPES_KEEPING_UNUSED_FIELDS), so it skips its validator: its value is
        kept as written, unchecked.
        """
        values: dict[str, Any] = {}
        unchecked: dict[str, Any] = {}
        issues = []
        for written_name, value in _split_options(text):
            name = _PARAMETER_BY_LOWER_CASE.get(written_name.lower(), written_name)
            if name not in WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER:
                issues.append(
                    f"unknown parameter {name!r}, expected one of "
                    f"{list(WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER)}"
                )
            elif name in values or cls._field_name(name) in unchecked:
                issues.append(f"parameter {name!r} is set more than once")
            elif (
                input_type in _INPUT_TYPES_KEEPING_UNUSED_FIELDS
                and input_type not in WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER[name]
            ):
                unchecked[cls._field_name(name)] = cls._unchecked_value(name, value)
            else:
                # A parameter written without '=' has no value (None): a default never
                # reaches a validator, so its validator reports it.
                values[name] = value
        parameters = None
        try:
            parameters = cls(**values)
        except ValidationError as error:
            issues.extend(str(detail["ctx"]["error"]) for detail in error.errors())
        if issues or parameters is None:
            raise ValueError("; ".join(issues))
        # model_copy doesn't validate: the unchecked values are kept as they are.
        return parameters.model_copy(update=unchecked)

    @classmethod
    def _field_name(cls, name: str) -> str:
        """The attribute of the parameter `name`, as written in the table, e.g. custom_labels for customLabels."""
        return next(
            field_name
            for field_name, field in cls.model_fields.items()
            if (field.alias or field_name) == name
        )

    @classmethod
    def _written_name(cls, info: ValidationInfo) -> str:
        """The name, as written in the table, of the parameter being validated."""
        return cls.model_fields[info.field_name].alias or info.field_name

    @classmethod
    def _unchecked_value(cls, name: str, value: str | None) -> Any:
        """The value of a parameter kept as written, unchecked: true for a flag (a true/false parameter, e.g. overMaxAllowed), the text otherwise."""
        if cls.model_fields[cls._field_name(name)].annotation is bool:
            return True
        return value or ""


def _raise_if_no_value(name: str, value: Any) -> None:
    """Raise ValueError when the parameter `name` is written without a value (`name` or `name=`)."""
    if not value:
        raise ValueError(f"parameter {name!r} needs a value, e.g. {name}=...")


class WidgetAppearance(BaseModel):
    """
    The appearance field of a Widgets row, parsed: one attribute per option, None when
    not set. Every generated widget uses it, but not every option (see
    WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE, checked by WidgetDefinition).

    Attributes:
        join_with: question_name of the widget shown in the same box as this one
            (`join_with=${contactEmail}`), e.g. the fields of an address. It must be the
            widget just before or after this one in its section (see Widgets). Only
            for questions.
        align: How the widget is aligned, one of WIDGET_ALIGNS (`align=center`): the
            text of an InfoText, the button of a NextButton, the label of a question.
            Its value may be written in any case (e.g. Center).
        unparsed: Only for a Custom widget, which doesn't use appearance: the value as
            written when it isn't a valid appearance (e.g. `joinWith=homeCity`). It
            isn't checked, as a widget made Custom may keep the values it had before.
            It is only kept so the row knows the value is filled, and reports it as a
            warning ("appearance is not used by input_type 'Custom'"); without it, the
            value would look empty, and the warning would be lost.
    """

    model_config = ConfigDict(strict=True, frozen=True)

    join_with: str | None = None
    align: WidgetAlign | None = None
    unparsed: str | None = None

    def names_set(self) -> list[str]:
        """The names of the options set (unparsed isn't an option)."""
        return [
            name
            for name in WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE
            if getattr(self, name) is not None
        ]

    @field_validator("join_with", mode="before")
    @classmethod
    def _join_with_is_a_question_name(cls, value: Any) -> Any:
        """Read join_with as written in the table, ${questionName}, into the question name."""
        question_name = _name_in(_DOLLAR_NAME_PATTERN, value or "")
        if question_name is None:
            raise ValueError(
                f"join_with must be written join_with=${{questionName}}, got {value!r}"
            )
        return question_name

    @field_validator("align", mode="before")
    @classmethod
    def _align_is_known(cls, value: Any) -> Any:
        """Read align in any case, e.g. Center as center."""
        align = value.lower() if isinstance(value, str) else value
        if align not in WIDGET_ALIGNS:
            raise ValueError(
                f"align must be one of {list(WIDGET_ALIGNS)}, got {value!r}"
            )
        return align

    @classmethod
    def parse(cls, text: str) -> "WidgetAppearance":
        """
        Parse an appearance value; raise ValueError listing every invalid option. The
        options are split here; each one's value is checked by its validator above.
        """
        values: dict[str, Any] = {}
        issues = []
        for name, value in _split_options(text):
            if name not in WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE:
                issues.append(
                    f"unknown appearance {name!r}, expected one of "
                    f"{list(WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE)}"
                )
            elif name in values:
                issues.append(f"{name} is set more than once")
            else:
                # An option written without '=' has no value (None): a default never
                # reaches a validator, so its validator reports it.
                values[name] = value
        try:
            appearance = cls(**values)
        except ValidationError as error:
            issues.extend(str(detail["ctx"]["error"]) for detail in error.errors())
        if issues:
            raise ValueError("; ".join(issues))
        return appearance


class WidgetDefinition(BaseModel):
    """
    One row of the Widgets table: one widget of a section, validated on construction.

    Input: one row's fields, as keyword arguments or a dict, keyed by the table's
        field names (e.g. `WidgetDefinition(**row)`, one row of the Widgets table).
        A blank or whitespace-only value is treated as an absent value.
    Output: a validated instance if every rule passes (see Attributes below);
        otherwise raises `pydantic.ValidationError` naming every field that failed.

    Build instances through `Widgets(rows)` (below), which also checks the rules across
    rows (unique `question_name`, `group`, `join_with`, no label in another language).
    What a row can't know by itself comes from the validation context (see
    validation_context.py): the survey languages, and the names of the other tables
    (`section_names`, `conditional_names`, `choice_values_by_name`,
    `input_range_names`). A name missing from the context isn't checked, e.g. when that
    table is invalid and already reported. Validation is strict: no type coercion
    (e.g. the string "yes" or "VRAI" is rejected for `active`), except for what a
    spreadsheet may have changed: a number in a label, `custom_choice` or
    `default_value` is read as text, and TRUE/FALSE written as text or as 1/0 as true
    and false (see row_checks.as_boolean). The input type and
    the parameter names may be written in any case (e.g. Builtin, Max).

    Attributes:
        question_name: Name of this widget: the exported const of widgets.tsx, its key
            in widgetsNames.ts and its translation key. Required; must be a valid
            TypeScript identifier and unique across the table.
        input_type: The kind of widget (see WidgetInputType). Required. It decides
            which other fields are required or used (see
            WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD).
        active: Whether the widget is in the survey. Required. The Widgets table leaves
            an inactive widget out, unchecked (see Widgets).
        section: The section this widget is in. Required; must name a section of the
            Sections table.
        group: question_name of the group widget this widget is repeated in, for each
            person, trip, ..., e.g. householdMembers (Custom) or personTrips (BuiltIn,
            from Evolution). Blank means not in a group. Must name a Custom or BuiltIn
            widget of the same section.
        path: Response path where the answer is saved, relative to the group's path
            in a group, e.g. 'age' or 'household.persons.{_activePersonId}.age'.
            Required unless `input_type` is Custom or BuiltIn.
        label: The label (the text, for InfoText) by language, read from the
            `label::<language>` fields. Required in every survey language, except
            for Custom and BuiltIn widgets and when the customLabels parameter is set.
        label_one: Singular label, by language, read from the `label_one::<language>`
            fields, used for a single person. Optional. When set in only some
            languages, the others fall back to `label`, with a warning (see
            Widgets.warnings).
        parameters: The options of the input type (see WidgetParameters), written
            `name=value` and separated by new lines, ';' or spaces.
        appearance: How the widget is shown (see WidgetAppearance).
        conditional: Name of the conditional that decides whether this widget is shown.
            Blank means always shown. Must be a valid TypeScript identifier and, unless
            it ends with 'CustomConditional', in the Conditionals table.
        validation: Name of the validation of the answer: one of BUILT_IN_VALIDATIONS,
            or a name ending with 'CustomValidation'. Blank means requiredValidation.
        choices: Name of the list of choices: a choicesName of the Choices table, or a
            name ending with 'CustomChoices' (customChoices.tsx). Required for Radio,
            Select and Checkbox; the additional choices of a RadioNumber.
        help_popup: Name of the help popup of customHelpPopup.tsx shown with a question.
        confirm_popup: Name of the popup of customHelpPopup.tsx a NextButton shows to
            confirm before going on.
        input_range: Name of the slider configuration of a Range widget. Required for
            Range; must be an input_range_name of the InputRange table.
        contains_html: Whether the label contains HTML to render. Blank means false.
        two_columns: Whether a question is shown on two columns. Blank means false.
        custom_path: Response path where a Radio saves the text typed for its
            `custom_choice` (e.g. 'Other, specify'). Set with `custom_choice`.
        custom_choice: The choice value of a Radio that shows a text input, e.g.
            'other'. Set with `custom_path`; must be a value of its `choices` list.
        default_value: Value a String widget starts with.
        include_not_applicable: Whether a Range adds a "not applicable" checkbox.
            Blank means false.
        comments: Note about this widget, written as a comment above it in widgets.tsx.
    """

    # strict=True: see SectionDefinition.
    model_config = ConfigDict(strict=True)

    @model_validator(mode="before")
    @classmethod
    def _prepare_fields(cls, data: Any) -> Any:
        """Treat a blank/whitespace-only value as an absent key, gather the label fields, and read the values a spreadsheet may have changed (see below)."""
        if not isinstance(data, dict):
            return data
        data = collect_language_fields(
            strip_blanks(data), "label_one", WIDGET_LABEL_ONE_FIELD_PREFIX
        )
        data = collect_language_fields(data, "label", WIDGET_LABEL_FIELD_PREFIX)
        # A spreadsheet stores a value like 97 or 1.5 as a number.
        for field_name in ("custom_choice", "default_value"):
            value = data.get(field_name)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                data[field_name] = str(value)
        data = read_booleans(data, _BOOLEAN_FIELD_NAMES)
        input_type = data.get("input_type")
        if isinstance(input_type, str):
            data["input_type"] = _INPUT_TYPE_BY_LOWER_CASE.get(
                input_type.lower(), input_type
            )
        return data

    # No default: a blank value here is a genuinely missing required value. input_type
    # comes before the optional fields: their validators read it (info.data) to know
    # whether the input type uses them.
    question_name: str
    input_type: WidgetInputType
    active: bool
    section: str

    group: str | None = None
    path: str | None = None
    label: dict[str, str] = {}
    label_one: dict[str, str] = {}
    parameters: WidgetParameters = Field(default_factory=WidgetParameters)
    appearance: WidgetAppearance = Field(default_factory=WidgetAppearance)
    conditional: str | None = None
    validation: str | None = None
    choices: str | None = None
    help_popup: str | None = None
    confirm_popup: str | None = None
    input_range: str | None = None
    contains_html: bool = False
    two_columns: bool = False
    custom_path: str | None = None
    custom_choice: str | None = None
    default_value: str | None = None
    include_not_applicable: bool = False
    comments: str | None = None

    # The problems that don't reject the row (see `warnings`).
    _warnings: list[str] = PrivateAttr(default_factory=list)

    @property
    def warnings(self) -> list[str]:
        """
        The fields and parameters set on a Custom widget that it doesn't use: the
        generator ignores them, and a widget made Custom often keeps the values it had
        before, for later, so they are warnings (see
        _INPUT_TYPES_KEEPING_UNUSED_FIELDS). On another input type, they are errors.
        """
        return self._warnings

    @field_validator("parameters", mode="before")
    @classmethod
    def _parse_parameters(cls, value: Any, info: ValidationInfo) -> Any:
        """Parse the parameters value into WidgetParameters."""
        if not isinstance(value, str):
            return value
        return WidgetParameters.parse(value, info.data.get("input_type"))

    @field_validator("appearance", mode="before")
    @classmethod
    def _parse_appearance(cls, value: Any, info: ValidationInfo) -> Any:
        """Parse the appearance value into WidgetAppearance; kept as written when the input type ignores it (see WidgetAppearance.unparsed)."""
        if not isinstance(value, str):
            return value
        try:
            return WidgetAppearance.parse(value)
        except ValueError:
            if _is_ignored(info):
                return WidgetAppearance(unparsed=value.strip())
            raise

    @field_validator(
        "question_name",
        "group",
        "conditional",
        "choices",
        "help_popup",
        "confirm_popup",
        "input_range",
    )
    @classmethod
    def _name_is_valid_identifier(
        cls, value: str | None, info: ValidationInfo
    ) -> str | None:
        """Check that a name used in the TypeScript code is a valid identifier."""
        if value is not None and not _is_ignored(info):
            raise_if_check_fails(field_checks.valid_ts_identifier, value, info.data)
        return value

    @field_validator("path", "custom_path")
    @classmethod
    def _path_is_valid(cls, value: str | None, info: ValidationInfo) -> str | None:
        """Check that a non-blank `path`/`custom_path` is a response path."""
        if value is not None and not _is_ignored(info):
            raise_if_check_fails(field_checks.valid_response_path, value, info.data)
        return value

    @field_validator("validation")
    @classmethod
    def _validation_name_is_valid(
        cls, value: str | None, info: ValidationInfo
    ) -> str | None:
        """Check that a non-blank `validation` is built in, or a custom validation."""
        if value is None or value in BUILT_IN_VALIDATIONS or _is_ignored(info):
            return value
        if value.endswith("CustomValidation") and field_checks.valid_ts_identifier(
            value, {}
        ):
            return value
        raise ValueError(
            f"Must be one of {sorted(BUILT_IN_VALIDATIONS)}, or a name ending with "
            "'CustomValidation'"
        )

    # One "after" validator for every rule between fields or needing the context:
    # Pydantic stops at the first failing one, so a second would hide its problems.
    @model_validator(mode="after")
    def _widget_is_complete(self, info: ValidationInfo) -> Self:
        """
        Check the rules the input type decides (required and unused fields and
        parameters, RadioNumber range), the labels, and the names of the other tables.
        On a Custom widget, an unused field or parameter is a warning instead (see
        _INPUT_TYPES_KEEPING_UNUSED_FIELDS).
        """
        unused = [
            *self._unused_fields(),
            *self._unused_parameters(),
            *self._unused_appearance_options(),
        ]
        if self.input_type in _INPUT_TYPES_KEEPING_UNUSED_FIELDS:
            self._warnings = [f"{message}: it is ignored" for message in unused]
            unused = []
        issues = [
            *self._input_type_issues(),
            *unused,
            *self._parameters_issues(),
            *self._label_issues(info),
            *self._other_table_issues(info.context or {}),
        ]
        if issues:
            raise ValueError("; ".join(issues))
        return self

    def _uses(self, field_name: str) -> bool:
        """Whether this widget's input type uses the field (see WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD)."""
        return self.input_type in WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD[field_name]

    def _field_is_set(self, field_name: str) -> bool:
        """Whether a field is set: not blank, and true for a true/false field."""
        if field_name == "appearance":
            return (
                bool(self.appearance.names_set())
                or self.appearance.unparsed is not None
            )
        return _is_set(getattr(self, field_name))

    def _input_type_issues(self) -> list[str]:
        """Check the fields the input type requires."""
        issues = []
        if self.path is None and self.input_type not in HAND_WRITTEN_INPUT_TYPES:
            issues.append(f"path is required for input_type {self.input_type!r}")
        issues.extend(
            f"{field_name} is required for input_type {self.input_type!r}"
            for field_name in WIDGET_REQUIRED_FIELDS_BY_INPUT_TYPE.get(
                self.input_type, ()
            )
            if not self._field_is_set(field_name)
        )
        if self._uses("custom_path") and (self.custom_path is None) != (
            self.custom_choice is None
        ):
            issues.append("custom_path and custom_choice must be set together")
        return issues

    def _ignores(self, field_name: str) -> bool:
        """Whether this is a Custom widget that doesn't use the field: its value isn't checked (see _INPUT_TYPES_KEEPING_UNUSED_FIELDS)."""
        return self.input_type in _INPUT_TYPES_KEEPING_UNUSED_FIELDS and not self._uses(
            field_name
        )

    def _unused_fields(self) -> list[str]:
        """The fields set that the input type doesn't use (see WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD)."""
        return [
            f"{field_name} is not used by input_type {self.input_type!r} (only by "
            f"{sorted(input_types)})"
            for field_name, input_types in WIDGET_ALLOWED_INPUT_TYPES_BY_FIELD.items()
            if self._field_is_set(field_name) and not self._uses(field_name)
        ]

    def _unused_parameters(self) -> list[str]:
        """The parameters set that the input type doesn't use (see WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER)."""
        return [
            f"parameter {name!r} is not used by input_type {self.input_type!r} (only "
            f"by {sorted(WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER[name])})"
            for name in self.parameters.names_set()
            if self.input_type not in WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER[name]
        ]

    def _unused_appearance_options(self) -> list[str]:
        """The appearance options set that the input type doesn't use (see WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE); an input type that doesn't use the appearance field at all is reported by _unused_fields."""
        if not self._uses("appearance"):
            return []
        return [
            f"appearance {name!r} is not used by input_type {self.input_type!r} (only "
            f"by {sorted(WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE[name])})"
            for name in self.appearance.names_set()
            if self.input_type not in WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE[name]
        ]

    def _parameters_issues(self) -> list[str]:
        """Check the parameters the input type requires, and the RadioNumber range."""
        names_set = self.parameters.names_set()
        issues = [
            f"parameter {name!r} is required for input_type {self.input_type!r}"
            for name in WIDGET_REQUIRED_PARAMETERS_BY_INPUT_TYPE.get(
                self.input_type, ()
            )
            if name not in names_set
        ]
        # A response path is only known in the interview, so only two numbers are
        # compared. On a Custom widget, min and max are kept unchecked (a warning).
        minimum, maximum = self.parameters.min, self.parameters.max
        if (
            self.input_type in WIDGET_ALLOWED_INPUT_TYPES_BY_PARAMETER["min"]
            and isinstance(minimum, int)
            and isinstance(maximum, int)
        ):
            if minimum >= maximum:
                issues.append(
                    f"parameter min ({minimum}) must be less than max ({maximum})"
                )
            elif maximum - minimum + 1 > RADIO_NUMBER_MAX_CHOICES:
                issues.append(
                    f"parameters min ({minimum}) and max ({maximum}) give "
                    f"{maximum - minimum + 1} choices, more than the "
                    f"{RADIO_NUMBER_MAX_CHOICES} a RadioNumber may show"
                )
        return issues

    def _label_issues(self, info: ValidationInfo) -> list[str]:
        """Check that the label is in every survey language where needed (label_one may be in only some: see Widgets.warnings)."""
        label_is_required = (
            self.input_type in GENERATED_INPUT_TYPES
            and self.parameters.custom_labels is None
        )
        if not label_is_required and not self.label:
            return []
        # The languages are only read here, so a row without any label needs none.
        languages = context_languages(info)
        issues = []
        if label_is_required:
            issues.extend(
                f"{WIDGET_LABEL_FIELD_PREFIX}{language} is required"
                for language in languages
                if language not in self.label
            )
        elif self.label:
            issues.extend(
                f"{WIDGET_LABEL_FIELD_PREFIX}{language} is required when label is "
                "set in another language"
                for language in languages
                if language not in self.label
            )
        return issues

    def _other_table_issues(self, context: dict) -> list[str]:
        """
        Check that the section, conditional, choices, custom_choice and input_range
        name rows of the other tables, from the validation context. A field a Custom
        widget doesn't use is a warning, so its value isn't checked.
        """
        issues = []
        section_names = context.get("section_names")
        if section_names is not None and self.section not in section_names:
            issues.append(
                f"section {self.section!r} does not match any section of the "
                "Sections table"
            )
        # A name ending with 'CustomConditional' is written by hand in
        # customConditionals.tsx, so it isn't in the Conditionals table. The suffix is
        # case-sensitive, as in the code the generator writes (generate_conditional);
        # only 'CustomChoices' is read in any case there.
        conditional_names = context.get("conditional_names")
        if (
            conditional_names is not None
            and self.conditional is not None
            and not self.conditional.endswith("CustomConditional")
            and self.conditional not in conditional_names
        ):
            issues.append(
                f"conditional {self.conditional!r} does not match any "
                "conditional_name of the Conditionals table"
            )
        # Likewise, a name ending with 'CustomChoices' is in customChoices.tsx. The
        # generator reads that suffix in any case (see generate_widgets.py), so does this.
        choice_values_by_name = context.get("choice_values_by_name")
        if (
            choice_values_by_name is not None
            and self.choices is not None
            and not self._ignores("choices")
            and not self.choices.lower().endswith("customchoices")
        ):
            if self.choices not in choice_values_by_name:
                issues.append(
                    f"choices {self.choices!r} does not match any choicesName of the "
                    "Choices table"
                )
            elif (
                self.custom_choice is not None
                and not self._ignores("custom_choice")
                and self.custom_choice not in choice_values_by_name[self.choices]
            ):
                issues.append(
                    f"custom_choice {self.custom_choice!r} does not match any value "
                    f"of the {self.choices!r} choices"
                )
        input_range_names = context.get("input_range_names")
        if (
            input_range_names is not None
            and self.input_range is not None
            and not self._ignores("input_range")
            and self.input_range not in input_range_names
        ):
            issues.append(
                f"input_range {self.input_range!r} does not match any "
                "input_range_name of the InputRange table"
            )
        return issues


def _unique_question_names(
    rows: Sequence[tuple[int, WidgetDefinition]], table_name: str
) -> list[str]:
    """
    Sheet rule: a question_name is used by one row only, except a Custom or BuiltIn
    widget, which may be listed again in other sections (e.g. Evolution's
    activePersonTitle, at the top of each section about a person).

    widgetsConfigs.tsx gathers the widgets of every section in one object, keyed by
    question_name. A Custom or BuiltIn widget repeated in another section is the same
    hand-written widget each time, so it is fine. A widget the generator writes,
    repeated, would be two different widgets with one name: the last one would replace
    the other. So would a widget listed twice in the same section, or a name used by
    widgets of different input types. An inactive widget isn't in the table, so it may
    share its name (e.g. an older version of a widget, kept on purpose).
    """
    rows_by_name: dict[str, list[tuple[int, WidgetDefinition]]] = {}
    for row_number, widget in rows:
        rows_by_name.setdefault(widget.question_name, []).append((row_number, widget))
    issues = []
    for name, found in rows_by_name.items():
        if len(found) < 2:
            continue
        widgets = [widget for _, widget in found]
        sections = [widget.section for widget in widgets]
        if (
            widgets[0].input_type in HAND_WRITTEN_INPUT_TYPES
            and all(widget.input_type == widgets[0].input_type for widget in widgets)
            and len(set(sections)) == len(sections)
        ):
            continue
        issues.append(
            f"Error in {table_name} - Duplicate question_name {name!r}: found in rows "
            f"{[row_number for row_number, _ in found]}. Only a Custom or BuiltIn "
            "widget may be repeated, once per section, with the same input_type."
        )
    return issues


class Widgets(SurveyTable[WidgetDefinition]):
    """
    The whole Widgets table: a list of WidgetDefinition that has passed every check,
    the ones on each row and the ones across rows (see _collect_all_issues).

    Input: a list (or tuple/set/frozenset) of rows, each either a raw dict (e.g. every
        row of the "Widgets" sheet, as read from Excel) or an already-built
        WidgetDefinition.
    Output: a validated instance — iterable, indexable, `len()`-able, one
        WidgetDefinition per active widget in source order — if the whole table passes
        every rule; otherwise raises `pydantic.ValidationError`. Its message lists
        every row problem, repeated question_name and label in another language at
        once; `group` and `join_with` are only checked once those pass.

    An inactive widget (`active` FALSE or 0) isn't in the survey: it is left out,
    unchecked, so the scripts never see it. The rows keep the numbers they have in the
    table, inactive ones included: every message names the table's row, and
    `numbered()` gives each widget with its row number.

    An instance only exists if the table is valid, so whatever holds one doesn't need
    to check it again.
    """

    # The table's row number of each widget, in order (see numbered): the inactive
    # rows left out still count. None when built from something else than rows.
    _row_numbers: list[int] | None = PrivateAttr(default=None)
    # The (section, question_name) of the inactive widgets left out, to explain why a
    # group or join_with naming one of them is invalid.
    _inactive_keys: set[tuple[Any, Any]] = PrivateAttr(default_factory=set)
    # The sections of every row, inactive ones included, in table order (see
    # section_names). None when built from something else than rows.
    _section_names: list[str] | None = PrivateAttr(default=None)

    @model_validator(mode="wrap")
    @classmethod
    def _collect_all_issues(cls, rows: Any, handler, info: ValidationInfo) -> Any:
        # See Sections._collect_all_issues: this runs every row's checks up front and
        # raises one error listing every problem, instead of stopping at the first.
        if isinstance(rows, (list, tuple, set, frozenset)):
            rows = list(rows)
            if all(isinstance(row, (dict, WidgetDefinition)) for row in rows):
                widgets, issues = collect_table_issues(
                    rows=rows,
                    model=WidgetDefinition,
                    table_name="Widgets",
                    context=info.context,
                    is_skipped=_is_inactive_row,
                    # The rows check that no survey language is missing; this rule
                    # checks the other way, that no label is in another language
                    # (e.g. a label::fe typo), reported once for the table.
                    table_rules=[
                        _unique_question_names,
                        fields_in_survey_languages(
                            info,
                            {
                                "label": WIDGET_LABEL_FIELD_PREFIX,
                                "label_one": WIDGET_LABEL_ONE_FIELD_PREFIX,
                            },
                        ),
                    ],
                )
                if issues:
                    raise ValueError("\n".join(issues))
                table = handler(widgets)
                # Every row passed, so the widgets are the rows not skipped, in order.
                table._row_numbers = [
                    row_number
                    for row_number, row in enumerate(rows, start=2)
                    if not _is_inactive_row(row)
                ]
                table._inactive_keys = {
                    _widget_key(row) for row in rows if _is_inactive_row(row)
                }
                table._section_names = [
                    section
                    for section in dict.fromkeys(_widget_key(row)[0] for row in rows)
                    if isinstance(section, str)
                ]
                table._references_between_widgets_are_valid()
                return table
        return handler(rows)

    def numbered(self) -> list[tuple[int, WidgetDefinition]]:
        """Each widget with its row number in the table, inactive rows counted (see Widgets)."""
        row_numbers = self._row_numbers or range(2, len(self.root) + 2)
        return list(zip(row_numbers, self.root))

    def section_names(self) -> list[str]:
        """
        The sections of the table's widgets, in table order, inactive ones included: a
        section whose widgets are all inactive still has its files, regenerated empty.
        An inactive widget isn't checked, so its section may not be in the Sections
        table.
        """
        if self._section_names is None:
            return list(dict.fromkeys(widget.section for widget in self.root))
        return list(self._section_names)

    def _references_between_widgets_are_valid(self) -> None:
        """Check that every `group` and `join_with` names a fitting widget."""
        # Runs only once every row is valid and question_name is unique in each
        # section (see _collect_all_issues), so a widget is found by its section and
        # question_name.
        prefix = "Error in Widgets - "
        widgets_by_key = {_widget_key(widget): widget for widget in self.root}
        sections_by_name: dict[str, list[str]] = {}
        for widget in self.root:
            sections_by_name.setdefault(widget.question_name, []).append(widget.section)
        issues = []
        for row_number, widget in self.numbered():
            reason = self._group_issue(widget, widgets_by_key, sections_by_name)
            if reason:
                issues.append(
                    f"{prefix}Invalid group in row {row_number}: {widget.group!r} - {reason}"
                )
            reason = self._join_with_issue(widget, widgets_by_key, sections_by_name)
            if reason:
                issues.append(
                    f"{prefix}Invalid join_with in row {row_number}: "
                    f"{widget.appearance.join_with!r} - {reason}"
                )
        if issues:
            raise ValueError("\n".join(issues))

    def _group_issue(
        self,
        widget: WidgetDefinition,
        widgets_by_key: dict[tuple[str, str], WidgetDefinition],
        sections_by_name: dict[str, list[str]],
    ) -> str | None:
        """
        Check the widget's `group`: it must name an active Custom or BuiltIn widget
        (the group widget, e.g. householdMembers) of the same section. An inactive
        group isn't in the survey, so the widgets in it would never be shown.

        Returns the reason it is invalid, for the error message, or None if it is
        valid or blank.
        """
        if widget.group is None:
            return None
        if widget.group == widget.question_name:
            return "A widget cannot be its own group."
        group = widgets_by_key.get((widget.section, widget.group))
        if group is None:
            if (widget.section, widget.group) in self._inactive_keys:
                return "Must name an active widget: the widgets of an inactive group are never shown."
            if widget.group in sections_by_name:
                return (
                    f"The group is in section {sections_by_name[widget.group][0]!r}, "
                    f"not in {widget.section!r}."
                )
            return "Does not match any question_name."
        if group.input_type not in HAND_WRITTEN_INPUT_TYPES:
            return (
                f"Must name a Custom or BuiltIn widget (the group), but it is a "
                f"{group.input_type} widget."
            )
        # Each group's widgets are only listed in that group: groups that name each
        # other in a loop are never reached, so their widgets would never be shown.
        chain = [widget.question_name]
        current: WidgetDefinition | None = group
        while current is not None:
            if current.question_name in chain:
                path = " → ".join([*chain, current.question_name])
                return f"The groups form a cycle ({path}): its widgets are never shown."
            chain.append(current.question_name)
            current = (
                widgets_by_key.get((current.section, current.group))
                if current.group is not None
                else None
            )
        return None

    def _join_with_issue(
        self,
        widget: WidgetDefinition,
        widgets_by_key: dict[tuple[str, str], WidgetDefinition],
        sections_by_name: dict[str, list[str]],
    ) -> str | None:
        """
        Check the widget's `join_with`: it must name the active widget just before or
        after this one, in the same section and group.

        Returns the reason it is invalid, for the error message, or None if it is
        valid or blank.
        """
        join_with = widget.appearance.join_with
        # An input type that doesn't use join_with ignores it (a warning on a Custom
        # widget, see WidgetDefinition.warnings): what it names doesn't matter.
        if (
            join_with is None
            or widget.input_type
            not in WIDGET_ALLOWED_INPUT_TYPES_BY_APPEARANCE["join_with"]
        ):
            return None
        if join_with == widget.question_name:
            return "A widget cannot join with itself."
        other = widgets_by_key.get((widget.section, join_with))
        if other is None and (widget.section, join_with) in self._inactive_keys:
            return "Must name an active widget."
        if other is None and join_with not in sections_by_name:
            return "Does not match any question_name."
        if other is None or other.group != widget.group:
            return "Must name a widget of the same section and group."
        # The widgets as shown: the ones of this section and group, in order.
        shown = [
            row.question_name
            for row in self.root
            if (row.section, row.group) == (widget.section, widget.group)
        ]
        if abs(shown.index(join_with) - shown.index(widget.question_name)) != 1:
            return "Must name the widget just before or after this one."
        return None

    def warnings(self, languages: Sequence[str]) -> list[str]:
        """
        The problems that don't reject the table, one per row and problem: the fields
        a Custom widget doesn't use (see WidgetDefinition.warnings), then the rows with
        `label_one` set in some of the survey `languages` but not all (see
        label_one_fallback_warnings).
        """
        return [
            *(
                f"Widgets table, row {row_number}: {warning}"
                for row_number, widget in self.numbered()
                for warning in widget.warnings
            ),
            *label_one_fallback_warnings(self.numbered(), "Widgets", languages),
        ]


def _widget_key(row: Any) -> tuple[Any, Any]:
    """The (section, question_name) of a widget or of a table row, which finds a widget: a name may repeat in another section."""
    if isinstance(row, WidgetDefinition):
        return (row.section, row.question_name)
    return (row.get("section"), row.get("question_name"))
