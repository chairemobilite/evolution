# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: SurveyTable, the base class of every table of the survey definition: what all
# the tables share, whatever their rows. Each table's module defines its own rows and
# checks (see sections_definition.py), and survey_definition.py bundles the tables.

import difflib
from collections.abc import Iterator, Sequence
from itertools import takewhile
from typing import Any, ClassVar, get_args

from pydantic import BaseModel, PrivateAttr, RootModel, ValidationInfo

# Fields any table may have, which the generator doesn't read: notes for whoever edits
# the table.
COMMENT_FIELD_NAMES: tuple[str, ...] = ("comments",)


class SurveyTable[M: BaseModel](RootModel[list[M]]):
    """
    A whole table of the survey definition: a list of rows, one `M` per row, in
    source order. Iterable, indexable and `len()`-able, like the list of its rows.

    Each table defines how its rows are checked. A table is only built if it passes
    them, but it can still have problems that don't reject it: see `warnings`.
    """

    # The name of the table, in its messages, and of the table it is read from (e.g.
    # the Excel sheet). Each table sets it.
    table_name: ClassVar[str]
    # The translated fields of `M`, each a dict by language read from one field per
    # language, with the prefix of these fields, e.g. {"title": "title_"} for title_fr
    # and title_en (see row_checks.py::collect_language_fields). Each table with
    # translated fields sets it.
    _translated_field_prefixes: ClassVar[dict[str, str]] = {}

    # The warning about the fields of the rows that the table doesn't read, if any:
    # each table's _collect_all_issues keeps it once the table is built (see
    # _unknown_fields_message_of_rows).
    _unknown_fields_message: str | None = PrivateAttr(default=None)

    def warnings(self, languages: Sequence[str]) -> list[str]:
        """
        The problems that don't reject the table, one message each, given the survey
        `languages`: the fields of its rows that it doesn't read (see
        unknown_fields_warning). A table with other such problems adds them to these.
        """
        return [self._unknown_fields_message] if self._unknown_fields_message else []

    @classmethod
    def unknown_fields_warning(
        cls, field_names: Sequence[Any], languages: Sequence[str] = ()
    ) -> str | None:
        """
        The warning listing the fields of the table that it doesn't read, given its
        `field_names`, or None if there is none. They are ignored, so a misspelled
        field name (e.g. Label_min::fr) loses the whole field, and may only show up as
        another field reported missing.

        A known field is a field of `M` (or its alias), a translated field (see
        _translated_field_prefixes) or a comment field (COMMENT_FIELD_NAMES). The field
        names end at the first empty one: what follows is a note (see
        survey_definition_reader.py::SurveyDefinitionReader._check_headers). Each
        unknown field names the closest known one, e.g. 'Label_min::fr' (did you mean
        'label_min::fr'?), with the translated fields in the survey `languages`.
        """
        # The rows' model, M: the type of the items of the list this table holds.
        row_model = get_args(cls.model_fields["root"].annotation)[0]
        known_field_names = {
            name
            for model_field_name, model_field in row_model.model_fields.items()
            if model_field_name not in cls._translated_field_prefixes
            for name in (model_field_name, model_field.alias)
            if name is not None
        } | set(COMMENT_FIELD_NAMES)
        prefixes = tuple(cls._translated_field_prefixes.values())
        read_field_names = takewhile(
            lambda name: name is not None and str(name).strip() != "", field_names
        )
        unknown = [
            name
            for name in read_field_names
            if name not in known_field_names
            and not (isinstance(name, str) and name.startswith(prefixes))
        ]
        if not unknown:
            return None
        descriptions = []
        for name in unknown:
            # The translated fields in the survey languages, and in the field's own
            # language (e.g. en for lable::en): a misspelled label::en is the field the
            # survey languages are read from. Compared in lower case: a wrong case is a
            # common typo.
            candidates = [
                *sorted(known_field_names),
                *(
                    prefix + language
                    for prefix in prefixes
                    for language in [*languages, _language_of(str(name), prefix)]
                    if language
                ),
            ]
            candidate_by_lower_case = {
                candidate.lower(): candidate for candidate in candidates
            }
            # get_close_matches scores how alike two names are, character by character,
            # from 0 (nothing in common) to 1 (the same), e.g. abreviation and
            # abbreviation score 0.96. It gives the best candidate scoring at least 0.6,
            # or none: the field is then listed without a suggestion, rather than with
            # a misleading one. It only guesses from the spelling, hence "did you mean".
            closest = difflib.get_close_matches(
                str(name).lower(), list(candidate_by_lower_case), n=1
            )
            descriptions.append(
                f"{name!r} (did you mean {candidate_by_lower_case[closest[0]]!r}?)"
                if closest
                else repr(name)
            )
        return (
            f"{cls.table_name} table has fields it doesn't read, so they are ignored: "
            f"{', '.join(descriptions)}"
        )

    @classmethod
    def _unknown_fields_message_of_rows(
        cls, rows: Sequence[Any], info: ValidationInfo
    ) -> str | None:
        """
        The warning listing the fields of the `rows` that the table doesn't read (see
        unknown_fields_warning), or None, for each table's _collect_all_issues. A row
        read from the source is a dict keyed by the table's field names; an
        already-built row has no field the table doesn't read. The survey languages
        come from the validation `info`; they are missing when they are invalid
        (already reported): no translated field to suggest then.
        """
        field_names = list(
            dict.fromkeys(name for row in rows if isinstance(row, dict) for name in row)
        )
        languages = (info.context or {}).get("languages", ())
        return cls.unknown_fields_warning(field_names, languages)

    @staticmethod
    def _raise_issues(
        issues: Sequence[str], unknown_fields_message: str | None
    ) -> None:
        """
        Raise one error listing the `issues` of the table, if it has any, then the
        `unknown_fields_message` (see _unknown_fields_message_of_rows): a misspelled
        field name often causes the other issues, e.g. Title_fr leaves title_fr
        missing. Without issues, the table keeps this message as a warning instead.
        """
        if issues:
            if unknown_fields_message:
                issues = [*issues, unknown_fields_message]
            raise ValueError("\n".join(issues))

    def __iter__(self) -> Iterator[M]:  # type: ignore[override]
        return iter(self.root)

    def __len__(self) -> int:
        return len(self.root)

    def __getitem__(self, index: int) -> M:
        return self.root[index]


def _language_of(field_name: str, prefix: str) -> str | None:
    """The language a field name ends with, after the separator of `prefix` (:: or _), e.g. en for lable::en with label::; None if it has none."""
    separator = "::" if prefix.endswith("::") else prefix[-1]
    if separator not in field_name:
        return None
    return field_name.rsplit(separator, 1)[1] or None
