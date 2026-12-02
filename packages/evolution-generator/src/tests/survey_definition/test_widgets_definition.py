# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Tests for survey_definition/widgets_definition.py: WidgetDefinition, its parsed
# parameters and appearance, and the Widgets class that holds a checked sheet
# (constructing Widgets runs the per-row rules, then the rules across rows: unique
# question_name, labels only in the survey languages, group and join_with).

import pytest  # pyright: ignore[reportMissingImports]
from pydantic import ValidationError

from survey_definition.widgets_definition import (
    RADIO_NUMBER_MAX_CHOICES,
    WIDGET_INPUT_TYPES,
    WidgetAppearance,
    WidgetDefinition,
    WidgetParameters,
    Widgets,
)
from tests.parametrize_cases import cases

# The validation context SurveyDefinition passes, for a survey in French and English
# with these sections, conditionals, choices and input ranges.
CONTEXT = {
    "languages": ("fr", "en"),
    "section_names": {"home", "household"},
    "conditional_names": {"isAdultConditional"},
    "choice_values_by_name": {
        "yesNo": ["yes", "no"],
        "schoolType": ["school", "97", "other"],
    },
    "input_range_names": {"confidenceSlider"},
}

# What each input type needs besides the columns of _row, to be a valid row.
_EXTRA_BY_INPUT_TYPE: dict[str, dict] = {
    "Radio": {"choices": "yesNo"},
    "Select": {"choices": "yesNo"},
    "Checkbox": {"choices": "yesNo"},
    "Range": {"input_range": "confidenceSlider"},
    "RadioNumber": {"parameters": "min=0\nmax=5"},
    "BuiltIn": {"parameters": "builtInFunction={{getHomeWidget}}"},
}


def _row(input_type: str = "String", **extra) -> dict:
    """One valid Widgets row of `input_type`, keyed by its source (Excel) column names."""
    return {
        "question_name": "homeName",
        "input_type": input_type,
        "active": True,
        "section": "home",
        "path": "home.name",
        "label::fr": "Nom",
        "label::en": "Name",
        **_EXTRA_BY_INPUT_TYPE.get(input_type, {}),
        **extra,
    }


def _widgets(rows, context=CONTEXT) -> Widgets:
    """Build a Widgets table, as SurveyDefinition would."""
    return Widgets.model_validate(rows, context=context)


def _definition(row: dict, context=CONTEXT) -> WidgetDefinition:
    return WidgetDefinition.model_validate(row, context=context)


def _issues(rows: list, context=CONTEXT) -> list[str]:
    """Validate `rows` as a Widgets sheet, expecting it to fail; return each issue reported."""
    with pytest.raises(ValidationError) as error:
        _widgets(rows, context)
    assert error.value.error_count() == 1
    return str(error.value.errors()[0]["ctx"]["error"]).split("\n")


def _row_issue(row: dict, context=CONTEXT) -> str:
    """The single issue reported for a sheet of the one `row`."""
    issues = _issues([row], context)
    assert len(issues) == 1
    return issues[0]


