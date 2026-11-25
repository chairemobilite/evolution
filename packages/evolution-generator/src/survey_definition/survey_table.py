# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: SurveyTable, the base class of every table of the survey definition: what all
# the tables share, whatever their rows. Each table's module defines its own rows and
# checks (see sections_definition.py), and survey_definition.py bundles the tables.

from collections.abc import Iterator, Sequence
from typing import ClassVar

from pydantic import BaseModel, RootModel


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

    def warnings(self, languages: Sequence[str]) -> list[str]:
        """
        The problems that don't reject the table, one message each, naming its row,
        given the survey `languages`. A table without any such problem keeps this
        default, which returns an empty list.
        """
        return []

    def __iter__(self) -> Iterator[M]:  # type: ignore[override]
        return iter(self.root)

    def __len__(self) -> int:
        return len(self.root)

    def __getitem__(self, index: int) -> M:
        return self.root[index]
