# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Tests for survey_definition/survey_table.py: the base class of every table.

from typing import Any, Self

import pytest  # pyright: ignore[reportMissingImports]
from pydantic import BaseModel, Field, ValidationError, ValidationInfo, model_validator

from survey_definition.row_checks import collect_language_fields
from survey_definition.survey_table import SurveyTable
from survey_definition.table_checks import collect_table_issues
from tests.parametrize_cases import cases


class _Row(BaseModel):
    """Helper for the tests below, not a test itself.

    The smallest row model a SurveyTable can hold, with a single field.
    """

    name: str


class _TableWithoutWarnings(SurveyTable[_Row]):
    """Helper for the tests below, not a test itself.

    A SurveyTable subclass that does not override warnings(), to check the
    base class default.
    """


def test_a_table_without_warnings_keeps_the_default():
    table = _TableWithoutWarnings([{"name": "home"}])
    assert table.warnings(languages=[]) == []


def test_a_table_reads_like_the_list_of_its_rows():
    rows = [_Row(name="home"), _Row(name="end")]
    table = _TableWithoutWarnings(rows)
    assert len(table) == 2
    assert table[1] is rows[1]
    assert list(table) == rows


_TRANSLATED_FIELD_PREFIXES = {"title": "title_", "label": "label::"}