class TestWidgetDefinition:
    @pytest.mark.parametrize("input_type", WIDGET_INPUT_TYPES)
    def test_accepts_a_valid_row_of_each_input_type(self, input_type):
        assert _definition(_row(input_type)).input_type == input_type

    def test_reads_the_fields_and_defaults(self):
        widget = _definition(_row())
        assert widget.question_name == "homeName"
        assert widget.label == {"fr": "Nom", "en": "Name"}
        assert widget.label_one == {}
        assert widget.group is None
        assert widget.parameters == WidgetParameters()
        assert widget.appearance == WidgetAppearance()
        assert widget.contains_html is False
        assert widget.two_columns is False
        assert widget.include_not_applicable is False

    def test_treats_blank_values_as_absent(self):
        widget = _definition(_row(group="  ", conditional="", comments=None))
        assert widget.group is None
        assert widget.conditional is None
        assert widget.comments is None

    def test_reports_the_missing_required_fields(self):
        assert _row_issue({"label::fr": "Nom", "label::en": "Name"}) == (
            "Error in Widgets - Required field is missing in row 2. Missing fields: "
            "['question_name', 'input_type', 'active', 'section']"
        )

    def test_reports_an_unknown_input_type(self):
        assert _row_issue(_row(input_type="Slider")).startswith(
            "Error in Widgets - Invalid input_type in row 2: 'Slider' - Input should be "
            "'Custom', 'BuiltIn', 'Radio'"
        )

    @cases(
        dict(id="active as text", field_name="active", value="yes"),
        dict(id="active as a number other than 0 and 1", field_name="active", value=2),
        dict(id="active as French text", field_name="active", value="VRAI"),
        dict(id="contains_html as text", field_name="contains_html", value="oui"),
        dict(id="question_name as a number", field_name="question_name", value=12),
    )
    def test_reports_a_value_of_the_wrong_type(self, field_name, value):
        assert _row_issue(_row(**{field_name: value})).startswith(
            f"Error in Widgets - Invalid {field_name} in row 2: {value!r} - "
        )

    @cases(
        dict(id="active 1", field_name="active", value=1, expected=True),
        dict(id="active 0", field_name="active", value=0, expected=False),
        dict(id="contains_html 1", field_name="contains_html", value=1, expected=True),
        dict(id="two_columns 0", field_name="two_columns", value=0, expected=False),
        dict(
            id="include_not_applicable 0",
            field_name="include_not_applicable",
            value=0,
            expected=False,
        ),
    )
    def test_reads_1_and_0_as_true_and_false(self, field_name, value, expected):
        # A spreadsheet sometimes turns TRUE/FALSE into 1/0, e.g. LibreOffice.
        assert getattr(_definition(_row(**{field_name: value})), field_name) is expected

    @cases(
        dict(id="active True", field_name="active", value="True", expected=True),
        dict(id="active the text 1", field_name="active", value="1", expected=True),
        dict(
            id="contains_html TRUE",
            field_name="contains_html",
            value="TRUE",
            expected=True,
        ),
        dict(
            id="two_columns false",
            field_name="two_columns",
            value="false",
            expected=False,
        ),
        dict(
            id="include_not_applicable FALSE",
            field_name="include_not_applicable",
            value=" FALSE ",
            expected=False,
        ),
    )
    def test_reads_true_and_false_written_as_text(self, field_name, value, expected):
        assert getattr(_definition(_row(**{field_name: value})), field_name) is expected

    @cases(
        dict(id="Builtin", written="Builtin", expected="BuiltIn"),
        dict(id="radio", written="radio", expected="Radio"),
        dict(id="RADIONUMBER", written="RADIONUMBER", expected="RadioNumber"),
    )
    def test_reads_the_input_type_in_any_case(self, written, expected):
        row = _row(expected)
        row["input_type"] = written
        assert _definition(row).input_type == expected

    @cases(
        dict(
            id="question_name with a space",
            field_name="question_name",
            value="home name",
        ),
        dict(
            id="question_name with a digit first",
            field_name="question_name",
            value="1stName",
        ),
        dict(id="group with a dash", field_name="group", value="household-members"),
        dict(id="choices with a dot", field_name="choices", value="yes.no"),
        dict(id="help_popup with a space", field_name="help_popup", value="help popup"),
        dict(
            id="confirm_popup with a dash",
            field_name="confirm_popup",
            value="confirm-popup",
        ),
        dict(
            id="input_range with a digit first",
            field_name="input_range",
            value="1slider",
        ),
        dict(
            id="conditional with a dash",
            field_name="conditional",
            value="is-adultConditional",
        ),
    )
    def test_reports_a_name_that_is_not_a_typescript_identifier(
        self, field_name, value
    ):
        # On a row whose input type uses the column: an ignored one isn't checked.
        input_type = {
            "choices": "Radio",
            "confirm_popup": "NextButton",
            "input_range": "Range",
        }.get(field_name, "String")
        assert _row_issue(_row(input_type, **{field_name: value})).startswith(
            f"Error in Widgets - Invalid {field_name} in row 2: {value!r} - Must be a "
            "valid TypeScript identifier"
        )

    @cases(
        dict(id="one key", path="age"),
        dict(id="placeholder", path="household.persons.{_activePersonId}.age"),
        dict(
            id="two placeholders",
            path="household.persons.{_activePersonId}.journeys.{_activeJourneyId}.personDidTrips",
        ),
        dict(id="placeholder holding a path", path="trips.{_activeTrip.uuid}.mode"),
    )
    def test_accepts_a_response_path(self, path):
        assert _definition(_row(path=path)).path == path

    @cases(
        dict(
            id="empty key",
            input_type="String",
            field_name="path",
            path="home..name",
            extra={},
        ),
        dict(
            id="leading dot",
            input_type="String",
            field_name="path",
            path=".home",
            extra={},
        ),
        dict(
            id="trailing dot",
            input_type="String",
            field_name="path",
            path="home.",
            extra={},
        ),
        dict(
            id="space",
            input_type="String",
            field_name="path",
            path="home name",
            extra={},
        ),
        dict(
            id="empty placeholder",
            input_type="String",
            field_name="path",
            path="home.{}.name",
            extra={},
        ),
        dict(
            id="unclosed placeholder",
            input_type="String",
            field_name="path",
            path="home.{_activeId.name",
            extra={},
        ),
        dict(
            id="conditional expansion token",
            input_type="String",
            field_name="path",
            path="${relativePath}.age",
            extra={},
        ),
        dict(
            id="custom_path with a slash",
            input_type="Radio",
            field_name="custom_path",
            path="home/other",
            extra={"custom_choice": "yes"},
        ),
    )
    def test_reports_an_invalid_response_path(
        self, input_type, field_name, path, extra
    ):
        assert _row_issue(_row(input_type, **{field_name: path}, **extra)).startswith(
            f"Error in Widgets - Invalid {field_name} in row 2: {path!r} - Must be a "
            "response path"
        )

    @cases(
        dict(id="built in", validation="requiredValidation"),
        dict(id="built in for a household", validation="householdSizeValidation"),
        dict(id="re-exported built in", validation="carNumberValidation"),
        dict(id="custom", validation="homeNameCustomValidation"),
    )
    def test_accepts_a_built_in_or_custom_validation(self, validation):
        assert _definition(_row(validation=validation)).validation == validation

    @cases(
        dict(id="neither built in nor custom", validation="homeNameValidation"),
        dict(id="custom with a space", validation="home nameCustomValidation"),
    )
    def test_reports_an_unknown_validation(self, validation):
        assert _row_issue(_row(validation=validation)).startswith(
            f"Error in Widgets - Invalid validation in row 2: {validation!r} - Must be "
            "one of ["
        )

    def test_accepts_a_conditional_without_the_conditional_suffix(self):
        # Whether the suffix is required is still open (chairemobilite/evolution#2157).
        context = {**CONTEXT, "conditional_names": {"householdHasCars"}}
        widget = _definition(_row(conditional="householdHasCars"), context)
        assert widget.conditional == "householdHasCars"


