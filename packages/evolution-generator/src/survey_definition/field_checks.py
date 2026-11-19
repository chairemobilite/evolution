# Copyright, Polytechnique Montreal and contributors
# This file is licensed under the MIT License.
# License text available at https://opensource.org/licenses/MIT

# Note: Reusable per-field checks for the survey definition tables (see sections_definition.py).
# Each check takes the field's own (already-non-None) value, plus the full row it came
# from (for checks that depend on a sibling field; unused by most checks here), and
# returns True when the value is valid, False when it isn't. The docstring's first
# line doubles as the error message Sections validation reports on failure.

import re

_TS_IDENTIFIER_PATTERN = re.compile(r"^[a-zA-Z_$][a-zA-Z0-9_$]*$")
# The reserved words of TypeScript (and JavaScript strict mode): the generated code
# declares names as `export const <name>`, so none of them can be a name.
TS_RESERVED_WORDS = frozenset(
    {
        "break", "case", "catch", "class", "const", "continue", "debugger", "default",
        "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for",
        "function", "if", "import", "in", "instanceof", "new", "null", "return",
        "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void",
        "while", "with", "implements", "interface", "let", "package", "private",
        "protected", "public", "static", "yield", "await", "arguments", "eval",
    }
)  # fmt: skip
_PATH_CHARS_PATTERN = re.compile(r"^[a-zA-Z0-9_.{}]+$")
# A response path: segments joined by dots, each a key or a {placeholder} holding another
# response path, replaced by that response's value (see interpolatePath in
# evolution-common/src/utils/helpers.ts), e.g. household.persons.{_activePersonId}.age.
_PATH_KEY = r"[a-zA-Z0-9_]+"
_PATH_SEGMENT = rf"(?:{_PATH_KEY}|\{{{_PATH_KEY}(?:\.{_PATH_KEY})*\}})"
_RESPONSE_PATH_PATTERN = re.compile(rf"{_PATH_SEGMENT}(?:\.{_PATH_SEGMENT})*")

# Tokens a Conditionals or Validations path may start with; the generator replaces the
# token and its dot by the path it stands for (see
# ConditionalsGenerator.CONDITIONALS_CURRENT_CONTEXT_SPECS).
EXPANSION_TOKENS: tuple[str, ...] = (
    "${relativePath}",
    "${currentPerson}",
    "${currentJourney}",
    "${currentTrip}",
    "${currentSegment}",
    "${currentVisitedPlace}",
)


def valid_ts_identifier(value, row: dict) -> bool:
    """Must be a valid TypeScript identifier (letters, digits, '_' or '$', not starting with a digit, and not a reserved word such as 'class')."""
    return (
        bool(_TS_IDENTIFIER_PATTERN.match(str(value)))
        and str(value) not in TS_RESERVED_WORDS
    )


def valid_path_chars(value, row: dict) -> bool:
    """Must only contain characters allowed in a survey response path: a-z, A-Z, 0-9, _, ., {, }."""
    return bool(_PATH_CHARS_PATTERN.match(str(value)))


def valid_response_path(value, row: dict) -> bool:
    """Must be a response path: keys (a-z, A-Z, 0-9, _) or {placeholders} joined by dots, e.g. 'household.persons.{_activePersonId}.age'."""
    return bool(_RESPONSE_PATH_PATTERN.fullmatch(str(value)))


def valid_expansion_token_path(value, row: dict) -> bool:
    """Must be a response path, optionally starting with one expansion token and a dot, e.g. '${currentPerson}.age'."""
    path = str(value)
    for token in EXPANSION_TOKENS:
        # The generator only expands a leading '<token>.'; elsewhere it builds a wrong path.
        if path.startswith(f"{token}."):
            path = path.removeprefix(f"{token}.")
            break
    return valid_response_path(path, row)


def non_blank(value, row: dict) -> bool:
    """Must not be an empty/whitespace-only string."""
    return not (isinstance(value, str) and value.strip() == "")


def ends_with_underscore(value, row: dict) -> bool:
    """Must end with an underscore ('_'), e.g. 'h_'."""
    return str(value).endswith("_")


def valid_generated_conditional_name(value, row: dict) -> bool:
    """Must not end with 'CustomConditional' (e.g. 'householdHasCars'): a CustomConditional is written by hand in customConditionals.tsx, not in the Conditionals sheet."""
    return not str(value).endswith("CustomConditional")


# Names a conditional of conditionals.tsx can't be exported under: the names
# conditionals.tsx imports (see ConditionalsGenerator.generate_typescript_code).
# Reserved words are refused by valid_ts_identifier.
_CONDITIONALS_FILE_IMPORTS = frozenset(
    {"checkConditionals", "WidgetConditional", "odSurveyHelpers"}
)


def not_reserved_in_conditionals_file(value, row: dict) -> bool:
    """Must not be a name conditionals.tsx imports ('checkConditionals', 'WidgetConditional', 'odSurveyHelpers')."""
    return str(value) not in _CONDITIONALS_FILE_IMPORTS


def primitive_value(value, row: dict) -> bool:
    """Must be a bool, int, float, or str."""
    return isinstance(value, (bool, int, float, str))
