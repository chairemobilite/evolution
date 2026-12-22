# Copyright 2024, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: This module defines LabelsGenerator (locales labels YAML generation) and LabelFormatter.
# It is intended to be invoked from the generate_survey.py script.
#
# A namespace's file can get its translations from many tables of the survey
# definition: e.g. choices.yaml from the Choices table and the Labels rows in the
# choices namespace (see SurveyTable.translation_rows). Each file is rewritten from
# scratch, so keys of removed rows don't stay behind, with the translations of all
# these tables, whichever script asked for it: running only the choices or only the
# labels script then gives the same choices.yaml.
import os  # For interacting with the operating system
import ruamel.yaml  # For working with YAML files
import re  # For regular expressions
from collections.abc import Iterable
from helpers.generator_helpers import (
    add_generator_yaml_header,
    get_label_context_flags,
)
from survey_definition.survey_definition import SurveyDefinition
from survey_definition.survey_table import TranslationRow


def _key_groups(key: str) -> list[str]:
    """The groups a dot-separated key is in, e.g. ['home', 'home.region'] for 'home.region.city'."""
    parts = key.split(".")
    return [".".join(parts[:length]) for length in range(1, len(parts))]


# TODO: We might change some in class functions to private functions, instead of classmethod or staticmethod.
# Class for handling various text formatting notations
class LabelFormatter:
    """
    Utility class for formatting label strings with custom notations.

    Supported notations:
    - Bold: **text** → <strong>text</strong>
    - Oblique: __text__ → <span class="_pale _oblique">text</span>
    - Green: _green_text_green_ → <span style="color: green;">text</span>
    - Red: _red_text_red_ → <span style="color: red;">text</span>
    - Newlines: \n → <br />

    Methods:
        replace(string): Applies all supported formatting to the input string.
    """

    # Various HTML and markdown notations
    startBoldHtml = "<strong>"
    endBoldHtml = "</strong>"
    boldNotation = "**"

    startOblique = '<span class="_pale _oblique">'
    endOblique = "</span>"
    obliqueNotation = "__"

    startGreen = '<span style="color: green;">'
    endGreen = "</span>"
    greenNotation = "_green_"

    startRed = '<span style="color: red;">'
    endRed = "</span>"
    redNotation = "_red_"

    # Static methods for replacing notations with proper HTML tags
    @staticmethod
    def replaceStartEnd(string, notation, startReplaced, endReplaced):
        # Replaces notations with corresponding start/end tags in the string
        replacedStr = string
        if notation in replacedStr and replacedStr.count(notation) % 2 == 0:
            replacedCount = 0
            while notation in replacedStr:
                replaceWith = startReplaced if replacedCount % 2 == 0 else endReplaced
                replacedStr = replacedStr.replace(notation, replaceWith, 1)
                replacedCount += 1
        return replacedStr

    # Main replace function applying all notations
    @staticmethod
    def replace(string):
        # Replaces newlines with <br> tags and applies other notations
        replacedStr = string.replace("\n", "<br />")
        # replaced each bold, oblique, green and red notations by proper tags
        replacedStr = LabelFormatter.replaceStartEnd(
            replacedStr,
            LabelFormatter.boldNotation,
            LabelFormatter.startBoldHtml,
            LabelFormatter.endBoldHtml,
        )
        replacedStr = LabelFormatter.replaceStartEnd(
            replacedStr,
            LabelFormatter.obliqueNotation,
            LabelFormatter.startOblique,
            LabelFormatter.endOblique,
        )
        replacedStr = LabelFormatter.replaceStartEnd(
            replacedStr,
            LabelFormatter.greenNotation,
            LabelFormatter.startGreen,
            LabelFormatter.endGreen,
        )
        replacedStr = LabelFormatter.replaceStartEnd(
            replacedStr,
            LabelFormatter.redNotation,
            LabelFormatter.startRed,
            LabelFormatter.endRed,
        )
        return replacedStr