class TestInputTypeRules:
    @cases(
        dict(id="Custom", input_type="Custom"),
        dict(id="BuiltIn", input_type="BuiltIn"),
    )
    def test_accepts_a_hand_written_widget_without_path_or_label(self, input_type):
        row = _row(input_type)
        for column in ("path", "label::fr", "label::en"):
            row.pop(column)
        widget = _definition(row)
        assert widget.path is None
        assert widget.label == {}

    @cases(
        dict(id="String without path", input_type="String", missing_field="path"),
        dict(
            id="NextButton without path", input_type="NextButton", missing_field="path"
        ),
        dict(id="Radio without choices", input_type="Radio", missing_field="choices"),
        dict(id="Select without choices", input_type="Select", missing_field="choices"),
        dict(
            id="Checkbox without choices",
            input_type="Checkbox",
            missing_field="choices",
        ),
        dict(
            id="Range without input_range",
            input_type="Range",
            missing_field="input_range",
        ),
    )
    def test_reports_a_field_the_input_type_requires(self, input_type, missing_field):
        row = _row(input_type)
        row.pop(missing_field)
        assert _row_issue(row) == (
            f"Error in Widgets - Invalid row 2: {missing_field} is required for "
            f"input_type {input_type!r}"
        )

    @cases(
        dict(
            id="choices on InfoText",
            input_type="InfoText",
            field_name="choices",
            value="yesNo",
        ),
        dict(
            id="choices on String",
            input_type="String",
            field_name="choices",
            value="yesNo",
        ),
        dict(
            id="input_range on Radio",
            input_type="Radio",
            field_name="input_range",
            value="confidenceSlider",
        ),
        dict(
            id="confirm_popup on Radio",
            input_type="Radio",
            field_name="confirm_popup",
            value="confirmPopup",
        ),
        dict(
            id="help_popup on NextButton",
            input_type="NextButton",
            field_name="help_popup",
            value="helpPopup",
        ),
        dict(
            id="help_popup on InfoText",
            input_type="InfoText",
            field_name="help_popup",
            value="helpPopup",
        ),
        dict(
            id="validation on NextButton",
            input_type="NextButton",
            field_name="validation",
            value="emailValidation",
        ),
        dict(
            id="default_value on Number",
            input_type="Number",
            field_name="default_value",
            value="5",
        ),
        dict(
            id="include_not_applicable on Radio",
            input_type="Radio",
            field_name="include_not_applicable",
            value=True,
        ),
        dict(
            id="two_columns on InfoText",
            input_type="InfoText",
            field_name="two_columns",
            value=True,
        ),
        dict(
            id="appearance on BuiltIn",
            input_type="BuiltIn",
            field_name="appearance",
            value="align=center",
        ),
    )
    def test_reports_a_field_the_input_type_does_not_use(
        self, input_type, field_name, value
    ):
        # The generator would silently drop it (only a Custom widget keeps it, see
        # TestWarnings).
        assert _row_issue(_row(input_type, **{field_name: value})).startswith(
            f"Error in Widgets - Invalid row 2: {field_name} is not used by input_type "
            f"{input_type!r} (only by ["
        )

    @cases(
        dict(
            id="documented Custom",
            input_type="Custom",
            fields={"choices": "yesNo", "conditional": "isAdultConditional"},
        ),
        dict(
            id="RadioNumber additional choices",
            input_type="RadioNumber",
            fields={"choices": "yesNo"},
        ),
        dict(
            id="String default value",
            input_type="String",
            fields={"default_value": "Canada", "help_popup": "helpPopup"},
        ),
        dict(
            id="Range not applicable",
            input_type="Range",
            fields={"include_not_applicable": True},
        ),
        dict(
            id="NextButton confirm popup",
            input_type="NextButton",
            fields={"confirm_popup": "confirmPopup"},
        ),
        dict(
            id="Radio custom choice",
            input_type="Radio",
            fields={"custom_path": "otherName", "custom_choice": "yes"},
        ),
    )
    def test_accepts_the_fields_the_input_type_uses(self, input_type, fields):
        _definition(_row(input_type, **fields))

    @pytest.mark.parametrize(
        "input_type", sorted(set(WIDGET_INPUT_TYPES) - {"Custom", "BuiltIn"})
    )
    def test_accepts_align_on_every_generated_input_type(self, input_type):
        widget = _definition(_row(input_type, appearance="align=center"))
        assert widget.appearance.align == "center"

    @cases(
        dict(id="InfoText", input_type="InfoText"),
        dict(id="NextButton", input_type="NextButton"),
    )
    def test_reports_join_with_on_a_widget_that_is_not_a_question(self, input_type):
        assert _row_issue(
            _row(input_type, appearance="align=center join_with=${homeCity}")
        ).startswith(
            f"Error in Widgets - Invalid row 2: appearance 'join_with' is not used by "
            f"input_type {input_type!r} (only by ["
        )

    def test_does_not_count_a_false_flag_as_set(self):
        widget = _definition(
            _row("InfoText", two_columns=False, include_not_applicable=False)
        )
        assert widget.two_columns is False

    @cases(
        dict(id="custom_path alone", fields={"custom_path": "otherName"}),
        dict(id="custom_choice alone", fields={"custom_choice": "yes"}),
    )
    def test_reports_custom_path_and_custom_choice_set_apart(self, fields):
        assert _row_issue(_row("Radio", **fields)) == (
            "Error in Widgets - Invalid row 2: custom_path and custom_choice must be "
            "set together"
        )

    @cases(
        dict(
            id="custom_choice",
            input_type="Radio",
            field_name="custom_choice",
            extra={
                "choices": "schoolType",
                "custom_path": "otherSchool",
                "custom_choice": 97,
            },
        ),
        dict(
            id="default_value",
            input_type="String",
            field_name="default_value",
            extra={"default_value": 1.5},
        ),
        dict(
            id="comments",
            input_type="String",
            field_name="comments",
            extra={"comments": 12},
        ),
    )
    def test_reads_a_number_as_text(self, input_type, field_name, extra):
        value = getattr(_definition(_row(input_type, **extra)), field_name)
        assert value == str(extra[field_name])


class TestLabels:
    @cases(
        dict(id="String label", input_type="String"),
        dict(id="InfoText text", input_type="InfoText"),
        dict(id="NextButton label", input_type="NextButton"),
    )
    def test_reports_a_missing_label(self, input_type):
        row = _row(input_type)
        row.pop("label::en")
        assert (
            _row_issue(row) == "Error in Widgets - Invalid row 2: label::en is required"
        )

    def test_does_not_require_a_label_with_custom_labels(self):
        row = _row(parameters="customLabels={{homeNameCustomLabels}}")
        row.pop("label::fr")
        row.pop("label::en")
        assert _definition(row).parameters.custom_labels == "homeNameCustomLabels"

    def test_reports_a_custom_widget_label_missing_a_language(self):
        row = _row("Custom")
        row.pop("label::en")
        assert _row_issue(row) == (
            "Error in Widgets - Invalid row 2: label::en is required when label is set "
            "in another language"
        )

    def test_label_one_can_be_set_in_only_some_survey_languages(self):
        """E.g. the French text is the same for one or many: label is used instead."""
        widget = _definition(_row(**{"label_one::fr": "Ton nom"}))
        assert widget.label_one == {"fr": "Ton nom"}

    def test_warns_about_a_label_one_missing_a_language(self):
        widgets = _widgets([_row(**{"label_one::fr": "Ton nom"})])
        assert widgets.warnings(CONTEXT["languages"]) == [
            "Widgets table, row 2: label_one is not set in ['label_one::en'], so "
            "label is used instead for one."
        ]

    def test_has_no_label_one_warning_when_in_every_survey_language(self):
        widgets = _widgets(
            [_row(**{"label_one::fr": "Ton nom", "label_one::en": "Your name"})]
        )
        assert widgets.warnings(CONTEXT["languages"]) == []

    def test_reads_label_one_in_every_language(self):
        widget = _definition(
            _row(**{"label_one::fr": "Ton nom", "label_one::en": "Your name"})
        )
        assert widget.label_one == {"fr": "Ton nom", "en": "Your name"}

    def test_reports_a_label_in_another_language(self):
        assert _issues([_row(**{"label::es": "Nombre"})]) == [
            "Error in Widgets - Unexpected fields: ['label::es']. The survey "
            "languages are ['fr', 'en']."
        ]

    def test_needs_the_survey_languages_in_its_context(self):
        with pytest.raises(RuntimeError, match="survey languages are missing"):
            Widgets([_row()])

    def test_needs_no_language_for_a_widget_without_label(self):
        row = _row("Custom")
        row.pop("label::fr")
        row.pop("label::en")
        assert len(Widgets([row])) == 1


