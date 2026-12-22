# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: The Labels table of the survey definition: LabelDefinition, one Pydantic model
# per row, validated on construction; and Labels, the whole checked table. Each row is
# one translation, written to locales/<language>/<namespace>.yaml under its key.
#
# This module only defines the shape and the checks; it does not read any input source.
# See survey_definition.py for the bundle of all tables, and scripts/generate_labels.py
# for the YAML generation.

from collections.abc import Sequence
from typing import Any, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    ValidationInfo,
    model_validator,
)

from survey_definition.row_checks import collect_language_fields, strip_blanks
from survey_definition.survey_table import SurveyTable, TranslationRow
from survey_definition.table_checks import (
    collect_table_issues,
    fields_in_survey_languages,
    label_one_fallback_warnings,
)
from survey_definition.validation_context import context_languages

# Field names the Labels source must provide. The label fields (one per language)
# aren't listed: a missing one is reported by the rows that need it.
LABEL_REQUIRED_FIELD_NAMES: tuple[str, ...] = ("namespace", "key")

# Prefixes of the translated fields: one per language, e.g. label::fr, label_one::en.
LABEL_FIELD_PREFIX = "label::"
LABEL_ONE_FIELD_PREFIX = "label_one::"


class LabelDefinition(BaseModel):
    """
    One row of the Labels table: a translation, validated on construction.

    Input: one row's fields, as keyword arguments or a dict (e.g.
        `LabelDefinition(**row)`, one row of the Labels table). A blank or
        whitespace-only value is treated as an absent value.
    Output: a validated instance if every rule passes (see Attributes below);
        otherwise raises `pydantic.ValidationError` naming every field that failed.

    Build instances through `Labels(rows)` (below), which also checks that no row has
    a label in a language that isn't a survey language. The survey languages come from
    the validation context (see validation_context.py), e.g.
    `Labels.model_validate(rows, context={"languages": ("fr", "en")})`. Validation is strict: no type coercion (e.g. a number is rejected for
    `namespace` or `key`).

    Attributes:
        namespace: Translation namespace of this label, i.e. the locales file it is
            written to (locales/<language>/<namespace>.yaml). Required. It can be
            a namespace generated from another sheet (e.g. choices), as long as the
            key isn't one that sheet generates.
        key: Key of this label in its namespace. Required.
        label: The label by language, read from the `label::<language>` fields (e.g.
            {"fr": "Bonjour", "en": "Hello"}). Required, in every survey language.
        label_one: The singular form of the label by language, read from the
            `label_one::<language>` fields (written as `<key>_one`). Optional. When
            set in only some languages, the others fall back to `label` (e.g. the
            same French text for one or many), with a warning (see Labels.warnings).
    """

    # Strict: a value must already have the declared type, e.g. a number is rejected
    # for namespace or key instead of being turned into text.
    model_config = ConfigDict(strict=True)

    @model_validator(mode="before")
    @classmethod
    def _prepare_fields(cls, data: Any) -> Any:
        """Treat a blank/whitespace-only value as an absent key, and gather the label::<language> and label_one::<language> fields."""
        if not isinstance(data, dict):
            return data
        data = collect_language_fields(
            strip_blanks(data), "label_one", LABEL_ONE_FIELD_PREFIX
        )
        return collect_language_fields(data, "label", LABEL_FIELD_PREFIX)

    # No default: a blank value here is a genuinely missing required value.
    namespace: str
    key: str
    label: dict[str, str]

    label_one: dict[str, str] = {}

    # An "after" validator: it checks label once the language fields are gathered.
    @model_validator(mode="after")
    def _label_in_every_survey_language(self, info: ValidationInfo) -> Self:
        """Check that `label` is in every survey language."""
        languages = context_languages(info)
        issues = [
            f"{LABEL_FIELD_PREFIX}{language} is required"
            for language in languages
            if language not in self.label
        ]
        if issues:
            raise ValueError("; ".join(issues))
        return self


class Labels(SurveyTable[LabelDefinition]):
    """
    The whole Labels table: a list of LabelDefinition that has passed every check.

    Input: a list (or tuple/set/frozenset) of rows, each either a raw dict (e.g. every
        row of the "Labels" sheet, as read from Excel) or an already-built
        LabelDefinition.
    Output: a validated instance — iterable, indexable, `len()`-able, one
        LabelDefinition per row in source order — if every row passes its rules;
        otherwise raises `pydantic.ValidationError` whose message lists every row
        problem, and the labels in another language than the survey languages, at once.
    """

    @model_validator(mode="wrap")
    @classmethod
    def _collect_all_issues(cls, rows: Any, handler, info: ValidationInfo) -> Any:
        # Report every row's problems at once, instead of stopping at the first one.
        if isinstance(rows, (list, tuple, set, frozenset)):
            rows = list(rows)
            if all(isinstance(row, (dict, LabelDefinition)) for row in rows):
                labels, issues = collect_table_issues(
                    rows=rows,
                    model=LabelDefinition,
                    table_name="Labels",
                    context=info.context,
                    # The rows check that no survey language is missing; this rule
                    # checks the other way, that no label is in another language
                    # (e.g. a label::fe typo), reported once for the table.
                    table_rules=[
                        fields_in_survey_languages(
                            info,
                            {
                                "label": LABEL_FIELD_PREFIX,
                                "label_one": LABEL_ONE_FIELD_PREFIX,
                            },
                        )
                    ],
                )
                if issues:
                    raise ValueError("\n".join(issues))
                return handler(labels)
        return handler(rows)

    def warnings(self, languages: Sequence[str]) -> list[str]:
        """
        The problems that don't stop the generation: a row with `label_one` set in some
        of the survey `languages` but not all (see label_one_fallback_warnings).
        """
        return label_one_fallback_warnings(
            enumerate(self.root, start=2), "Labels", languages
        )

    def translation_rows(self, languages: Sequence[str]) -> list[TranslationRow]:
        """Each row's label, `<key>` in its namespace."""
        return [
            TranslationRow(
                table_name="Labels",
                row_number=row_number,
                namespace=label.namespace,
                key=label.key,
                label=label.label,
                label_one=label.label_one,
            )
            for row_number, label in enumerate(self.root, start=2)
        ]
