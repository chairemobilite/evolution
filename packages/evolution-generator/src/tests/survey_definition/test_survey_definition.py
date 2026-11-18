# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Tests for survey_definition/survey_definition.py: the SurveyDefinition bundle.

import pytest  # pyright: ignore[reportMissingImports]
from pydantic import ValidationError

from survey_definition.labels_definition import Labels
from survey_definition.sections_definition import SectionDefinition, Sections
from survey_definition.survey_definition import SurveyDefinition
from tests.parametrize_cases import cases

# A row of the Validations table, in French.
_VALIDATION_ROW = {
    "validation_name": "between7And18Validation",
    "error_name": "tooLow",
    "comparison_operator": "<",
    "value": 7,
    "error_message::fr": "Trop bas",
}


class TestSurveyDefinition:
    def test_survey_definition_defaults_to_empty_lists(self):
        survey_definition = SurveyDefinition(languages=("fr", "en"))
        assert len(survey_definition.sections) == 0
        assert len(survey_definition.labels) == 0
        assert len(survey_definition.choices) == 0
        assert len(survey_definition.validations) == 0

    def test_survey_definition_builds_validations_from_source_rows(self):
        survey_definition = SurveyDefinition(
            languages=["fr"], validations=[_VALIDATION_ROW]
        )
        assert [v.error_name for v in survey_definition.validations] == ["tooLow"]

    def test_survey_definition_holds_parsed_rows(self):
        survey_definition = SurveyDefinition(
            languages=("fr", "en"),
            sections=[
                SectionDefinition(section="home", in_nav=False, abbreviation="HM_")
            ],
        )
        assert len(survey_definition.sections) == 1

    def test_survey_definition_builds_sections_from_source_rows(self):
        survey_definition = SurveyDefinition(
            languages=("fr", "en"),
            sections=[{"section": "home", "in_nav": False, "abbreviation": "HM_"}],
        )
        assert [s.section for s in survey_definition.sections] == ["home"]

    def test_survey_definition_rejects_sections_with_problems(self):
        # A SurveyDefinition can't be built around a sheet that has duplicates.
        row = {"section": "home", "in_nav": False, "abbreviation": "HM_"}
        with pytest.raises(ValidationError, match="Duplicate section 'home'"):
            SurveyDefinition(languages=("fr", "en"), sections=[row, row])

    def test_survey_definition_builds_labels_from_source_rows(self):
        survey_definition = SurveyDefinition(
            languages=("fr", "en"),
            labels=[
                {
                    "namespace": "home",
                    "key": "welcome",
                    "label::fr": "Bienvenue",
                    "label::en": "Welcome",
                }
            ],
        )
        assert [label.key for label in survey_definition.labels] == ["welcome"]