class TestWidgetParameters:
    @cases(
        dict(id="new lines", text="min=1\nmax=6\noverMaxAllowed"),
        dict(id="semicolons", text="min=1;max=6;overMaxAllowed"),
        dict(id="spaces", text="min=1 max=6 overMaxAllowed"),
        dict(id="mixed and padded", text="  min=1;\n max=6 ;overMaxAllowed\n"),
    )
    def test_parses_parameters_with_any_separator(self, text):
        assert WidgetParameters.parse(text) == WidgetParameters(
            min=1, max=6, over_max_allowed=True
        )

    @cases(
        dict(
            id="customLabels",
            text="customLabels={{personCustomLabels}}",
            expected=WidgetParameters(custom_labels="personCustomLabels"),
        ),
        dict(
            id="builtInFunction",
            text="builtInFunction={{getWidget}}",
            expected=WidgetParameters(built_in_function="getWidget"),
        ),
        dict(
            id="min as a path",
            text="min=household.size max=-1",
            expected=WidgetParameters(min="household.size", max=-1),
        ),
        dict(
            id="built in formatter",
            text="formatter=canadianPostalCodeFormatter",
            expected=WidgetParameters(formatter="canadianPostalCodeFormatter"),
        ),
        dict(
            id="custom formatter",
            text="formatter=codeCustomFormatter",
            expected=WidgetParameters(formatter="codeCustomFormatter"),
        ),
        dict(
            id="suffixLabel",
            text="suffixLabel=home:home.size.valueSuffix",
            expected=WidgetParameters(suffix_label="home:home.size.valueSuffix"),
        ),
    )
    def test_parses_each_parameter(self, text, expected):
        assert WidgetParameters.parse(text) == expected

    def test_parses_parameter_names_in_any_case(self):
        parameters = WidgetParameters.parse(
            "Min=0\nMAX=4\nOverMaxAllowed\ncustomlabels={{householdSizeCustomLabels}}"
        )
        assert parameters == WidgetParameters(
            min=0,
            max=4,
            over_max_allowed=True,
            custom_labels="householdSizeCustomLabels",
        )
        assert parameters.names_set() == [
            "customLabels",
            "min",
            "max",
            "overMaxAllowed",
        ]

    @cases(
        dict(
            id="unknown",
            text="minimum=1",
            expected_issue="unknown parameter 'minimum', expected one of [",
        ),
        dict(
            id="repeated in another case",
            text="min=1 MIN=2",
            expected_issue="parameter 'min' is set more than once",
        ),
        dict(
            id="repeated",
            text="min=1 min=2",
            expected_issue="parameter 'min' is set more than once",
        ),
        dict(
            id="no value",
            text="min",
            expected_issue="parameter 'min' needs a value, e.g. min=...",
        ),
        dict(
            id="empty value",
            text="min=",
            expected_issue="parameter 'min' needs a value",
        ),
        dict(
            id="flag with a value",
            text="overMaxAllowed=true",
            expected_issue="overMaxAllowed takes no value",
        ),
        dict(
            id="customLabels without braces",
            text="customLabels=someLabels",
            expected_issue="customLabels must be written customLabels={{someName}}",
        ),
        dict(
            id="builtInFunction with a space",
            text="builtInFunction={{get widget}}",
            expected_issue="builtInFunction must be written",
        ),
        dict(
            id="max as a decimal",
            text="max=1.5",
            expected_issue="max must be a whole number or a response path without placeholders, "
            "e.g. household.size, got '1.5'",
        ),
        dict(
            id="max with a conditional token",
            text="max=${currentPerson}.travelToWorkDays",
            expected_issue="max must be a whole number or a response path without placeholders",
        ),
        dict(
            id="max with a placeholder",
            text="max=household.persons.{_activePersonId}.travelToWorkDays",
            expected_issue="max must be a whole number or a response path without placeholders",
        ),
        dict(
            id="unknown formatter",
            text="formatter=upperCase",
            expected_issue="formatter 'upperCase' must be one of [",
        ),
        dict(
            id="suffixLabel without namespace",
            text="suffixLabel=valueSuffix",
            expected_issue="suffixLabel must be written suffixLabel=namespace:key",
        ),
        dict(
            id="suffixLabel with a quote",
            text="suffixLabel=home:a'b",
            expected_issue="suffixLabel must be written suffixLabel=namespace:key",
        ),
        dict(
            id="suffixLabel with a backslash",
            text="suffixLabel=home:a\\b",
            expected_issue="suffixLabel must be written suffixLabel=namespace:key",
        ),
    )
    def test_reports_an_invalid_parameter(self, text, expected_issue):
        with pytest.raises(ValueError) as error:
            WidgetParameters.parse(text)
        assert expected_issue in str(error.value)

    def test_reports_every_invalid_parameter_at_once(self):
        with pytest.raises(ValueError) as error:
            WidgetParameters.parse("minimum=1 max=a.")
        assert str(error.value).count(";") == 1

    def test_reports_invalid_parameters_on_the_row(self):
        assert _row_issue(_row(parameters="formatter=upperCase")).startswith(
            "Error in Widgets - Invalid parameters in row 2: 'formatter=upperCase' - "
            "formatter 'upperCase' must be one of"
        )

    def test_lists_the_parameters_set_by_their_written_names(self):
        parameters = WidgetParameters.parse("min=0 max=5 overMaxAllowed")
        assert parameters.names_set() == ["min", "max", "overMaxAllowed"]

    @cases(
        dict(id="min on String", input_type="String", parameters="min=0", name="min"),
        dict(
            id="formatter on Number",
            input_type="Number",
            parameters="formatter=canadianPostalCodeFormatter",
            name="formatter",
        ),
        dict(
            id="suffixLabel on Radio",
            input_type="Radio",
            parameters="suffixLabel=home:suffix",
            name="suffixLabel",
        ),
        dict(
            id="builtInFunction on String",
            input_type="String",
            parameters="builtInFunction={{getWidget}}",
            name="builtInFunction",
        ),
    )
    def test_reports_a_parameter_the_input_type_does_not_use(
        self, input_type, parameters, name
    ):
        assert _row_issue(_row(input_type, parameters=parameters)).startswith(
            f"Error in Widgets - Invalid row 2: parameter {name!r} is not used by "
            f"input_type {input_type!r} (only by ["
        )

    @cases(
        dict(
            id="RadioNumber without min",
            input_type="RadioNumber",
            parameters="max=5",
            missing=["min"],
        ),
        dict(
            id="RadioNumber without min and max",
            input_type="RadioNumber",
            parameters=None,
            missing=["min", "max"],
        ),
    )
    def test_reports_a_parameter_the_input_type_requires(
        self, input_type, parameters, missing
    ):
        assert _row_issue(_row(input_type, parameters=parameters)) == (
            "Error in Widgets - Invalid row 2: "
            + "; ".join(
                f"parameter {name!r} is required for input_type {input_type!r}"
                for name in missing
            )
        )

    @cases(
        dict(id="from zero", parameters="min=0 max=5"),
        dict(
            id="as many choices as allowed",
            parameters=f"min=1 max={RADIO_NUMBER_MAX_CHOICES}",
        ),
        dict(id="max as a path", parameters="min=1 max=household.size"),
        dict(id="min as a path is not compared", parameters="min=household.size max=1"),
    )
    def test_accepts_a_radio_number_range(self, parameters):
        _definition(_row("RadioNumber", parameters=parameters))

    @cases(
        dict(
            id="min equal to max",
            parameters="min=5 max=5",
            expected_issue="parameter min (5) must be less than max (5)",
        ),
        dict(
            id="min above max",
            parameters="min=6 max=1",
            expected_issue="parameter min (6) must be less than max (1)",
        ),
        dict(
            id="too many choices",
            parameters=f"min=0 max={RADIO_NUMBER_MAX_CHOICES}",
            expected_issue=f"parameters min (0) and max ({RADIO_NUMBER_MAX_CHOICES}) give "
            f"{RADIO_NUMBER_MAX_CHOICES + 1} choices, more than the "
            f"{RADIO_NUMBER_MAX_CHOICES} a RadioNumber may show",
        ),
    )
    def test_reports_an_invalid_radio_number_range(self, parameters, expected_issue):
        assert _row_issue(_row("RadioNumber", parameters=parameters)) == (
            f"Error in Widgets - Invalid row 2: {expected_issue}"
        )

    def test_accepts_a_built_in_widget_without_built_in_function(self):
        # The generator doesn't write BuiltIn widgets yet, only a placeholder comment.
        widget = _definition(_row("BuiltIn", parameters=None))
        assert widget.parameters.built_in_function is None