class _FieldsRow(BaseModel):
    """Helper for the tests below, not a test itself.

    A row with each kind of field a table reads: a field, a field with an alias and
    translated fields, one with each separator (title_fr, label::fr).
    """

    name: str
    short_name: str | None = Field(default=None, alias="shortName")
    title: dict[str, str] = {}
    label: dict[str, str] = {}

    @model_validator(mode="before")
    @classmethod
    def _gather_translated_fields(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        for field_name, field_prefix in _TRANSLATED_FIELD_PREFIXES.items():
            data = collect_language_fields(data, field_name, field_prefix)
        return data


class _Table(SurveyTable[_FieldsRow]):
    """Helper for the tests below, not a test itself.

    A table built as the tables of the survey definition are (see
    sections_definition.py::Sections), with a check of its rows once it is built:
    no row is named reserved.
    """

    table_name = "Test"
    _translated_field_prefixes = _TRANSLATED_FIELD_PREFIXES

    @model_validator(mode="wrap")
    @classmethod
    def _collect_all_issues(cls, rows: Any, handler, info: ValidationInfo) -> Any:
        definitions, issues = collect_table_issues(
            rows=rows,
            model=_FieldsRow,
            table_name=cls.table_name,
            table_rules=[],
            context=info.context,
        )
        unknown_fields_message = cls._unknown_fields_message_of_rows(rows, info)
        cls._raise_issues(issues, unknown_fields_message)
        table = handler(definitions)
        table._unknown_fields_message = unknown_fields_message
        return table

    @model_validator(mode="after")
    def _names_are_not_reserved(self) -> Self:
        issues = [
            f"Error in Test - Reserved name in row {row_number}"
            for row_number, row in enumerate(self.root, start=2)
            if row.name == "reserved"
        ]
        self._raise_issues(issues, self._unknown_fields_message)
        return self


class TestUnknownFieldsWarning:
    """The fields a table has but doesn't read, e.g. a misspelled field name."""

    @staticmethod
    def _warning(field_names: list, languages=("fr", "en")) -> str | None:
        return _Table.unknown_fields_warning(field_names, languages)

    @cases(
        dict(
            id="fields of the row model",
            field_names=["name", "shortName", "title_fr", "label::en"],
        ),
        dict(id="the name of a field with an alias", field_names=["short_name"]),
        dict(id="translated fields in any language", field_names=["title_es"]),
        dict(id="comments", field_names=["name", "comments"]),
        dict(
            id="a note after an empty field name",
            field_names=["name", None, "Note: to translate"],
        ),
    )
    def test_accepts_the_fields_the_table_reads(self, field_names):
        assert self._warning(field_names) is None

    def test_does_not_take_a_translated_field_for_a_table_field(self):
        # title is read from the title_<language> fields: a title field is unknown.
        assert self._warning(["name", "title"]) == (
            "Test table has fields it doesn't read, so they are ignored: "
            "'title' (did you mean 'title_fr'?)"
        )

    @cases(
        dict(id="wrong case", field_name="Title_fr", suggestion="title_fr"),
        dict(id="misspelled field", field_name="shortNmae", suggestion="shortName"),
        dict(id="misspelled prefix", field_name="titel_en", suggestion="title_en"),
        dict(
            id="language that isn't a survey language",
            field_name="titre_es",
            suggestion="title_es",
        ),
    )
    def test_suggests_the_closest_known_field(self, field_name, suggestion):
        assert self._warning(["name", field_name]) == (
            "Test table has fields it doesn't read, so they are ignored: "
            f"{field_name!r} (did you mean {suggestion!r}?)"
        )

    def test_suggests_the_field_the_survey_languages_are_read_from(self):
        # label::en is misspelled, so en isn't a survey language: it is still
        # suggested, in the misspelled field's own language.
        assert self._warning(["name", "label::fr", "lable::en"], languages=("fr",)) == (
            "Test table has fields it doesn't read, so they are ignored: "
            "'lable::en' (did you mean 'label::en'?)"
        )

    def test_gives_no_suggestion_when_no_known_field_is_close(self):
        # zzz has nothing in common with any known field: it is listed alone, rather
        # than with a misleading suggestion.
        assert self._warning(["name", "zzz"]) == (
            "Test table has fields it doesn't read, so they are ignored: 'zzz'"
        )

    def test_lists_every_unknown_field_in_table_order(self):
        assert self._warning(["name", "zzz", "Title_fr", 12]) == (
            "Test table has fields it doesn't read, so they are ignored: "
            "'zzz', 'Title_fr' (did you mean 'title_fr'?), 12"
        )


class TestUnknownFieldsOfTheRows:
    """A table built from its rows reports the fields of the rows it doesn't read."""

    _UNKNOWN_FIELD_WARNING = (
        "Test table has fields it doesn't read, so they are ignored: "
        "'Title_fr' (did you mean 'title_fr'?)"
    )

    @staticmethod
    def _table(rows: list) -> _Table:
        return _Table.model_validate(rows, context={"languages": ("fr",)})

    def _error_lines(self, rows: list) -> list[str]:
        with pytest.raises(ValidationError) as exc_info:
            self._table(rows)
        assert exc_info.value.error_count() == 1
        return str(exc_info.value.errors()[0]["ctx"]["error"]).split("\n")

    def test_a_valid_table_warns_about_them(self):
        table = self._table([{"name": "home", "Title_fr": "Accueil"}])
        assert table.warnings(languages=["fr"]) == [self._UNKNOWN_FIELD_WARNING]

    def test_a_rejected_table_lists_them_after_the_issues_of_its_rows(self):
        # Name isn't read, so name is reported missing: the unknown field, listed with
        # this issue, is its cause.
        assert self._error_lines([{"Name": "home", "Title_fr": "Accueil"}]) == [
            "Error in Test - Required field is missing in row 2. Missing fields: ['name']",
            "Test table has fields it doesn't read, so they are ignored: "
            "'Name' (did you mean 'name'?), 'Title_fr' (did you mean 'title_fr'?)",
        ]

    def test_a_table_rejected_once_built_lists_them_after_its_issues(self):
        # The rows are valid: the table is built, then its own check rejects it.
        assert self._error_lines([{"name": "reserved", "Title_fr": "Accueil"}]) == [
            "Error in Test - Reserved name in row 2",
            self._UNKNOWN_FIELD_WARNING,
        ]

    def test_already_built_rows_have_none(self):
        table = _Table([_FieldsRow(name="home")])
        assert table.warnings(languages=["fr"]) == []