class TestSurveyDefinitionLanguages:
    def _section(self, **extra) -> dict:
        return {
            "section": "home",
            "in_nav": True,
            "abbreviation": "HM_",
            "title_fr": "Accueil",
            "title_en": "Home",
            **extra,
        }

    def _issues(self, **fields) -> list[str]:
        """Build a SurveyDefinition from `fields`, expecting it to fail; return each issue reported, field by field."""
        with pytest.raises(ValidationError) as error:
            SurveyDefinition(**fields)
        return [
            issue
            for field_error in error.value.errors()
            for issue in str(field_error["ctx"]["error"]).split("\n")
        ]

    def test_requires_the_languages(self):
        with pytest.raises(ValidationError) as error:
            SurveyDefinition()
        assert error.value.errors()[0]["loc"] == ("languages",)
        assert error.value.errors()[0]["type"] == "missing"

    def test_accepts_other_languages_and_regions(self):
        survey_definition = SurveyDefinition(languages=["es", "en-CA"])
        assert survey_definition.languages == ("es", "en-CA")

    def test_reports_no_language(self):
        assert self._issues(languages=[]) == [
            "At least one survey language is required."
        ]

    def test_reports_invalid_language_codes(self):
        assert self._issues(languages=["fr", "English", "EN"]) == [
            "Invalid survey languages ['English', 'EN']: each must be a language "
            "code like 'fr' or 'en-CA'."
        ]

    def test_reports_a_language_code_with_a_trailing_newline(self):
        assert self._issues(languages=["fr\n"]) == [
            "Invalid survey languages ['fr\\n']: each must be a language "
            "code like 'fr' or 'en-CA'."
        ]

    def test_reports_repeated_languages(self):
        assert self._issues(languages=["fr", "en", "fr"]) == [
            "Repeated survey languages: ['fr']"
        ]

    def test_passes_the_survey_languages_to_the_sections(self):
        """The Sections rule (a title in every language) checks the survey's languages."""
        assert self._issues(languages=["fr", "es"], sections=[self._section()]) == [
            "Error in Sections - Invalid row 2: title_es is required when in_nav is true"
        ]

    def test_accepts_titles_in_the_survey_languages_only(self):
        survey_definition = SurveyDefinition(
            languages=["fr"], sections=[self._section(title_en=None)]
        )
        assert survey_definition.sections[0].title == {"fr": "Accueil"}

    def test_reports_a_title_in_a_language_that_is_not_a_survey_language(self):
        assert self._issues(languages=["fr"], sections=[self._section()]) == [
            "Error in Sections - Unexpected columns: ['title_en']. "
            "The survey languages are ['fr']."
        ]

    def test_reports_invalid_languages_with_the_other_sections_problems(self):
        """Invalid languages don't hide the sections' other problems, nor add a title error per language."""
        assert self._issues(
            languages=["French"], sections=[self._section(abbreviation="HM")]
        ) == [
            "Invalid survey languages ['French']: each must be a language code "
            "like 'fr' or 'en-CA'.",
            "Error in Sections - Invalid abbreviation in row 2: 'HM' - Must end with "
            "an underscore ('_'), e.g. 'h_'.",
        ]

    def test_reports_every_table_s_problems_together(self):
        """A missing title (a rule needing the languages) comes with the other tables' errors."""
        issues = self._issues(
            languages=["fr", "en"],
            sections=[self._section(title_en=None)],
            conditionals=[{"conditional_name": "cond1"}],
        )
        assert len(issues) == 2
        assert issues[0].startswith(
            "Error in Conditionals - Required field is missing in row 2."
        )
        assert issues[1] == (
            "Error in Sections - Invalid row 2: title_en is required when in_nav is true"
        )

    def test_passes_the_survey_languages_to_the_labels(self):
        """The Labels rule (a label in every language) checks the survey's languages."""
        label = {"namespace": "home", "key": "welcome", "label::fr": "Bienvenue"}
        assert self._issues(languages=["fr", "es"], labels=[label]) == [
            "Error in Labels - Invalid row 2: label::es is required"
        ]
        survey_definition = SurveyDefinition(languages=["fr"], labels=[label])
        assert survey_definition.labels[0].label == {"fr": "Bienvenue"}

    def test_passes_the_survey_languages_to_the_choices(self):
        """The Choices rule (a label in every language) checks the survey's languages."""
        choice = {"choicesName": "yesNo", "value": "yes", "label::fr": "Oui"}
        assert self._issues(languages=["fr", "es"], choices=[choice]) == [
            "Error in Choices - Invalid row 2: label::es is required"
        ]
        survey_definition = SurveyDefinition(languages=["fr"], choices=[choice])
        assert survey_definition.choices[0].label == {"fr": "Oui"}

    def test_passes_the_conditional_names_to_the_sections(self):
        """A section conditional must name a conditional of the Conditionals table."""
        conditional = {
            "conditional_name": "isAdultConditional",
            "path": "person.age",
            "comparison_operator": ">=",
            "value": 18,
        }
        section = self._section()
        survey_definition = SurveyDefinition(
            languages=["fr", "en"],
            conditionals=[conditional],
            sections=[{**section, "enable_conditional": "isAdultConditional"}],
        )
        assert survey_definition.sections[0].enable_conditional == "isAdultConditional"
        assert self._issues(
            languages=["fr", "en"],
            sections=[{**section, "completion_conditional": "isKidConditional"}],
        ) == [
            "Error in Sections - Invalid completion_conditional in row 2: "
            "'isKidConditional' - Must be a conditional_name of the Conditionals "
            "table, or end with 'CustomConditional'."
        ]

    def test_reports_section_conditionals_without_a_conditionals_table(self):
        """A missing Conditionals sheet is an empty table: each section conditional it should define is reported."""
        section = self._section(
            enable_conditional="isAdultConditional",
            completion_conditional="isDoneConditional",
        )
        assert self._issues(languages=["fr", "en"], sections=[section]) == [
            "Error in Sections - Invalid enable_conditional in row 2: "
            "'isAdultConditional' - Must be a conditional_name of the Conditionals "
            "table, or end with 'CustomConditional'.",
            "Error in Sections - Invalid completion_conditional in row 2: "
            "'isDoneConditional' - Must be a conditional_name of the Conditionals "
            "table, or end with 'CustomConditional'.",
        ]

    def test_does_not_check_section_conditionals_against_invalid_conditionals(self):
        """An invalid Conditionals table is reported on its own, not again by each section."""
        with pytest.raises(ValidationError) as error:
            SurveyDefinition(
                languages=["fr", "en"],
                conditionals=[{"conditional_name": "isAdultConditional"}],
                sections=[self._section(enable_conditional="isAdultConditional")],
            )
        assert [e["loc"] for e in error.value.errors()] == [("conditionals",)]

    def test_passes_the_conditional_names_to_the_choices(self):
        """A choice conditional must name a conditional of the Conditionals table."""
        conditional = {
            "conditional_name": "isAdultConditional",
            "path": "person.age",
            "comparison_operator": ">=",
            "value": 18,
        }
        choice = {"choicesName": "yesNo", "value": "yes", "label::fr": "Oui"}
        survey_definition = SurveyDefinition(
            languages=["fr"],
            conditionals=[conditional],
            choices=[{**choice, "conditional": "isAdultConditional"}],
        )
        assert survey_definition.choices[0].conditional == "isAdultConditional"
        assert self._issues(
            languages=["fr"],
            conditionals=[conditional],
            choices=[{**choice, "conditional": "isKidConditional"}],
        ) == [
            "Error in Choices - Invalid row 2: conditional 'isKidConditional' does "
            "not match any conditional_name of the Conditionals table"
        ]

    def test_does_not_check_choice_conditionals_against_invalid_conditionals(self):
        """An invalid Conditionals table is reported on its own, not again by each choice."""
        choice = {
            "choicesName": "yesNo",
            "value": "yes",
            "label::fr": "Oui",
            "conditional": "isAdultConditional",
        }
        with pytest.raises(ValidationError) as error:
            SurveyDefinition(
                languages=["fr"],
                conditionals=[{"conditional_name": "isAdultConditional"}],
                choices=[choice],
            )
        assert [e["loc"] for e in error.value.errors()] == [("conditionals",)]

    def test_keeps_an_already_built_table_as_is(self):
        """Its rows were checked when it was built, with the context it was built with."""
        sections = Sections.model_validate(
            [self._section()], context={"languages": ("fr", "en")}
        )
        survey_definition = SurveyDefinition(languages=["fr"], sections=sections)
        assert survey_definition.sections is sections

    def test_passes_the_names_of_the_other_tables_to_the_widgets(self):
        """A widget's section, conditional, choices and input range must be in their tables."""
        widget = {
            "question_name": "personSchoolType",
            "input_type": "Radio",
            "active": True,
            "section": "home",
            "path": "schoolType",
            "label::fr": "École",
            "conditional": "isAdultConditional",
            "choices": "schoolType",
            "custom_path": "schoolTypeOther",
            "custom_choice": "other",
        }
        tables = {
            "sections": [{"section": "home", "in_nav": False, "abbreviation": "HM_"}],
            "conditionals": [
                {
                    "conditional_name": "isAdultConditional",
                    "path": "person.age",
                    "comparison_operator": ">=",
                    "value": 18,
                }
            ],
            "choices": [
                {"choicesName": "schoolType", "value": "other", "label::fr": "Autre"}
            ],
        }
        survey_definition = SurveyDefinition(
            languages=["fr"], widgets=[widget], **tables
        )
        assert survey_definition.widgets[0].custom_choice == "other"
        assert self._issues(
            languages=["fr"],
            widgets=[
                {
                    **widget,
                    "section": "work",
                    "conditional": "isKidConditional",
                    "custom_choice": "others",
                }
            ],
            **tables,
        ) == [
            "Error in Widgets - Invalid row 2: section 'work' does not match any section "
            "of the Sections table; conditional 'isKidConditional' does not match any "
            "conditional_name of the Conditionals table; custom_choice 'others' does not "
            "match any value of the 'schoolType' choices"
        ]

    def test_passes_the_survey_languages_to_the_validations(self):
        assert self._issues(languages=["fr", "en"], validations=[_VALIDATION_ROW]) == [
            "Error in Validations - Invalid row 2: error_message::en is required"
        ]

    @cases(
        dict(id="in the Validations table", validation="between7And18Validation"),
        dict(id="built in", validation="ageValidation"),
        dict(id="custom", validation="ageCustomValidation"),
    )
    def test_accepts_a_widget_validation_of_the_validations_table(self, validation):
        survey_definition = SurveyDefinition(
            languages=["fr"],
            sections=[{"section": "home", "in_nav": False, "abbreviation": "HM_"}],
            validations=[_VALIDATION_ROW],
            widgets=[self._number_widget(validation=validation)],
        )
        assert survey_definition.widgets[0].validation == validation

    def test_passes_the_validation_names_to_the_widgets(self):
        assert self._issues(
            languages=["fr"],
            sections=[{"section": "home", "in_nav": False, "abbreviation": "HM_"}],
            validations=[_VALIDATION_ROW],
            widgets=[self._number_widget(validation="between7And19Validation")],
        ) == [
            "Error in Widgets - Invalid row 2: validation 'between7And19Validation' "
            "is not built in (['accessCodeValidation', 'ageValidation', "
            "'bicycleNumberValidation', 'carNumberValidation', 'emailValidation', "
            "'householdSizeValidation', 'inputRangeValidation', 'optionalValidation', "
            "'phoneValidation', 'postalCodeValidation', 'requiredValidation', "
            "'twoWheelNumberValidation']), does not end with 'CustomValidation', and "
            "does not match any validation_name of the Validations table"
        ]

    def test_does_not_check_widget_validations_against_invalid_validations(self):
        """An invalid Validations table is reported on its own, not again by each widget."""
        with pytest.raises(ValidationError) as error:
            SurveyDefinition(
                languages=["fr"],
                sections=[{"section": "home", "in_nav": False, "abbreviation": "HM_"}],
                validations=[{**_VALIDATION_ROW, "value": "seven"}],
                widgets=[self._number_widget(validation="between7And18Validation")],
            )
        assert [e["loc"] for e in error.value.errors()] == [("validations",)]

    def _number_widget(self, **columns) -> dict:
        return {
            "question_name": "personAge",
            "input_type": "Number",
            "active": True,
            "section": "home",
            "path": "age",
            "label::fr": "Âge",
            **columns,
        }

    def test_does_not_check_widget_names_against_invalid_tables(self):
        """An invalid table is reported on its own, not again by each widget."""
        widget = {
            "question_name": "homeName",
            "input_type": "Radio",
            "active": True,
            "section": "home",
            "path": "home.name",
            "label::fr": "Nom",
            "choices": "yesNo",
        }
        with pytest.raises(ValidationError) as error:
            SurveyDefinition(
                languages=["fr"],
                sections=[{"section": "home"}],
                choices=[{"choicesName": "yesNo"}],
                widgets=[widget],
            )
        assert [e["loc"] for e in error.value.errors()] == [("sections",), ("choices",)]