class TestWidgetAppearance:
    def test_parses_join_with(self):
        assert WidgetAppearance.parse("join_with=${contactEmail}").join_with == (
            "contactEmail"
        )

    @cases(
        dict(id="left", text="align=left", expected="left"),
        dict(id="center", text="align=center", expected="center"),
        dict(id="right", text="align=right", expected="right"),
        dict(id="any case", text="align=Center", expected="center"),
    )
    def test_parses_align(self, text, expected):
        assert WidgetAppearance.parse(text).align == expected

    def test_parses_several_options(self):
        appearance = WidgetAppearance.parse("align=right;join_with=${contactEmail}")
        assert (appearance.join_with, appearance.align) == ("contactEmail", "right")
        assert appearance.names_set() == ["join_with", "align"]

    @cases(
        dict(
            id="unknown",
            text="joinWith=${contactEmail}",
            expected_issue="unknown appearance 'joinWith', expected one of ['join_with', 'align']",
        ),
        dict(
            id="unknown align",
            text="align=justify",
            expected_issue="align must be one of ['left', 'center', 'right'], got 'justify'",
        ),
        dict(
            id="align without value",
            text="align",
            expected_issue="align must be one of ['left', 'center', 'right'], got None",
        ),
        dict(
            id="align repeated",
            text="align=left align=right",
            expected_issue="align is set more than once",
        ),
        dict(
            id="without ${}",
            text="join_with=contactEmail",
            expected_issue="join_with must be written join_with=${questionName}, got 'contactEmail'",
        ),
        dict(
            id="not a valid question name",
            text="join_with=${contact-email}",
            expected_issue="join_with must be written join_with=${questionName}, got '${contact-email}'",
        ),
        dict(
            id="no value",
            text="join_with",
            expected_issue="join_with must be written join_with=${questionName}, got None",
        ),
        dict(
            id="repeated",
            text="join_with=${a} join_with=${b}",
            expected_issue="join_with is set more than once",
        ),
    )
    def test_reports_an_invalid_appearance(self, text, expected_issue):
        with pytest.raises(ValueError) as error:
            WidgetAppearance.parse(text)
        assert str(error.value) == expected_issue


