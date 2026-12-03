# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Tests for survey_definition/field_checks.py (reusable per-field checks).
# Every check takes (value, row); these checks all ignore row, so an empty dict stands in.

from survey_definition import field_checks
from tests.parametrize_cases import cases


class TestValidTsIdentifier:
    def test_accepts_simple_name(self):
        assert field_checks.valid_ts_identifier("householdSize", {}) is True

    def test_accepts_underscore_and_dollar_prefixes(self):
        assert field_checks.valid_ts_identifier("_privateName", {}) is True
        assert field_checks.valid_ts_identifier("$specialName", {}) is True

    def test_rejects_name_starting_with_digit(self):
        assert field_checks.valid_ts_identifier("1stQuestion", {}) is False

    def test_rejects_name_with_spaces(self):
        assert field_checks.valid_ts_identifier("household size", {}) is False

    def test_rejects_name_with_dots(self):
        assert field_checks.valid_ts_identifier("household.size", {}) is False

    @cases(
        dict(id="class", name="class"),
        dict(id="delete", name="delete"),
        dict(id="interface", name="interface"),
        dict(id="await", name="await"),
    )
    def test_rejects_a_reserved_word(self, name):
        assert field_checks.valid_ts_identifier(name, {}) is False

    def test_accepts_a_name_that_contains_a_reserved_word(self):
        assert field_checks.valid_ts_identifier("className", {}) is True


class TestValidPathChars:
    def test_accepts_simple_path(self):
        assert field_checks.valid_path_chars("household.size", {}) is True

    def test_accepts_curly_brace_tokens(self):
        # Widgets.path uses `{token}` placeholders (see generate_widgets.py::generate_path);
        # the `${token}` expansion syntax is specific to the Conditionals table's path field.
        assert (
            field_checks.valid_path_chars("household.persons.{personId}.age", {})
            is True
        )

    def test_rejects_spaces(self):
        assert field_checks.valid_path_chars("household size", {}) is False

    def test_rejects_disallowed_characters(self):
        assert field_checks.valid_path_chars("household/size", {}) is False
        assert field_checks.valid_path_chars("household-size", {}) is False


class TestValidResponsePath:
    @cases(
        dict(id="one key", path="age"),
        dict(id="two keys", path="household.size"),
        dict(id="placeholder", path="household.persons.{_activePersonId}.age"),
        dict(id="placeholder holding a path", path="trips.{_activeTrip.uuid}.mode"),
    )
    def test_accepts_a_response_path(self, path):
        assert field_checks.valid_response_path(path, {}) is True

    @cases(
        dict(id="empty", path=""),
        dict(id="empty key", path="household..size"),
        dict(id="trailing dot", path="household."),
        dict(id="empty placeholder", path="household.{}.size"),
        dict(id="nested braces", path="household.{{_activePersonId}}"),
        dict(id="placeholder inside a key", path="household.persons{_activePersonId}"),
        dict(id="conditional expansion token", path="${relativePath}.age"),
        dict(id="space", path="household size"),
    )
    def test_rejects_an_invalid_response_path(self, path):
        assert field_checks.valid_response_path(path, {}) is False


class TestValidExpansionTokenPath:
    @cases(
        dict(id="no token", path="household.size"),
        *(
            dict(id=token, path=f"{token}.segments.0.mode")
            for token in field_checks.EXPANSION_TOKENS
        ),
        dict(id="placeholder after a token", path="${currentPerson}.{_activeTripId}"),
    )
    def test_accepts_a_path(self, path):
        assert field_checks.valid_expansion_token_path(path, {}) is True

    @cases(
        dict(id="unknown token", path="${currentJourny}.mode"),
        dict(id="unknown name", path="household.${foo}.size"),
        dict(id="empty token", path="${}.size"),
        dict(id="unclosed token", path="${currentTrip.mode"),
        dict(id="unclosed at the end", path="household.${size"),
        dict(id="two tokens", path="${relativePath}.${currentPerson}.age"),
        dict(id="token after a key", path="household.${currentTrip}.mode"),
        dict(id="token at the end", path="household.${currentTrip}"),
        dict(id="token alone", path="${currentTrip}"),
        dict(id="no dot after the token", path="${currentTrip}mode"),
        dict(id="invalid path after the token", path="${currentTrip}.mode-1"),
    )
    def test_rejects_an_invalid_path(self, path):
        assert field_checks.valid_expansion_token_path(path, {}) is False


class TestNonBlank:
    def test_accepts_non_empty_string(self):
        assert field_checks.non_blank("hello", {}) is True

    def test_accepts_non_string_values(self):
        assert field_checks.non_blank(0, {}) is True
        assert field_checks.non_blank(False, {}) is True

    def test_rejects_empty_string(self):
        assert field_checks.non_blank("", {}) is False

    def test_rejects_whitespace_only_string(self):
        assert field_checks.non_blank("   ", {}) is False


class TestEndsWithUnderscore:
    def test_accepts_value_ending_with_underscore(self):
        assert field_checks.ends_with_underscore("h_", {}) is True

    def test_rejects_value_not_ending_with_underscore(self):
        assert field_checks.ends_with_underscore("h", {}) is False

    def test_rejects_underscore_in_the_middle_only(self):
        assert field_checks.ends_with_underscore("h_m", {}) is False


class TestValidGeneratedConditionalName:
    @cases(
        dict(id="ends with Conditional", name="hasHouseholdSize1Conditional"),
        dict(id="without the Conditional suffix", name="householdHasCars"),
    )
    def test_accepts_generated_conditional_name(self, name):
        assert field_checks.valid_generated_conditional_name(name, {}) is True

    def test_rejects_custom_conditional_name(self):
        assert (
            field_checks.valid_generated_conditional_name(
                "isCompleteCustomConditional", {}
            )
            is False
        )


class TestNotReservedInConditionalsFile:
    def test_accepts_camel_case_name(self):
        assert (
            field_checks.not_reserved_in_conditionals_file("householdHasCars", {})
            is True
        )

    @cases(
        dict(id="imported function", name="checkConditionals"),
        dict(id="imported type", name="WidgetConditional"),
        dict(id="imported namespace", name="odSurveyHelpers"),
    )
    def test_rejects_reserved_name(self, name):
        assert field_checks.not_reserved_in_conditionals_file(name, {}) is False
