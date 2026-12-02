# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Tests for survey_definition/survey_table.py: the base class of every table.

import pytest  # pyright: ignore[reportMissingImports]
from pydantic import BaseModel, ValidationError

from survey_definition.choices_definition import Choices
from survey_definition.sections_definition import SectionDefinition, Sections
from survey_definition.survey_definition import SurveyDefinition
from survey_definition.survey_table import SurveyTable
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
    assert table.warnings() == []


def test_a_table_reads_like_the_list_of_its_rows():
    rows = [
        SectionDefinition(section="home", in_nav=False, abbreviation="HM_"),
        SectionDefinition(section="end", in_nav=False, abbreviation="EN_"),
    ]
    sections = Sections(rows)
    assert len(sections) == 2
    assert sections[1] is rows[1]
    assert list(sections) == rows


class TestUnknownFieldsWarning:
    """The fields a table has but doesn't read, e.g. a misspelled field name."""

    _SECTION_FIELD_NAMES = ["section", "in_nav", "abbreviation", "title_fr", "title_en"]

    @staticmethod
    def _warning(field_names: list, languages=("fr", "en")) -> str | None:
        return Sections.unknown_fields_warning(field_names, languages)

    @cases(
        dict(id="fields of the model", field_names=_SECTION_FIELD_NAMES),
        dict(
            id="translated fields in any language", field_names=["section", "title_es"]
        ),
        dict(id="comments", field_names=["section", "comments"]),
        dict(
            id="a note after an empty field name",
            field_names=["section", None, "Note: to translate"],
        ),
    )
    def test_accepts_the_fields_the_table_reads(self, field_names):
        assert self._warning(field_names) is None

    def test_accepts_the_alias_of_a_field(self):
        # The Choices fields are named like choicesName, the model field choices_name.
        assert Choices.unknown_fields_warning(["choicesName", "choices_name"]) is None

    @pytest.mark.parametrize(
        "table",
        [
            field.annotation
            for field_name, field in SurveyDefinition.model_fields.items()
            if field_name != "languages"
        ],
        ids=lambda table: table.table_name,
    )
    def test_accepts_comments_in_every_table(self, table):
        assert table.unknown_fields_warning(["comments"]) is None

    def test_does_not_take_a_translated_field_for_a_table_field(self):
        # title is read from the title_<language> fields: a title field is unknown.
        assert self._warning(["section", "title"]) == (
            "Sections table has fields it doesn't read, so they are ignored: "
            "'title' (did you mean 'title_fr'?)"
        )

    @cases(
        dict(id="wrong case", field_name="Title_fr", suggestion="title_fr"),
        dict(
            id="misspelled field", field_name="abreviation", suggestion="abbreviation"
        ),
        dict(id="misspelled prefix", field_name="titel_en", suggestion="title_en"),
        dict(
            id="language that isn't a survey language",
            field_name="titre_es",
            suggestion="title_es",
        ),
    )
    def test_suggests_the_closest_known_field(self, field_name, suggestion):
        assert self._warning(["section", field_name]) == (
            "Sections table has fields it doesn't read, so they are ignored: "
            f"{field_name!r} (did you mean {suggestion!r}?)"
        )

    def test_suggests_the_field_the_survey_languages_are_read_from(self):
        # label::en is misspelled, so en isn't a survey language: it is still
        # suggested, in the misspelled field's own language.
        assert Choices.unknown_fields_warning(
            ["choicesName", "label::fr", "lable::en"], languages=("fr",)
        ) == (
            "Choices table has fields it doesn't read, so they are ignored: "
            "'lable::en' (did you mean 'label::en'?)"
        )

    def test_gives_no_suggestion_when_no_known_field_is_close(self):
        # zzz has nothing in common with any known field: it is listed alone, rather
        # than with a misleading suggestion.
        assert self._warning(["section", "zzz"]) == (
            "Sections table has fields it doesn't read, so they are ignored: 'zzz'"
        )

    def test_lists_every_unknown_field_in_table_order(self):
        assert self._warning(["section", "zzz", "Title_fr", 12]) == (
            "Sections table has fields it doesn't read, so they are ignored: "
            "'zzz', 'Title_fr' (did you mean 'title_fr'?), 12"
        )


class TestUnknownFieldsOfTheRows:
    """A table built from its rows reports the fields of the rows it doesn't read."""

    _UNKNOWN_FIELD_WARNING = (
        "Sections table has fields it doesn't read, so they are ignored: "
        "'Title_fr' (did you mean 'title_fr'?)"
    )

    @staticmethod
    def _sections(rows: list) -> Sections:
        return Sections.model_validate(rows, context={"languages": ("fr",)})

    def test_a_valid_table_warns_about_them(self):
        sections = self._sections(
            [
                {
                    "section": "home",
                    "in_nav": False,
                    "abbreviation": "HM_",
                    "Title_fr": "",
                }
            ]
        )
        assert sections.warnings() == [self._UNKNOWN_FIELD_WARNING]

    def test_a_rejected_table_lists_them_with_its_errors(self):
        # Title_fr isn't read, so the title in French is reported missing: the
        # unknown field, listed with this error, is its cause.
        with pytest.raises(ValidationError) as exc_info:
            self._sections(
                [
                    {
                        "section": "home",
                        "in_nav": True,
                        "abbreviation": "HM_",
                        "Title_fr": "Accueil",
                    }
                ]
            )
        message = str(exc_info.value)
        assert "title_fr is required when in_nav is true" in message
        assert self._UNKNOWN_FIELD_WARNING in message

    def test_already_built_rows_have_none(self):
        sections = Sections(
            [SectionDefinition(section="home", in_nav=False, abbreviation="HM_")]
        )
        assert sections.warnings() == []