class TestNamesOfOtherTables:
    @cases(
        dict(id="conditional", fields={"conditional": "isAdultConditional"}),
        dict(id="custom conditional", fields={"conditional": "isKidCustomConditional"}),
        dict(id="custom choices", fields={"choices": "homeCustomChoices"}),
        # The generator reads the suffix in any case (see generate_widgets.py).
        dict(
            id="custom choices in another case", fields={"choices": "homeCustomchoices"}
        ),
        dict(
            id="custom_choice of the list",
            fields={
                "choices": "schoolType",
                "custom_path": "otherSchool",
                "custom_choice": "other",
            },
        ),
        dict(
            id="custom_choice of custom choices",
            fields={
                "choices": "homeCustomChoices",
                "custom_path": "otherSchool",
                "custom_choice": "other",
            },
        ),
    )
    def test_accepts_names_of_the_other_tables(self, fields):
        _definition(_row("Radio", **fields))

    @cases(
        dict(
            id="section",
            input_type="String",
            fields={"section": "work"},
            expected_issue="section 'work' does not match any section of the Sections table",
        ),
        dict(
            id="conditional",
            input_type="String",
            fields={"conditional": "isKidConditional"},
            expected_issue="conditional 'isKidConditional' does not match any conditional_name of the Conditionals table",
        ),
        dict(
            id="choices",
            input_type="Radio",
            fields={"choices": "noYes"},
            expected_issue="choices 'noYes' does not match any choicesName of the Choices table",
        ),
        dict(
            id="custom_choice",
            input_type="Radio",
            fields={
                "choices": "schoolType",
                "custom_path": "otherSchool",
                "custom_choice": "others",
            },
            expected_issue="custom_choice 'others' does not match any value of the 'schoolType' choices",
        ),
        dict(
            id="input_range",
            input_type="Range",
            fields={"input_range": "ageSlider"},
            expected_issue="input_range 'ageSlider' does not match any input_range_name of the InputRange table",
        ),
    )
    def test_reports_a_name_missing_from_its_table(
        self, input_type, fields, expected_issue
    ):
        assert _row_issue(_row(input_type, **fields)) == (
            f"Error in Widgets - Invalid row 2: {expected_issue}"
        )

    def test_does_not_check_the_names_missing_from_the_context(self):
        row = _row(
            "Radio",
            section="work",
            conditional="isKidConditional",
            choices="noYes",
            custom_path="otherName",
            custom_choice="others",
        )
        assert _definition(row, context={"languages": ("fr", "en")}).section == "work"

    def test_reports_every_problem_of_a_row_at_once(self):
        row = _row("Radio", section="work", choices=None, custom_choice="other")
        row.pop("label::en")
        assert _row_issue(row) == (
            "Error in Widgets - Invalid row 2: choices is required for input_type "
            "'Radio'; custom_path and custom_choice must be set together; label::en "
            "is required; section 'work' does not match any section of the Sections "
            "table"
        )


def _person_row(question_name: str, input_type: str = "String", **extra) -> dict:
    """A widget of the householdMembers group, in the household section."""
    return _row(
        input_type,
        question_name=question_name,
        section="household",
        group="householdMembers",
        path=question_name,
        **extra,
    )


_GROUP_ROW = _row("Custom", question_name="householdMembers", section="household")