class TestSurveyDefinitionWarnings:
    _SECTION = {"section": "home", "in_nav": False, "abbreviation": "HM_"}

    def _widget(self, **columns) -> dict:
        return {
            "question_name": "homeIntro",
            "input_type": "InfoText",
            "active": True,
            "section": "home",
            "path": "home.intro",
            "label::fr": "Bienvenue",
            **columns,
        }

    def test_has_no_warnings_without_any(self):
        survey_definition = SurveyDefinition(
            languages=["fr"], sections=[self._SECTION], widgets=[self._widget()]
        )
        assert survey_definition.warnings() == []

    def test_lists_the_warnings_of_the_widgets(self):
        survey_definition = SurveyDefinition(
            languages=["fr"],
            sections=[self._SECTION],
            widgets=[
                self._widget(input_type="Custom", validation="homeCustomValidation")
            ],
        )
        assert survey_definition.warnings() == survey_definition.widgets.warnings()
        assert len(survey_definition.warnings()) == 1

    def test_lists_the_warnings_of_every_table_in_declaration_order(self, monkeypatch):
        # A table that overrides SurveyTable.warnings is collected without any change
        # to SurveyDefinition.
        monkeypatch.setattr(Labels, "warnings", lambda self: ["Labels warning"])
        monkeypatch.setattr(Sections, "warnings", lambda self: ["Sections warning"])
        survey_definition = SurveyDefinition(
            languages=["fr"],
            sections=[self._SECTION],
            widgets=[
                self._widget(input_type="Custom", validation="homeCustomValidation")
            ],
        )
        assert survey_definition.warnings() == [
            "Sections warning",
            "Labels warning",
            *survey_definition.widgets.warnings(),
        ]

    def test_warns_about_a_validation_no_widget_uses(self):
        survey_definition = SurveyDefinition(
            languages=["fr"],
            sections=[self._SECTION],
            validations=[
                _VALIDATION_ROW,
                {
                    **_VALIDATION_ROW,
                    "error_name": "tooHigh",
                    "comparison_operator": ">",
                },
            ],
            widgets=[self._widget()],
        )
        # One warning for the validation, not one per row.
        assert survey_definition.warnings() == [
            "Validations sheet: validation_name 'between7And18Validation' is not used "
            "by any active widget"
        ]

    @cases(
        dict(id="an active widget", active=True, input_type="Number", warnings=0),
        dict(
            id="only an inactive widget", active=False, input_type="Number", warnings=1
        ),
        # The Custom widget's own warning, and the unused validation's.
        dict(id="only a Custom widget", active=True, input_type="Custom", warnings=2),
    )
    def test_counts_a_validation_as_used_by(self, active, input_type, warnings):
        survey_definition = SurveyDefinition(
            languages=["fr"],
            sections=[self._SECTION],
            validations=[_VALIDATION_ROW],
            widgets=[
                self._widget(
                    input_type=input_type,
                    active=active,
                    validation="between7And18Validation",
                )
            ],
        )
        assert len(survey_definition.warnings()) == warnings
