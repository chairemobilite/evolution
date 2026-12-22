# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: SurveyTable, the base class of every table of the survey definition: what all
# the tables share, whatever their rows. Each table's module defines its own rows and
# checks (see sections_definition.py), and survey_definition.py bundles the tables.

from collections.abc import Iterator, Sequence
from typing import NamedTuple

from pydantic import BaseModel, RootModel


class TranslationRow(NamedTuple):
    """
    One text of a table's row to translate, for locales/<language>/<namespace>.yaml,
    e.g. the label of a choice: Choices row 3, namespace 'choices', key 'yesNo.yes'.
    """

    # The table and its row number in the source, to name the row in the errors
    table_name: str
    row_number: int
    namespace: str
    # Dot-separated key in the namespace, e.g. 'yesNo.yes'
    key: str
    # The text and its singular form (written as `<key>_one`) by language; a
    # language may be missing.
    label: dict[str, str]
    label_one: dict[str, str] = {}
    # True for a label shown as HTML: its **bold** notations are formatted and its
    # {{gender:...}} context expanded. False for plain text, written as is.
    is_html: bool = True


class SurveyTable[M: BaseModel](RootModel[list[M]]):
    """
    A whole table of the survey definition: a list of rows, one `M` per row, in
    source order. Iterable, indexable and `len()`-able, like the list of its rows.

    Each table defines how its rows are checked. A table is only built if it passes
    them, but it can still have problems that don't reject it: see `warnings`.
    """

    def warnings(self, languages: Sequence[str]) -> list[str]:
        """
        The problems that don't reject the table, one message each, naming its row,
        given the survey `languages`. A table without any such problem keeps this
        default, which returns an empty list.
        """
        return []

    def translation_rows(self, languages: Sequence[str]) -> list[TranslationRow]:
        """
        The texts of the table to translate in the locales files, in source order,
        given the survey `languages`. A table without any keeps this default, which
        returns an empty list.
        """
        return []

    def __iter__(self) -> Iterator[M]:  # type: ignore[override]
        return iter(self.root)

    def __len__(self) -> int:
        return len(self.root)

    def __getitem__(self, index: int) -> M:
        return self.root[index]