class LabelsGenerator:
    """
    Generator class responsible for producing labels locales YAML files from Excel inputs.
    """

    # Initialize YAML parser
    yaml = ruamel.yaml.YAML()
    yaml.indent(sequence=4, offset=4, mapping=4)
    yaml.width = 80

    @staticmethod
    def get_labels_file_path(labels_output_folder_path, language, section):
        """
        Returns the file path for the labels YAML file for a given section and language.

        Args:
            labels_output_folder_path (str): The output folder path for the labels.
            language (str): The language of the translation.
            section (str): The section name.

        Returns:
            str: The file path for the labels YAML file.
        """
        return os.path.join(labels_output_folder_path, language, f"{section}.yaml")

    @classmethod
    def delete_all_labels_yaml_files(
        cls, labels_output_folder_path, languages, sections
    ):
        """
        Deletes all YAML label files for the specified languages and sections.

        This function is typically called once before generating new label files to ensure
        that old or outdated files are removed, preventing duplicate or stale content.

        Args:
            labels_output_folder_path (str): The root directory where label files are stored.
            languages (list of str): List of language codes (e.g., ['fr', 'en']) for which files should be deleted.
            sections (iterable of str): List or set of section names corresponding to survey sections.

        Side Effects:
            Removes files matching the pattern {labels_output_folder_path}/{language}/{section}.yaml
            if they exist. Prints a message for each file successfully removed.

        Raises:
            Exception: If an error occurs during file deletion, the exception is printed and re-raised.
        """
        for language in languages:
            for section in sections:
                file_path = cls.get_labels_file_path(
                    labels_output_folder_path, language, section
                )
                if os.path.exists(file_path):
                    try:
                        os.remove(file_path)
                        print(f"Removed {file_path} successfully")
                    except Exception as e:
                        print(
                            f"An error occurred while deleting the file {file_path}: {e}"
                        )
                        raise e

    @classmethod
    def regenerate_labels_yaml_files(
        cls,
        labels_output_folder_path: str,
        languages: tuple[str, ...],
        namespace: str,
        translations_by_language: dict[str, dict],
    ):
        """
        Rewrite locales/<language>/<namespace>.yaml for each survey language from scratch.

        The previous files are deleted first, so the keys of removed rows don't stay
        behind, and a language without translations gets no file.

        Args:
            labels_output_folder_path: The survey's locales folder.
            languages: The survey languages.
            namespace: The locales namespace, e.g. 'choices'.
            translations_by_language: For each language, the YAML values by their
                dot-separated key in the namespace, e.g. {'fr': {'home.title': 'Domicile'}}.
        """
        cls.delete_all_labels_yaml_files(
            labels_output_folder_path=labels_output_folder_path,
            languages=list(languages),
            sections=[namespace],
        )
        for language in languages:
            cls.save_translations(
                language,
                namespace,
                labels_output_folder_path,
                {namespace: translations_by_language.get(language, {})},
            )

    @classmethod
    def add_translation(
        cls, language, section, labelKey, value, rowNumber, translations
    ):
        """
        Adds a translation to the locales dictionary.

        Args:
            language (str): The language of the translation.
            section (str): The section name.
            label_key (str): The key for the translation.
            value (str): The translation value.
            rowNumber (int): The row number in the Excel file.
            translations (dict): The dictionary of translations.

        Note: If the file exists, merges the new translations with the existing ones.
        """
        try:
            value = LabelFormatter.replace(value)
            yaml_value = cls.string_to_yaml(value)

            # Ensure section exists in translations
            if section not in translations:
                translations[section] = {}

            # Check for duplicate keys
            if labelKey in translations[section]:
                print(
                    f"Duplicate key found at row {rowNumber} with language={language}, section={section}, label_key={labelKey}, value={value}. Skipping this entry."
                )
            else:
                # Add the translation directly to the dictionary
                translations[section][labelKey] = yaml_value

        except Exception as e:
            print(
                f"An error occurred in add_translation at row {rowNumber} with language={language}, section={section}, label_key={labelKey}, value={value}: {e}"
            )
            raise e

    @classmethod
    def save_translations(
        cls,
        language,
        section,
        labels_output_folder_path,
        translations,
    ):
        """
        Saves the translations to the appropriate YAML file with a header.
        """
        try:
            # Construct the file path depending on the section, language, and labels_sheet_name
            file_path = cls.get_labels_file_path(
                labels_output_folder_path, language, section
            )

            # Only save translations for the current section
            section_translations = translations.get(section, {})
            if not section_translations:
                return (
                    None  # No translations to save for this section, skip file writing
                )

            # Prepare the header for the YAML file
            header = add_generator_yaml_header()

            # Expand dot-separated translation paths (for example home.region.city)
            # into nested objects recursively.
            yaml_data = {}
            for flat_key, yaml_value in section_translations.items():
                cls.__add_nested_translation(
                    target=yaml_data,
                    flat_key=flat_key,
                    yaml_value=yaml_value,
                    section=section,
                    language=language,
                )

            # Make sure the locales directory exists
            lang_dir = os.path.join(labels_output_folder_path, language)
            os.makedirs(lang_dir, exist_ok=True)

            # Merge with existing file if present
            if os.path.exists(file_path):
                with open(file_path, "r", encoding="utf-8") as f:
                    content = f.read()
                    try:
                        # Note: Use yaml.load instead of .safe_load because .safe_load is deprecated in ruamel.yaml.
                        existing = cls.yaml.load(content) or {}
                    except Exception:
                        existing = {}
                merged = cls.merged_section_translations(existing, yaml_data)
                # Check if header already exists
                if content.startswith(header):
                    header_to_write = ""
                    print_msg = f"Updated {file_path.replace('\\', '/') } successfully"
                else:
                    header_to_write = header
                    print_msg = (
                        f"Generated {file_path.replace('\\', '/') } successfully"
                    )
            else:
                merged = yaml_data
                header_to_write = header
                print_msg = f"Generated {file_path.replace('\\', '/') } successfully"

            with open(file_path, "w", encoding="utf-8") as file:
                # Write the header only if not already present
                if header_to_write:
                    file.write(header_to_write)
                cls.yaml.dump(merged, file)
            print(print_msg)

        except Exception as e:
            print(f"An error occurred while saving translations to {file_path}: {e}")
            raise e

    @classmethod
    def __add_nested_translation(
        cls,
        target,
        flat_key,
        yaml_value,
        section,
        language,
    ):
        """
        Add a dot-separated key into a nested dictionary recursively.

        Example:
            flat_key = "home.region.city"
            -> {"home": {"region": {"city": yaml_value}}}
        """
        if "." not in flat_key:
            existing_value = target.get(flat_key)
            # Avoid conflict if the same key is already used as a dictionary (group). Add a warning and skip the conflicting entry in this case.
            if isinstance(existing_value, dict):
                print(
                    f"WARNING: Conflict detected for key '{flat_key}' in section '{section}' for language '{language}'. The key is used both as a group and a value. Keeping the existing group and skipping the conflicting value entry."
                )
                return
            target[flat_key] = yaml_value
            return

        head, tail = flat_key.split(".", 1)

        if head not in target:
            target[head] = {}

        # Avoid conflict if the same key is already used as a value. Add a warning and skip the conflicting entry in this case.
        if isinstance(target[head], str):
            print(
                f"WARNING: Conflict detected for key '{head}' in section '{section}' for language '{language}'. The key is used both as a group and a value. Keeping the existing value and skipping the conflicting entry with path '{flat_key}'."
            )
            return

        cls.__add_nested_translation(
            target=target[head],
            flat_key=tail,
            yaml_value=yaml_value,
            section=section,
            language=language,
        )

    @classmethod
    def add_gender_or_base_translations(
        cls,
        language,
        section,
        label_key,
        gender_dict,
        label,
        extraSuffix,
        rowNumber,
        translations_dict,
    ):
        """
        Adds gender-specific translations to the translations dictionary or simply the label if no gender specific strings.

        Args:
            language (str): The language code (e.g., 'fr', 'en')
            section (str): The section name
            label_key (str): The base key for the translation
            gender_dict (dict or None): Dictionary with gender-specific values or None
            label (str): The default label value to use if gender_dict is None
            rowNumber (int): The row number for error reporting
            translations_dict (dict): The translations dictionary to update
        """
        # The translation strings use the gender as context and the plural suffix to
        # address participant directly or with a nickname. Note that in i18n, the
        # context has priority over the plural, so, for example, with both, the
        # labels will be looked for in priority: label_context_suffix,
        # label_context, label_suffix, label. In Evolution, the plural (suffix)
        # should have precedence over the context, so we need to make sure that if a
        # label with `label_context` exists and there is plural, then
        # `label_context_suffix` will also exist, otherwise, we'll get the
        # multi-person gendered translation before the single-person one.
        if gender_dict is not None:
            # The "other" translation will be the default one
            cls.add_translation(
                language=language,
                section=section,
                labelKey=label_key + extraSuffix,
                value=gender_dict["other"],
                rowNumber=rowNumber,
                translations=translations_dict[language],
            )
            # To avoid cluttering the translation file, only add gender-specific translations if they are necessary
            # Check if we should add the gender-specific translation:
            # 1. If the gender version differs from the "other" version, or
            # 2. If extraSuffix is not empty and there's already a gender version without the suffix
            # Process each gender type (male, female, custom) with the same logic
            for gender in ["male", "female", "custom"]:
                # Add gender-specific translation if it differs from "other" or
                # if extraSuffix exists and there's already a gender version without suffix
                gender_key = f"{label_key}_{gender}"
                if gender_dict[gender] != gender_dict["other"] or (
                    extraSuffix
                    and gender_key in translations_dict[language].get(section, {})
                ):
                    cls.add_translation(
                        language=language,
                        section=section,
                        labelKey=gender_key + extraSuffix,
                        value=gender_dict[gender],
                        rowNumber=rowNumber,
                        translations=translations_dict[language],
                    )
        elif label is not None:
            cls.add_translation(
                language=language,
                section=section,
                labelKey=label_key + extraSuffix,
                value=label,
                rowNumber=rowNumber,
                translations=translations_dict[language],
            )
            # If extraSuffix is not empty, check if we need to add gender-specific translations without the suffix
            if extraSuffix and label is not None:
                # Check if gender-specific versions exist in translations without the extra suffix
                for gender in ["male", "female", "custom"]:
                    gender_label_key = f"{label_key}_{gender}"
                    if gender_label_key in translations_dict[language].get(section, {}):
                        # If there's a gender-specific version without suffix, add one with the suffix
                        cls.add_translation(
                            language=language,
                            section=section,
                            labelKey=gender_label_key + extraSuffix,
                            value=label,
                            rowNumber=rowNumber,
                            translations=translations_dict[language],
                        )

    @classmethod
    def add_rows_translations(
        cls,
        translation_rows: Iterable[TranslationRow],
        languages: tuple[str, ...],
        translations_dict: dict[str, dict],
    ):
        """
        Adds the translations of `translation_rows` to `translations_dict`: an HTML
        label formatted and with its gender context expanded, a plain text as is.

        Args:
            translation_rows (iterable of TranslationRow): The rows to add, in source
                order.
            languages (tuple of str): The survey languages.
            translations_dict (dict): The translations to update, by language, then
                namespace, then dot-separated key.
        """
        for row in translation_rows:
            for language in languages:
                if not row.is_html:
                    text = row.label.get(language)
                    if text:
                        cls.__add_plain_translation(
                            translations_dict[language], row, text
                        )
                    continue
                label = row.label.get(language)
                label_one = row.label_one.get(language)
                for text, extra_suffix in ((label, ""), (label_one, "_one")):
                    cls.add_gender_or_base_translations(
                        language,
                        row.namespace,
                        row.key,
                        cls.expand_gender(text),
                        text,
                        extra_suffix,
                        row.row_number,
                        translations_dict,
                    )

    @classmethod
    def __add_plain_translation(
        cls, translations: dict, row: TranslationRow, text: str
    ):
        """Adds a plain text, unformatted, to one language's `translations`, unless its key is already there."""
        namespace_translations = translations.setdefault(row.namespace, {})
        if row.key in namespace_translations:
            print(
                f"Duplicate key found at {row.table_name} row {row.row_number}, "
                f"namespace={row.namespace}, key={row.key}. Skipping this entry."
            )
            return
        namespace_translations[row.key] = cls.string_to_yaml(text)

    @staticmethod
    def split_respecting_quotes(text, delimiter="/"):
        """
        Split a string by a delimiter character, but ignore delimiters inside quoted sections.
        After splitting, quotes are removed from the parts.

        Args:
            text (str): The text to split
            delimiter (str): The delimiter character

        Returns:
            list: List of split parts with quotes removed
        """
        parts = []
        current_part = ""
        quote_char = None  # Tracks the current quote character (' or ")
        escape = False  # Tracks if the previous character was a backslash

        for char in text:
            if escape:  # character is escaped, just append
                current_part += char
                escape = False
            elif char == "\\":  # Handle escape character
                escape = True
            elif quote_char:  # We are inside quotes
                if (
                    char == quote_char
                ):  # Check if we reached the end of the quoted section
                    quote_char = None
                current_part += char
            elif (
                char == '"' or char == "'"
            ):  # Starting a quote with either single or double quote
                quote_char = char
                current_part += char
            elif (
                char == delimiter and not quote_char
            ):  # Split only if not inside quotes
                # Remove surrounding quotes from the part if they exist
                if (current_part.startswith('"') and current_part.endswith('"')) or (
                    current_part.startswith("'") and current_part.endswith("'")
                ):
                    current_part = current_part[1:-1]
                parts.append(current_part)
                current_part = ""
            else:
                current_part += char

        # Add the last part and remove quotes if necessary
        if (current_part.startswith('"') and current_part.endswith('"')) or (
            current_part.startswith("'") and current_part.endswith("'")
        ):
            current_part = current_part[1:-1]
        parts.append(current_part)

        return parts

    @classmethod
    def expand_gender(cls, label):
        """
        Replace all occurrences of {{gender:...}} or {{gender : ...}} (spaces before
        or after the colon) with the male, female, custom and other forms. It
        returns `None` if there are no gender strings in the label.

        Example: "Étudian{{gender:t/te/t·e}}" -> {"male": "Étudiant", "female":
        "Étudiante", "custom": "Étudiant·e", "other": "Étudiant·e"}

        If only one part, 'female' is the part, 'male' and 'other' are ''.
        If only two parts, 'male' is first part, 'female' is second part, 'custom' and
        'other' use the first part.
        If three parts, 'male' is first part, 'female' is second part, 'custom' and 'other' are the third part.
        If four or more parts, only the first four are used: male, female, custom, other.

        Note: We accept both {{gender:...}}, {{gender :...}}, {{gender: ...}}, and
        {{gender : ...}} (with spaces before and/or after the colon) because
        LibreOffice (in French) automatically inserts a space after the colon.

        Handles quoted strings in gender expressions to not split on slashes within quotes.
        Example: {{gender:il/elle/iel/"il/elle"}} -> "il" for male, "elle" for female,
                 "iel" for custom, and "il/elle" for other.
        """
        if label is None:
            return None

        # Fast-path: if there is no gender token at all, skip regex work.
        _has_nickname, _has_count, has_gender_context, _has_label_one = (
            get_label_context_flags(labels=[label])
        )
        if not has_gender_context:
            return None

        # Find all gender patterns in the label (with or without spaces before and after the colon).
        # E.g. "{{gender:t/te}}", "{{gender :t/te}}", "{{gender: t/te}}", "{{gender : t/te}}"
        pattern = r"\{\{gender\s*:\s*([^}]+)\}\}"
        matches = re.findall(pattern, label)
        if not matches:
            return None
        male_label = label
        female_label = label
        custom_label = label
        other_label = label
        for match in matches:
            # Use the split_respecting_quotes function to correctly handle quoted strings
            parts = cls.split_respecting_quotes(match)

            if len(parts) >= 4:
                male, female, custom, other = (
                    parts[0],
                    parts[1],
                    parts[2],
                    parts[3],
                )
            elif len(parts) == 3:
                male, female, custom, other = parts[0], parts[1], parts[2], parts[2]
            elif len(parts) == 2:
                male, female, custom, other = parts[0], parts[1], parts[0], parts[0]
            elif len(parts) == 1:
                male, female, custom, other = "", parts[0], "", ""
            else:
                male, female, custom, other = "", "", "", ""
            # Replace all variants of the gender pattern (with or without spaces before and after colon) with the correct gendered string
            # Note: We use re.escape to escape any special characters in the match.
            # This ensures that the pattern is treated as a literal string.
            pattern_exact = r"\{\{gender\s*:\s*" + re.escape(match) + r"\}\}"
            male_label = re.sub(pattern_exact, male, male_label)
            female_label = re.sub(pattern_exact, female, female_label)
            custom_label = re.sub(pattern_exact, custom, custom_label)
            other_label = re.sub(pattern_exact, other, other_label)
        return {
            "male": male_label,
            "female": female_label,
            "custom": custom_label,
            "other": other_label,
        }

    @staticmethod
    def string_to_yaml(str):
        """
        Converts a string to a YAML format.

        Args:
            str (str): The string to convert.

        Returns:
            ruamel.yaml.scalarstring.FoldedScalarString or str: The converted YAML string.
        """
        try:
            if "\n" in str:
                return ruamel.yaml.scalarstring.FoldedScalarString(str)
            if len(str) > 76:
                return ruamel.yaml.scalarstring.FoldedScalarString(str)
            return str
        except Exception as e:
            print(f"An error occurred in string_to_yaml: {e}")
            raise e

    @classmethod
    def merged_section_translations(cls, a, b):
        """
        Recursively merges dict b into dict a and returns the result.
        If a key exists in both, prints a warning with the key and both values.
        The previous value is kept (no overwrite).
        """
        for k, v in b.items():
            if k in a and isinstance(a[k], dict) and isinstance(v, dict):
                cls.merged_section_translations(a[k], v)
            elif k in a:
                print(
                    f"WARNING: Duplicate key during merge of generate labels: key='{k}'. First value: {a[k]}, Second value: {v}. Keeping first value."
                )
                # Do NOT overwrite: keep a[k] as is
            else:
                a[k] = v
        return a

    @classmethod
    def translation_namespaces(cls, survey_definition: SurveyDefinition) -> set[str]:
        """
        The namespaces the tables of the survey definition write to, with the sections
        of the inactive widgets: their old labels are deleted too.
        """
        known_sections = {section.section for section in survey_definition.sections}
        return {row.namespace for row in survey_definition.translation_rows()} | {
            section
            for section in survey_definition.widgets.section_names()
            if section in known_sections
        }

    @classmethod
    def __check_no_overlapping_keys(
        cls, translation_rows: list[TranslationRow], languages: tuple[str, ...]
    ):
        """
        Check that no key of a row overlaps a key of another table in its namespace:
        the same key, or one inside the other (e.g. 'yesNo' and 'yesNo.yes'). One of
        them would be dropped when writing the file. 'yesNo.yesterday' is only a
        sibling of 'yesNo.yes'.

        Raises:
            ValueError: naming both rows and their keys.
        """
        # The keys of the tables already checked, and the groups they are in (e.g.
        # 'yesNo' for 'yesNo.yes'), by namespace and key: the key and its row
        checked_keys: dict[tuple[str, str], tuple[str, TranslationRow]] = {}
        checked_groups: dict[tuple[str, str], tuple[str, TranslationRow]] = {}
        table_keys: list[tuple[str, TranslationRow]] = []

        for index, row in enumerate(translation_rows):
            # Only the keys of different tables are compared: a table's keys are
            # added once all its rows are checked
            if index > 0 and translation_rows[index - 1].table_name != row.table_name:
                for key, table_row in table_keys:
                    checked_keys.setdefault(
                        (table_row.namespace, key), (key, table_row)
                    )
                    for group in _key_groups(key):
                        checked_groups.setdefault(
                            (table_row.namespace, group), (key, table_row)
                        )
                table_keys.clear()

            row_translations: dict[str, dict] = {language: {} for language in languages}
            cls.add_rows_translations([row], languages, row_translations)
            row_keys = {
                key
                for translations in row_translations.values()
                for key in translations.get(row.namespace, {})
            }
            for key in sorted(row_keys):
                overlapping = (
                    checked_keys.get((row.namespace, key))
                    or checked_groups.get((row.namespace, key))
                    or next(
                        (
                            checked_keys[(row.namespace, group)]
                            for group in _key_groups(key)
                            if (row.namespace, group) in checked_keys
                        ),
                        None,
                    )
                )
                if overlapping is not None:
                    other_key, other_row = overlapping
                    raise ValueError(
                        f"{row.table_name} row {row.row_number}: the key '{key}' of "
                        f"the {row.namespace} namespace overlaps '{other_key}', from "
                        f"{other_row.table_name} row {other_row.row_number}: use "
                        "another key"
                    )
                table_keys.append((key, row))

    @classmethod
    def generate_locales(
        cls,
        survey_definition: SurveyDefinition,
        labels_output_folder_path: str,
        namespaces: Iterable[str],
    ):
        """
        Rewrite locales/<language>/<namespace>.yaml for each of `namespaces` and each
        survey language, with the translations of every table of the survey
        definition in this namespace (see SurveyDefinition.translation_rows).

        The translations are all prepared before any file is deleted, so an error in
        a table's rows (e.g. a key overlapping another table's) leaves the previous
        files as they were. An error while writing the files can leave some of them
        deleted or rewritten.

        Args:
            survey_definition: Already-validated survey definition.
            labels_output_folder_path: The survey's locales folder.
            namespaces: The namespaces to rewrite, e.g. the ones of the scripts that ran.
        """
        namespaces = set(namespaces)
        languages = survey_definition.languages
        translation_rows = [
            row
            for row in survey_definition.translation_rows()
            if row.namespace in namespaces
        ]
        cls.__check_no_overlapping_keys(translation_rows, languages)
        translations_dict: dict[str, dict] = {language: {} for language in languages}
        cls.add_rows_translations(translation_rows, languages, translations_dict)
        for namespace in sorted(namespaces):
            cls.regenerate_labels_yaml_files(
                labels_output_folder_path,
                languages,
                namespace,
                {
                    language: translations_dict[language].get(namespace, {})
                    for language in languages
                },
            )