class TestWidgets:
    def test_holds_the_rows_in_source_order(self):
        widgets = _widgets([_row(), _row(question_name="homeCity")])
        assert [widget.question_name for widget in widgets] == ["homeName", "homeCity"]
        assert len(widgets) == 2
        assert widgets[1].question_name == "homeCity"

    def test_keeps_an_already_built_row(self):
        widget = _definition(_row())
        assert _widgets([widget])[0] is widget

    @cases(
        dict(
            id="generated widget in two sections",
            rows=[_row(), _row(section="household")],
            expected_row_numbers=[2, 3],
        ),
        dict(
            id="Custom widget twice in a section",
            rows=[_row("Custom"), _row("Custom")],
            expected_row_numbers=[2, 3],
        ),
        dict(
            id="different input types",
            rows=[_row("BuiltIn"), _row("Custom", section="household")],
            expected_row_numbers=[2, 3],
        ),
    )
    def test_reports_a_repeated_question_name(self, rows, expected_row_numbers):
        # widgetsConfigs.tsx gathers the widgets of every section in one object.
        assert _issues(rows) == [
            "Error in Widgets - Duplicate question_name 'homeName': found in rows "
            f"{expected_row_numbers}. Only a Custom or BuiltIn widget may be repeated, "
            "once per section, with the same input_type."
        ]

    @cases(
        dict(id="Custom", input_type="Custom"),
        dict(id="BuiltIn", input_type="BuiltIn"),
    )
    def test_accepts_a_hand_written_widget_repeated_in_other_sections(self, input_type):
        widgets = _widgets([_row(input_type), _row(input_type, section="household")])
        assert [widget.section for widget in widgets] == ["home", "household"]

    def test_reports_the_problems_of_every_row_at_once(self):
        assert _issues(
            [_row(active="yes"), _row("Radio", question_name="homeCity", choices=None)]
        ) == [
            "Error in Widgets - Invalid active in row 2: 'yes' - Input should be a valid boolean",
            "Error in Widgets - Invalid row 3: choices is required for input_type 'Radio'",
        ]

    def test_accepts_a_widget_in_a_built_in_group(self):
        # Evolution provides group widgets too, e.g. groupPersonTrips.
        group = _row("BuiltIn", question_name="householdMembers", section="household")
        widgets = _widgets([group, _person_row("personAge", "Number")])
        assert widgets[1].group == "householdMembers"

    def test_accepts_a_widget_in_a_group(self):
        widgets = _widgets([_GROUP_ROW, _person_row("personAge", "Number")])
        assert widgets[1].group == "householdMembers"

    @cases(
        dict(
            id="no such widget",
            rows=[_person_row("personAge")],
            expected_issue="'householdMembers' - Does not match any question_name.",
        ),
        dict(
            id="its own group",
            rows=[
                _row(
                    "Custom",
                    question_name="householdMembers",
                    section="household",
                    group="householdMembers",
                )
            ],
            expected_issue="'householdMembers' - A widget cannot be its own group.",
        ),
        dict(
            id="not a Custom or BuiltIn widget",
            rows=[
                _row(
                    "InfoText",
                    question_name="householdMembers",
                    section="household",
                ),
                _person_row("personAge"),
            ],
            expected_issue="'householdMembers' - Must name a Custom or BuiltIn widget (the group), but it is a InfoText widget.",
        ),
        dict(
            id="another section",
            rows=[
                _row("Custom", question_name="householdMembers", section="home"),
                _person_row("personAge"),
            ],
            expected_issue="'householdMembers' - The group is in section 'home', not in 'household'.",
        ),
        dict(
            id="inactive group",
            rows=[
                _row(
                    "Custom",
                    question_name="householdMembers",
                    section="household",
                    active=False,
                ),
                _person_row("personAge"),
            ],
            expected_issue="'householdMembers' - Must name an active widget: the widgets of an inactive group are never shown.",
        ),
    )
    def test_reports_an_invalid_group(self, rows, expected_issue):
        row_number = len(rows) + 1
        assert _issues(rows) == [
            f"Error in Widgets - Invalid group in row {row_number}: {expected_issue}"
        ]

    def test_lists_the_fields_the_table_does_not_read_with_an_invalid_group(self):
        # The rows are valid, so the group is checked once the table is built: its
        # error still lists the fields the table doesn't read (see
        # SurveyTable._raise_issues).
        assert _issues([_row("Custom", group="missing", custom_paht="x")]) == [
            "Error in Widgets - Invalid group in row 2: 'missing' - Does not match any question_name.",
            "Widgets table has fields it doesn't read, so they are ignored: "
            "'custom_paht' (did you mean 'custom_path'?)",
        ]

    @cases(
        dict(
            id="two groups naming each other",
            rows=[
                _row(
                    "Custom",
                    question_name="groupA",
                    section="household",
                    group="groupB",
                ),
                _row(
                    "Custom",
                    question_name="groupB",
                    section="household",
                    group="groupA",
                ),
            ],
            expected_issues=[
                "Error in Widgets - Invalid group in row 2: 'groupB' - The groups form a cycle (groupA → groupB → groupA): its widgets are never shown.",
                "Error in Widgets - Invalid group in row 3: 'groupA' - The groups form a cycle (groupB → groupA → groupB): its widgets are never shown.",
            ],
        ),
        dict(
            id="a widget in a cycle of groups",
            rows=[
                _row(
                    "Custom",
                    question_name="groupA",
                    section="household",
                    group="groupB",
                ),
                _row(
                    "Custom",
                    question_name="groupB",
                    section="household",
                    group="groupA",
                ),
                _row(question_name="personAge", section="household", group="groupA"),
            ],
            expected_issues=[
                "Error in Widgets - Invalid group in row 2: 'groupB' - The groups form a cycle (groupA → groupB → groupA): its widgets are never shown.",
                "Error in Widgets - Invalid group in row 3: 'groupA' - The groups form a cycle (groupB → groupA → groupB): its widgets are never shown.",
                "Error in Widgets - Invalid group in row 4: 'groupA' - The groups form a cycle (personAge → groupA → groupB → groupA): its widgets are never shown.",
            ],
        ),
    )
    def test_reports_groups_that_form_a_cycle(self, rows, expected_issues):
        assert _issues(rows) == expected_issues

    def test_accepts_a_group_in_another_group(self):
        # e.g. the trips of a person: a group nested in another one.
        widgets = _widgets(
            [
                _GROUP_ROW,
                _row(
                    "Custom",
                    question_name="personTrips",
                    section="household",
                    group="householdMembers",
                ),
                _row(
                    question_name="tripMode", section="household", group="personTrips"
                ),
            ]
        )
        assert widgets[2].group == "personTrips"

    def test_accepts_join_with_the_next_or_previous_widget(self):
        _widgets(
            [
                _row(question_name="contactEmail"),
                _row(
                    question_name="phoneNumber", appearance="join_with=${contactEmail}"
                ),
                _row(question_name="homeCity", appearance="join_with=${phoneNumber}"),
            ]
        )

    def test_skips_inactive_widgets_between_joined_widgets(self):
        _widgets(
            [
                _row(question_name="contactEmail"),
                _row(question_name="contactFax", active=False),
                _row(
                    question_name="phoneNumber", appearance="join_with=${contactEmail}"
                ),
            ]
        )

    def test_does_not_check_join_with_of_an_inactive_widget(self):
        _widgets([_row(active=False, appearance="join_with=${nowhere}")])

    @cases(
        dict(
            id="itself",
            rows=[_row(appearance="join_with=${homeName}")],
            expected_issue="'homeName' - A widget cannot join with itself.",
        ),
        dict(
            id="no such widget",
            rows=[_row(appearance="join_with=${homeCity}")],
            expected_issue="'homeCity' - Does not match any question_name.",
        ),
        dict(
            id="another section",
            rows=[
                _row(question_name="homeCity", section="household"),
                _row(appearance="join_with=${homeCity}"),
            ],
            expected_issue="'homeCity' - Must name a widget of the same section and group.",
        ),
        dict(
            id="inactive widget",
            rows=[
                _row(question_name="homeCity", active=False),
                _row(appearance="join_with=${homeCity}"),
            ],
            expected_issue="'homeCity' - Must name an active widget.",
        ),
        dict(
            id="not a neighbour",
            rows=[
                _row(question_name="homeCity"),
                _row(question_name="homeRegion"),
                _row(appearance="join_with=${homeCity}"),
            ],
            expected_issue="'homeCity' - Must name the widget just before or after this one.",
        ),
    )
    def test_reports_an_invalid_join_with(self, rows, expected_issue):
        row_number = len(rows) + 1
        assert _issues(rows) == [
            f"Error in Widgets - Invalid join_with in row {row_number}: {expected_issue}"
        ]

    def test_checks_groups_only_once_the_rows_are_valid(self):
        # The row's group, householdMembers, doesn't exist either: no widget is named
        # so. But only the row's own problem is reported, as group and join_with are
        # only checked once every row is valid.
        assert _issues([_person_row("personAge", active="yes")]) == [
            "Error in Widgets - Invalid active in row 2: 'yes' - Input should be a valid boolean"
        ]


class TestInactiveWidgets:
    """An inactive widget isn't in the survey: it is left out of the table, unchecked, and the other rows keep their sheet row numbers."""

    @cases(
        dict(id="active FALSE", active=False),
        dict(id="active 0", active=0),
        dict(id="active False as text", active="False"),
    )
    def test_leaves_out_an_inactive_row_unchecked(self, active):
        broken = {
            "active": active,
            "input_type": "Slider",
            "path": 5,
            "section": "work",
        }
        widgets = _widgets([broken, _row(question_name="homeCity")])
        assert [widget.question_name for widget in widgets] == ["homeCity"]
        assert widgets.warnings(CONTEXT["languages"]) == []

    def test_keeps_the_table_row_numbers(self):
        widgets = _widgets(
            [
                _row(question_name="homeName"),
                _row(question_name="homeOld", active=False),
                _row(question_name="homeCity"),
            ]
        )
        assert [
            (row_number, widget.question_name)
            for row_number, widget in widgets.numbered()
        ] == [(2, "homeName"), (4, "homeCity")]

    def test_reports_a_row_problem_with_its_table_row_number(self):
        # The inactive widget is row 2, so the invalid one is row 3, not the first.
        assert _issues(
            [_row(question_name="homeOld", active=False), _row(active="yes")]
        ) == [
            "Error in Widgets - Invalid active in row 3: 'yes' - Input should be a valid boolean"
        ]

    def test_reports_a_repeated_question_name_with_its_table_row_numbers(self):
        assert _issues(
            [_row(), _row(question_name="homeOld", active=False), _row()]
        ) == [
            "Error in Widgets - Duplicate question_name 'homeName': found in rows "
            "[2, 4]. Only a Custom or BuiltIn widget may be repeated, once per "
            "section, with the same input_type."
        ]

    def test_reports_a_group_problem_with_its_table_row_number(self):
        assert _issues(
            [
                _row(question_name="homeOld", active=False),
                _person_row("personAge"),
            ]
        ) == [
            "Error in Widgets - Invalid group in row 3: 'householdMembers' - Does "
            "not match any question_name."
        ]

    def test_reports_a_warning_with_its_table_row_number(self):
        widgets = _widgets(
            [
                _row(question_name="homeOld", active=False),
                _row("Custom", validation="mapCustomValidation"),
            ]
        )
        assert [
            warning.split(":")[0] for warning in widgets.warnings(CONTEXT["languages"])
        ] == ["Widgets table, row 3"]

    @cases(
        dict(id="same section", section="home"),
        dict(id="another section", section="household"),
    )
    def test_accepts_an_inactive_widget_with_the_name_of_an_active_one(self, section):
        # e.g. an older version of the widget, kept on purpose.
        widgets = _widgets([_row(active=False, section=section), _row()])
        assert [(row_number, w.active) for row_number, w in widgets.numbered()] == [
            (3, True)
        ]

    def test_lists_the_sections_of_every_row_inactive_ones_included(self):
        # A section whose widgets are all inactive still has its files, empty.
        widgets = _widgets(
            [
                _row(question_name="homeName"),
                _row(question_name="oldEnd", section="end", active=False),
                _row(question_name="homeCity"),
            ]
        )
        assert widgets.section_names() == ["home", "end"]

    def test_references_the_active_widget_of_a_repeated_name(self):
        old_group = _row(
            "InfoText",
            question_name="householdMembers",
            section="household",
            active=False,
        )
        widgets = _widgets([old_group, _GROUP_ROW, _person_row("personAge", "Number")])
        assert widgets[1].group == "householdMembers"


class TestWarnings:
    """A Custom widget keeps the columns it doesn't use, with a warning (often the values it had before being made Custom)."""

    @cases(
        dict(
            id="validation", columns={"validation": "homeInTerritoryCustomValidation"}
        ),
        dict(id="help_popup", columns={"help_popup": "homeHelpPopup"}),
        dict(id="two_columns", columns={"two_columns": True}),
        dict(id="parameter", columns={"parameters": "min=0\nmax=4\noverMaxAllowed"}),
    )
    def test_warns_about_a_field_a_custom_widget_does_not_use(self, columns):
        widgets = _widgets([_row("Custom", **columns)])
        assert widgets[0].warnings != []
        assert all(
            warning.endswith("): it is ignored") for warning in widgets[0].warnings
        )
        assert widgets.warnings(CONTEXT["languages"]) == [
            f"Widgets table, row 2: {warning}" for warning in widgets[0].warnings
        ]

    @cases(
        dict(
            id="validation",
            columns={"validation": "homeInTerritoryValidation"},
        ),
        dict(id="help_popup", columns={"help_popup": "help popup"}),
        dict(
            id="custom_path and custom_choice",
            columns={"custom_path": "home/other", "custom_choice": "nope"},
        ),
        dict(
            id="parameters",
            columns={"parameters": "min=0\nmax=${currentPerson}.travelToWorkDays"},
        ),
        dict(id="appearance", columns={"appearance": "joinWith=homeCity"}),
        dict(
            id="flag parameter with a value",
            columns={"parameters": "overMaxAllowed=yes"},
        ),
        dict(id="input_range", columns={"input_range": "ageSlider"}),
    )
    def test_does_not_check_a_field_a_custom_widget_does_not_use(self, columns):
        # Its value, kept for later, may not be valid anymore: only the warning.
        widget = _definition(_row("Custom", **columns))
        assert widget.warnings != []

    def test_keeps_an_ignored_appearance_as_written(self):
        # Kept apart from join_with, which only holds a widget name.
        widget = _definition(_row("Custom", appearance="joinWith=homeCity"))
        assert widget.appearance == WidgetAppearance(unparsed="joinWith=homeCity")

    def test_does_not_compare_the_min_and_max_of_a_custom_widget(self):
        # Kept for later, unchecked: min above max is only a warning there.
        widget = _definition(_row("Custom", parameters="min=6 max=1"))
        assert len(widget.warnings) == 2

    def test_keeps_an_ignored_flag_parameter_set(self):
        # A flag (a true/false parameter) is set, whatever the value written.
        widget = _definition(_row("Custom", parameters="overMaxAllowed=yes"))
        assert widget.parameters.over_max_allowed is True

    def test_does_not_check_join_with_of_a_custom_widget(self):
        widgets = _widgets([_row("Custom", appearance="join_with=${nowhere}")])
        assert widgets[0].warnings[0].startswith("appearance is not used")

    def test_has_no_warnings_when_every_field_is_used(self):
        rows = [_row(), _row("Radio", question_name="homeCity")]
        assert _widgets(rows).warnings(CONTEXT["languages"]) == []

    def test_lists_the_warnings_of_every_row(self):
        widgets = _widgets(
            [
                _row("Custom", validation="mapCustomValidation"),
                _row(question_name="homeCity"),
                _row("Custom", question_name="homeMap", help_popup="mapHelpPopup"),
            ]
        )
        assert [
            warning.split(":")[0] for warning in widgets.warnings(CONTEXT["languages"])
        ] == [
            "Widgets table, row 2",
            "Widgets table, row 4",
        ]

    def test_lists_the_fields_the_table_does_not_read_first(self):
        # See SurveyTable.warnings: the warnings every table may have come first.
        widgets = _widgets(
            [_row("Custom", validation="mapCustomValidation", custom_paht="")]
        )
        assert [
            warning.split(":")[0] for warning in widgets.warnings(CONTEXT["languages"])
        ] == [
            "Widgets table has fields it doesn't read, so they are ignored",
            "Widgets table, row 2",
        ]

    def test_reports_the_fields_a_built_in_widget_does_not_use(self):
        # Only a Custom widget keeps them (see _INPUT_TYPES_KEEPING_UNUSED_FIELDS).
        assert _row_issue(_row("BuiltIn", validation="emailValidation")).startswith(
            "Error in Widgets - Invalid row 2: validation is not used by input_type "
            "'BuiltIn'"
        )
