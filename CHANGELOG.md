# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased (0.7.0)]

### Added

- Admin: the interview summary shows the position of each person in the random order of the trip diaries beside the person number (fixes [#2172](https://github.com/chairemobilite/evolution/issues/2172))
- Generator: the Widgets `appearance` column accepts `align=left|center|right` for every generated widget type, and questions support left and right alignment of their label (fixes [#2322](https://github.com/chairemobilite/evolution/issues/2322))
- Generator: the survey definition can be edited as a folder of CSV files instead of the Excel file (fixes [#138](https://github.com/chairemobilite/evolution/issues/138))
- Section navigation can now support dynamic iteration lists and automatic navigation to next section if all iterations are valid (fixes [#2169](https://github.com/chairemobilite/evolution/issues/2169))
- navigation: the `iterationRule` of type `surveyObjectPath` can use interpolated values in the `path` (fixes [#2311](https://github.com/chairemobilite/evolution/issues/2311))

### Changed

- **Breaking** Generator: the Widgets sheet's columns are renamed: `questionName` → `question_name`, `inputType` → `input_type`, `inputRange` → `input_range`, `containsHtml` → `contains_html`, `customPath` → `custom_path`, `customChoice` → `custom_choice`, `defaultValue` → `default_value`, `includeNotApplicable` → `include_not_applicable`, `twoColumns` → `two_columns` (fixes [#2038](https://github.com/chairemobilite/evolution/issues/2038))
- **Breaking** Generator: the Widgets sheet is validated with the survey definition, according to each widget's input type: names must exist in their sheets (`section`, `conditional`, `choices`, `input_range`) or in Evolution (`validation`, `formatter`), `question_name` must be unique, a RadioNumber needs `min` and `max` (no more default 0 to 6), a label is required in every survey language, and true/false columns must be TRUE/FALSE (also as text) or 1/0. A column the input type doesn't use is an error, except on a Custom widget, where it is a warning (it may keep the values it had before being made Custom). An inactive widget is left out: it isn't checked, and it is no longer written in the generated code, not even commented out, nor are its labels (fixes [#2038](https://github.com/chairemobilite/evolution/issues/2038))
- **Breaking** Generator: `generatorConfigs.yaml` needs a `survey_definition` block (`source: excel` or `csv`, `excel_file_path` and `csv_folder_path`), which replaces the top-level `excel_file_path` and `enabled_scripts.copy_excel_to_csv`. The Generator stops on an old config and shows the block to paste (fixes [#138](https://github.com/chairemobilite/evolution/issues/138))
- Generator: the `Conditionals` and `Choices` sheets are optional, like `InputRange`, and `conditionals.tsx` and `choices.tsx` aren't written when their table is missing or empty: no generated file imports them then (fixes [#2167](https://github.com/chairemobilite/evolution/issues/2167))
- Generator: the Excel integrity check now validates the conditional names in the Conditionals, Sections and Choices sheets
- Admin: the interview summary shows translated labels instead of the raw values for the gender, sex, occupation, reasons for no work or school trip, segment modes, driver types and paid parking. The gender labels can depend on the age of the person with i18next interval plurals (`female_interval`, `male_interval`): a person under 16 is a girl or a boy by default (fixes [#2281](https://github.com/chairemobilite/evolution/issues/2281))
- **Breaking** Radio widgets: `customChoice` and `customPath` must be set together (fixes [#2175](https://github.com/chairemobilite/evolution/issues/2175))
- **Breaking** The `widgetSwitchPerson` button action now navigates to the `personsTrips` section instead of the `selectPerson`. Surveys with a `selectPerson` section will have to move the widgets to the `personsTrips` section.
- **Breaking** Generator: the InputRange labels and units are written in `locales/<language>/inputRange.yaml` and translated with `t()` in `inputRange.tsx`. An InputRange's `formatLabel` receives the `t` function, as `formatLabel(value, t)`, to translate the unit of the value (fixes [#2165](https://github.com/chairemobilite/evolution/issues/2165))
- Generator: the locales files are written once, at the end of the generation, each with the translations of every sheet that writes to its namespace: `choices.yaml`, `sectionConfigs.yaml` and `inputRange.yaml` get their sheet's translations and the Labels rows in their namespace, whichever script runs. A key that overlaps a key of another sheet in the same namespace is an error, e.g. a Labels key inside a widget's

### Deprecated

- The `SectionConfiguration`'s `RepeatedBlockSectionConfig.selectionSectionId` is replaced by the block itself. The widgets from this section should be moved to the block section and the section is removed from config. For now, it is done automatically if the block does not already include widgets, with a warning.

### Removed

### Fixed

- Generator: the `customLabels` widget parameter is read whatever the case of its name, like the other parameters (fixes [#1615](https://github.com/chairemobilite/evolution/issues/1615))
- Generator: true/false columns accept TRUE/FALSE written as text and 1/0 in every sheet (fixes [#2219](https://github.com/chairemobilite/evolution/issues/2219), [#2176](https://github.com/chairemobilite/evolution/issues/2176))
- Generator: a Conditionals `path` must be a response path, optionally starting with one expansion token and a dot (`${currentPerson}.age`); an unknown or unclosed `${...}`, or a token elsewhere in the path, is now an error (fixes [#1578](https://github.com/chairemobilite/evolution/issues/1578))

### Security

### Dependency updates

## [0.6.9] - 2026-12-07

### Added

- Admin: the interview summary shows the bird distance and the bird speed of each trip beside its duration (fixes [#2173](https://github.com/chairemobilite/evolution/issues/2173))
- Export: CSV files of the survey objects, created from the corrected responses ([#2182](https://github.com/chairemobilite/evolution/pull/2182))
- Export: review status of each object in the survey objects export, and whether it contains a rejected object ([#2202](https://github.com/chairemobilite/evolution/issues/2202))
- Index the response's `_isCompleted` field, used by interview audit filter (partly fixes [#467](https://github.com/chairemobilite/evolution/issues/467))

### Changed

- The response-based export is renamed to `exportAllResponsesToCsvByObject` (fixes [#2201](https://github.com/chairemobilite/evolution/issues/2201))

### Deprecated

### Removed

### Fixed

- Map find place widget: a map displayed with an existing value opens at the zoom of the value, or close to it when the value has no zoom, instead of the default zoom of the widget (fixes [#2217](https://github.com/chairemobilite/evolution/issues/2217))

### Security

### Dependency updates

* React-router: 7.18.2 => 7.18.7
* i18next: 26.0.6 => 26.7.2
* dompurify: 3.4.17 => 3.5.0


## [0.6.8] - 2026-11-16

### Added

### Changed

- Generator: the Excel integrity check now validates the Choices sheet (fixes [#2039](https://github.com/chairemobilite/evolution/issues/2039), [#2046](https://github.com/chairemobilite/evolution/issues/2046))
- **Breaking** Switch from Yarn 1 to Yarn 4 ([#2158](https://github.com/chairemobilite/evolution/pull/2158))
- **Breaking** Generator: the InputRange sheet is validated with the survey definition, and its columns are renamed: `inputRangeName` → `input_range_name`, `labelFrMin`/`labelEnMin` → `label_min::fr`/`label_min::en` (same for `Middle` and `Max`), `minValue` → `min_value`, `maxValue` → `max_value`, `unitFr`/`unitEn` → `unit::fr`/`unit::en` (fixes [#2040](https://github.com/chairemobilite/evolution/issues/2040), [#2047](https://github.com/chairemobilite/evolution/issues/2047))
- Admin: the interview map uses MapLibre GL 6 and the animated path layers of chaire-lib-frontend instead of deck.gl (fixes [#2197](https://github.com/chairemobilite/evolution/issues/2197))

### Deprecated

### Removed

- **Breaking** Facebook login: the "Sign in with Facebook" button is removed, the `auth.facebook` option has no effect, and the `facebook` field is removed from the interview list attributes given to `validationListFilter`. A migration drops the `facebook_id` column of `sv_participants`, after setting the username of the Facebook participants without one to `facebook_<facebook_id>`, so the exported data still shows where they came from. Transition drops the `facebook_id` column of `users` and deletes the users who could only log in with Facebook ([chairemobilite/transition#2189](https://github.com/chairemobilite/transition/pull/2189)) ([#2181](https://github.com/chairemobilite/evolution/pull/2181))

### Fixed

- Generator: `poetry install` fails with Python 3.14 (fixes [#2170](https://github.com/chairemobilite/evolution/issues/2170))
- use text-wrap pretty on question labels to avoid single characters on line (fixes [#1129](https://github.com/chairemobilite/evolution/issues/1129))

### Security

- Remove the direct trRouting routes (`/trRouting/route`, `/trRouting/summary`, `/trRouting/accessibilityMap`) from the participant and admin servers: any logged-in user could make the server send requests to arbitrary hosts. Routing only goes through the Transition API ([#2198](https://github.com/chairemobilite/evolution/pull/2198))

### Dependency updates

Nodejs:

* maplibre-gl: 5.17.0 => 6.15.0
* react-map-gl: 8.0.4 => 8.1.3
* deck.gl, luma.gl and gl-matrix are removed from evolution-frontend
* jest: 30.2.0 => 30.5.2
* jest-each: 30.2.0 => 30.5.2
* jest-environment-jsdom: 30.2.0 => 30.5.2
* ts-jest: 294.6 => 29.4.15
* rimraf: 6.1.2 => 6.1.4
* uuid: 11.1.0 => 14.0.3
* serve-favicon: 2.5.0 => 2.5.1
* workerpool: 6.5.1 => 10.0.0
* compression-webpack-plugin: 11.1.0 => 12.0.0
* copy-webpack-plugin: 13.0.1 => 14.0.0
* ts-loader: 9.5.4 => 9.6.2
* i18next-fs-backend: 2.6.4 => 2.6.6
* eslint: 8.57.1 => 10.13.0
* prettier-eslint-cli: 8.0.1 => prettier: 3.9.10
* eslint-plugin-n: 15.7.0 => 18.5.0
* typescript-eslint: => 8.72.0
* @eslint/js: => 10.0.1
* typescript-eslint: => 8.72.0
* eslint-plugin-react: 7.37.2 => 7.37.5
* globals: => 17.13.0

Python:

* ruamel-yaml-clib: 0.2.8 => 0.2.15

### Dependency removal

* copyfiles
* kdbush resolution to 3.0
* @typescript-eslint/eslint-plugin
* @typescript-eslint/parser
* cross-env
* clean-webpack-plugin
* ts-shader-loader
* css-loader
* mini-css-extract-plugin
* style-loader

## [0.6.7] - 2026-10-27

### Added

- Audits: new audit checks: `T_W_SpeedNotInRange`, `T_L_SpeedNotInRange`, `T_W_ShortTripDuration`, `T_L_ShortTripDuration` (fixes [#1980](https://github.com/chairemobilite/evolution/issues/1980))
- Generator: the survey languages are read from the Excel file (the `label::<language>` columns of the Widgets sheet), instead of always French and English (fixes [#2035](https://github.com/chairemobilite/evolution/issues/2035))
- ui tests: look at `userData` for active objects
- paradata: export the `sectionChangeSource` column (fixes [#2112](https://github.com/chairemobilite/evolution/issues/2112))

### Changed

- Generator: the section titles of the generated `sectionConfigs.ts` are translations, written in `locales/<language>/sectionConfigs.yaml` and read with the `t` function, instead of one inline text per language
- Generator: Multiple updates to the generator, to better validate the Excel file, through an intermediary layer: fixes [#2041](https://github.com/chairemobilite/evolution/issues/2041), [#2043](https://github.com/chairemobilite/evolution/issues/2043), [#2044](https://github.com/chairemobilite/evolution/issues/2044), [#2048](https://github.com/chairemobilite/evolution/issues/2048), [#2095](https://github.com/chairemobilite/evolution/issues/2095)
- Use `corepack`'s `yarn` command instead of the system one

### Deprecated

### Removed

### Fixed

- Fix widget of box in person panel (fixes [#2069](https://github.com/chairemobilite/evolution/issues/2069))
- audits: fix home attributes looking for address in either `address` or `_address` (commit [911731e7](https://github.com/chairemobilite/evolution/commit/911731e755527c6be8b29c561bf531974fdb47c0))

### Security

### Dependency updates

Python:

* cryptography: 44.0.1 => 50.0.2 (fixes Dependabot alert [#373](https://github.com/chairemobilite/evolution/security/dependabot/373))
* msal: 1.31.1 => 1.39.0
* certifi: 2025.1.31 => 2026.10.19
* black: 26.3.1 => 26.10.1

Typescript:

* moment: 2.30.1 => 2.31.0
* Transition: cb5d6760..33ea5638
* dompurify: 3.4.16 => 3.4.17

## [0.6.6] - 2026-10-14

### Added

- Audits: new audit checks: `HH_L_MissingSingleModeCarDriverTrips` ([#1982](https://github.com/chairemobilite/evolution/issues/1982)), `I_F_AcceptToBeContactedForHelp` ([#1990](https://github.com/chairemobilite/evolution/issues/1990)), `J_W_JourneyNonHomeDeparturePlaceTypeIsInconsistent` ([#2105](https://github.com/chairemobilite/evolution/issues/2105)), `I_I_AccessCodeFromList` ([#1908](https://github.com/chairemobilite/evolution/issues/1908)), `HH_F_AtLeastOnePersonDidTrips` ([#2091](https://github.com/chairemobilite/evolution/issues/2091))
- Add unique ID to all widgets (fixes [#1875](https://github.com/chairemobilite/evolution/issues/1875))
- Show household driver number on person panel (fixes [#1986](https://github.com/chairemobilite/evolution/issues/1986))

### Changed

### Deprecated

### Removed

### Fixed

- Rename audits to capitalize first char (fixes [#2077](https://github.com/chairemobilite/evolution/issues/2077))

### Security

### Dependency updates

Nodejs:

* Morgan: 1.12.0 => 1.12.1
* dompurify: 3.4.13 => 3.4.16

Python: 

* pyjwt: 2.13.0 => 2.15.0
* urllib3: 2.7.0 => 2.8.0

## [0.6.5] - 2026-09-28

### Added

- Audits: new audit checks: `HM_W_PreAddressAndHomeAddressEdited` ([#1976](https://github.com/chairemobilite/evolution/issues/1976)), `VP_W_ActivityLessThan30MinDurationPossibleMismatch` ([#1978](https://github.com/chairemobilite/evolution/issues/1978)), `J_W_DepartureOfDayNotHomeOrCompatibleActivity`, `J_W_ArrivalOfDayNotHomeOrCompatibleActivity`, `J_W_SchoolActivityAtStartOfJourney` and `J_W_SchoolActivityAtEndOfJourney` ([#1981](https://github.com/chairemobilite/evolution/issues/1981))
- Audits: Segment: add a `stations` array for start, transfer and end stations, and display it in the Person panel (fixes [#1989](https://github.com/chairemobilite/evolution/issues/1989))
- Map widgets: configure the minimum zoom level for manual placement; defaults to 15. Can be overridden by setting the `minManualPlacementZoom` configuration property.
- Paradata: add `mapAction` and `mapZoom` columns to exported logs (fixes [#1374](https://github.com/chairemobilite/evolution/issues/1374))
- Generator: add `SurveyDefinition` and `SectionDefinition` models to validate the Sections sheet with Pydantic ([e50a1386](https://github.com/chairemobilite/evolution/commit/e50a1386825d6bfe303796ce5ea7c87c7f99718d))

### Changed

- Admin: block interview approval only when a _parent_ object is rejected (fixes [#2055](https://github.com/chairemobilite/evolution/issues/2055))

### Deprecated

### Removed

### Fixed

- Fix missing i18n labels (fixes [#2057](https://github.com/chairemobilite/evolution/issues/2057))

### Security

### Dependency updates

- Generator: add Pydantic 2.13.5

## [0.6.4] - 2026-09-22

### Added

- Audits: Add the `activityOtherSpecify` field to `VisitedPlaces` (fixes [#1973](https://github.com/chairemobilite/evolution/issues/1973))
- Audits: new audits checks: `VP_M_Activity` ([#1919](https://github.com/chairemobilite/evolution/issues/1919)), `VP_M_StartTime` and `VP_M_EndTime` ([#1918](https://github.com/chairemobilite/evolution/issues/1918)), `J_L_OnlyOneVisitedPlace`, `J_L_MadeTripsUndefinedWithTrips` ([#1914](https://github.com/chairemobilite/evolution/issues/1914)), `J_L_MadeTripsWithEmptyJourney` ([#1913](https://github.com/chairemobilite/evolution/issues/1913)), `J_L_DidNotMakeTripsButTripsPresent` ([#1912](https://github.com/chairemobilite/evolution/issues/1912)), `J_L_MadeTripsUnknownWithTrips`

### Changed

- Audits: Reviewer form now has a save button instead of continuous save (fixes [#2014](https://github.com/chairemobilite/evolution/issues/2014))
- Audits: Show audits beside their respective objects in interview summary (fixes [#2015](https://github.com/chairemobilite/evolution/issues/2015))

### Deprecated

### Removed

### Fixed

- Audits: All survey objects can now appear in the `AuditFilter` dropdowns in the review list (fixes [#2017](https://github.com/chairemobilite/evolution/issues/2017))
- Audits: Fix the `nextPlaceCategory` audits false positives (fixes [#2019](https://github.com/chairemobilite/evolution/issues/2019) and fixes [#2029](https://github.com/chairemobilite/evolution/issues/2029))
- Audits: Accept no visited place geography when activity is a loop activity ((fixes [#2033](https://github.com/chairemobilite/evolution/issues/2033))

### Security

### Dependency updates

## [0.6.3] - 2026-09-14

### Added

- Segment: the `AnswerStatus<T>` type wraps an answer whose value is a number or a boolean with the reason there is none, so that a survey letting a respondent answer "I don't know" has somewhere to store it, `paidForParking` and `vehicleOccupancy` being the first two attributes to use it (see [#1946](https://github.com/chairemobilite/evolution/issues/1946))
- Server configuration: `registerSurveyObjectParsersModule`, `registerServerUpdateCallbacksModule`, `registerServerValidationsModule`, `registerRoleDefinitionsModule`, `registerAuditInterviewModule` and `registerValidationListFilterModule` of `evolution-backend/lib/config/serverConfigRegistry` register the path of the modules holding those functions, so a worker of the pool can load the same configuration as the server (see [#1997](https://github.com/chairemobilite/evolution/issues/1997))
- Support regex in UI tests (fixes [#1894](https://github.com/chairemobilite/evolution/issues/1894))
- New audit checks: J_L_InconsistentChronology ([#1924](https://github.com/chairemobilite/evolution/issues/1924)), T_M_OriginOrDestionation([#1922](https://github.com/chairemobilite/evolution/issues/1922)), Journey and trip closure ([#1920](https://github.com/chairemobilite/evolution/issues/1920) and [#1921](https://github.com/chairemobilite/evolution/issues/1921)), HH_W_NicknameDuplicate ([#1910](https://github.com/chairemobilite/evolution/issues/1910)), I_F_loginMethodIsXyz ([#1974](https://github.com/chairemobilite/evolution/issues/1974))

### Changed

- Interview: completing an interview no longer freezes it, and `is_frozen` no longer blocks participant or review access (fixes [#1949](https://github.com/chairemobilite/evolution/issues/1949) and [#1950](https://github.com/chairemobilite/evolution/issues/1950))
- Segment: `paidForParking` and `vehicleOccupancy` hold an `AnswerStatus`, which `Segment.create` builds from the value the questionnaire stores, a count answered as a string included, instead of failing parameter validation and dropping the segment from the audited objects and the admin review panels (fixes [#1946](https://github.com/chairemobilite/evolution/issues/1946))
- Let the `other` activity choice propose to specify the activity (fixes [#1900](https://github.com/chairemobilite/evolution/issues/1900))
- Audits: parse corrected response once before building the objects (fixes [#2005](https://github.com/chairemobilite/evolution/issues/2005))

### Deprecated

- Passing `surveyObjectParsers`, `serverUpdateCallbacks`, `serverValidations`, `roleDefinitions`, `auditInterview` and `validationListFilter` as functions to `setProjectConfig` is deprecated: the worker pool cannot receive functions, register the modules with `serverConfigRegistry` instead (see [#1997](https://github.com/chairemobilite/evolution/issues/1997))

### Removed

### Fixed

- Audits: a worker of the pool loads the configuration modules its server registered, so a batch audit runs with the object parsers, the callbacks and the validations of the survey instead of the defaults, and no longer reports errors a single-interview audit does not (fixes [#1997](https://github.com/chairemobilite/evolution/issues/1997))
- `VisitedPlacesSection` template: the respondent can insert a visited place before the first one of the day, for example if they forgot a trip or did not start their day where they said they did. The arrival time of the place that is not the first anymore is then asked, and the `departurePlaceIsHome` answer of the journey is updated when the first place of the diary contradicts it (fixes [#1832](https://github.com/chairemobilite/evolution/issues/1832))
- Segment: `driverType` now keeps `paratransit` and `carpool`, the values the `driver` question already stores, instead of `paraTransit` and `ridesharing`, so those answers reach the model and its audits
- Admin: household and home creation errors are shown on the review summary instead of replacing the page with a generic unavailable message (fixes [#1961](https://github.com/chairemobilite/evolution/issues/1961))
- Show geography last action in review summary (fixes [#1975](https://github.com/chairemobilite/evolution/issues/1975))
- Generator: fix dictionary input types and choices (part of [#1493](https://github.com/chairemobilite/evolution/issues/1493))

### Security

### Dependency updates

- Multer: 2.2.0 => 2.3.0
- Morgan: 1.11.0 => 1.12.0

## [0.6.2] - 2026-09-09

### Added

- Paradata: add paradata events for support request opened and sent, and help popup link clicks (fixes [#1358](https://github.com/chairemobilite/evolution/issues/1358) and [#713](https://github.com/chairemobilite/evolution/issues/713))
- css: different styles for corrected (`survey-corrected`) and participant survey (`survey-participant`) allow to style those differently (fixes [#1890](https://github.com/chairemobilite/evolution/issues/1890))

### Changed

- Admin: the interview list and search results are colored and filtered by the review status derived from the review decisions, their validity column becoming a review status column (see [#16](https://github.com/chairemobilite/evolution/issues/16) and [#1891](https://github.com/chairemobilite/evolution/pull/1891))
- Admin: the interview approve/reject actions move to the top menu, replacing the legacy `is_valid`/`is_validated` buttons, and approving is not offered while an object of the interview is rejected or disagreed upon (fixes [#1777](https://github.com/chairemobilite/evolution/issues/1777))
- Admin: the review status dropdown of the interview list can keep only the interviews whose participant answered again since their last review (see [#1253](https://github.com/chairemobilite/evolution/issues/1253))
- Admin: reviewing an interview no longer freezes it, only marking it complete does (see [#1253](https://github.com/chairemobilite/evolution/issues/1253))
- Admin: the interview list follows the review status and the completion of the interviews reviewed beside it, without a page reload, the decisions of the other reviewers still needing one ([#1891](https://github.com/chairemobilite/evolution/pull/1891))
- Admin: the server refuses the approval of an interview one of its objects contradicts, a force approve being the way through (see [#1886](https://github.com/chairemobilite/evolution/issues/1886))
- Admin: clearing a force approve no longer leaves the object approved, `sv_review_decisions.decision_value` becoming nullable so that an override is stored without a vote ([#1891](https://github.com/chairemobilite/evolution/pull/1891))
- Admin: a decision taken on an object colors what it contains, an approval in green as a rejection already did in red ([#1891](https://github.com/chairemobilite/evolution/pull/1891))
- Admin: a journey without any visited place or trip no longer shows an empty review box ([#1891](https://github.com/chairemobilite/evolution/pull/1891))
- Export: the CSV and log exports of interviews carry a `review_status` column instead of the `is_valid` and `is_validated` ones (see [#1886](https://github.com/chairemobilite/evolution/issues/1886) for the objects an approved interview may still contain)
- VisitedPlace: interview shortcuts are stored as `isShortcut` instead of a uuid, so a path or usual-place shortcut no longer fails parameter validation (fixes [#1928](https://github.com/chairemobilite/evolution/issues/1928))
- Webpack: do not require `customStylesFilePath` parameter (fixes [#1895](https://github.com/chairemobilite/evolution/issues/1895))

### Deprecated

- The `is_valid` and `is_validated` interview fields are deprecated in favor of the review decisions of the `sv_review_decisions` table, nothing reading them anymore and a migration converting the existing `is_valid` values into interview-level decisions (see [#16](https://github.com/chairemobilite/evolution/issues/16))

### Removed

- Admin: the `ShowInvalidInterviews` and `HideInvalidInterviews` translations are gone with the validity filter they described, a survey needing such a toggle defining its own key ([#1891](https://github.com/chairemobilite/evolution/pull/1891))

### Fixed

- Generator: fix export of excel_to_csv boolean columns to always be "TRUE"/"FALSE" (fixes [#1743](https://github.com/chairemobilite/evolution/issues/1743))
- Routing: accept a departure time of exactly 28 hours since midnight (4am the next day) for transit summary, time/distance and accessibility map (fixes [#1930](https://github.com/chairemobilite/evolution/issues/1930))
- A deferred server update now waits for the interview update that registered it to be saved before reloading the interview, instead of possibly reading it before the save and writing that stale copy back over it (fixes [#1934](https://github.com/chairemobilite/evolution/issues/1934))
- Segments: initialize `segments` object on section entry instead of individual segment to avoid relying on key insertion order (fixes [#1943](https://github.com/chairemobilite/evolution/issues/1943))
- Admin: filtering the interview list or the audit stats by an audit coming from a parameter validation no longer fails, as the code of those audits is a slugified message and held punctuation the filter refused (fixes [#1927](https://github.com/chairemobilite/evolution/issues/1927))
- Admin: visitedPlace's arrivalTime/departureTime are correctly mapped to startTime/endTime (fixes [#1931](https://github.com/chairemobilite/evolution/issues/1931))

### Security

### Dependency updates

## [0.6.1] - 2026-08-28

### Added

- Household: reusable confirm popup, `getHouseholdMinimumAgeConfirmPopup`, to block the household section when no member reaches the new `ages.householdMinimumAge` config option (defaults to 16). Add it to the section's continue button: `confirmPopup: getHouseholdMinimumAgeConfirmPopup()` (fixes [#1858](https://github.com/chairemobilite/evolution/issues/1858)).
- Journey: add the `_skipTripDiary` questionnaire time property, that, if set to `true` will skip the trip diary sections for the corresponding journey (fixes [#1855](https://github.com/chairemobilite/evolution/issues/1855)).
- The `getSegmentNextKnownLocation`, `getSegmentPreviousKnownLocation` functions will skip unknown intermediate geographies and always return an actual location or `null` (fixes [#1862](https://github.com/chairemobilite/evolution/issues/1862))
- InputRadioNumber: support additional non-numeric choices (fixes [#1881](https://github.com/chairemobilite/evolution/issues/1881))

### Changed

- The `getSegmentNextLocation`, `getSegmentPreviousLocation`, `getCurrentSegmentOriginLocation` and `getCurrentSegmentDestinationLocation` functions may now return `unknown` if the location is answered, but does not map to a geography feature (fixes [#1862](https://github.com/chairemobilite/evolution/issues/1862))

### Deprecated

### Removed

### Fixed

- Add `inputId` to `InputMultiselect` for UI tests to properly identify the widget (fixes [#1860](https://github.com/chairemobilite/evolution/issues/1860))
- Fix legacy `interviewId` parameter in `activeInterview` admin route (fixes [#1856](https://github.com/chairemobilite/evolution/issues/1856))
- Redirect URLs returned by the `updateInterview` call do not log the participant out if it is internal, allowing in-survey redirections. (fixes [#1863](https://github.com/chairemobilite/evolution/issues/1863))
- Fix spinner in admin's interview count by day graph when the count is 0 (fixes [#1870](https://github.com/chairemobilite/evolution/issues/1870))
- Fix incomplete trip selection by selecting the first trip that has unsaved segments (fixes [#1868](https://github.com/chairemobilite/evolution/issues/1868))
- Fix incomplete trip visited place selection by selecting the first place that has unsaved data (fixes [#1876](https://github.com/chairemobilite/evolution/issues/1876))

### Security

### Dependency updates

## [0.6.0] - 2026-08-20

### Added

- Config: `randomOrderQuestions` draws a per-interview order for consecutive widget groups at interview creation and applies it in sections and grouped objects (fixes [#1746](https://github.com/chairemobilite/evolution/issues/1746)).
- Segments: show a specify text field when the respondent selects mode `other` (fixes [#1835](https://github.com/chairemobilite/evolution/issues/1835)).
- Config: Support several access code formats. Set the `accessCodeFormat` config option to one of the predefined formats (e.g. `'0000-0000'` (default), `'000-000-000'`, `'ABCD-ABCD'`, `'ABC-000-000'`) to choose your survey's format (fixes [#1668](https://github.com/chairemobilite/evolution/issues/1668)).
- Validation list: filter by several access codes at once, typed or imported from a CSV file (fixes [#1660](https://github.com/chairemobilite/evolution/issues/1660)).
- **Generator Excel to CSV copy**: Generator can now write one CSV file per Excel sheet in a `<Name_Excel_File>_csv` folder next to the Excel file, making Excel changes easier to review in git diffs. To enable it, add `copy_excel_to_csv: true` under `enabled_scripts` in your `generatorConfig.yaml` (fixes [#1580](https://github.com/chairemobilite/evolution/issues/1580)).
- **CSS refresh in dev mode**: Changes to `.scss` files are automatically picked up by `yarn build:dev` and apply after a page reload (fixes [#1403](https://github.com/chairemobilite/evolution/issues/1403)). Survey projects that want the same: see [#1407](https://github.com/chairemobilite/evolution/pull/1407) for the webpack modifications.
- Added `maxAccessEgressTravelTimeMinutes` and `walkingSpeedKmPerHour` to accessibility map calculation parameters ([#1379](https://github.com/chairemobilite/evolution/pull/1379))
- Added utility functions for webpack generation in evolution-frontend: `createParticipantWebpackConfig` and `createAdminWebpackConfig`. The example projects implement this approach. Projects should consider using those for simlicity. ([#1405](https://github.com/chairemobilite/evolution/issues/1405))
- **Generator custom labels support**: Widget generation can now import and use custom labels, allowing label overrides without a full custom widget. In the `Widgets` Excel sheet, set this in the `parameters` column: `customLabels={{yourCustomLabelsKey}}` (fixes [#1035](https://github.com/chairemobilite/evolution/issues/1035))
- **Generator widget suffix labels**: In the `Widgets` Excel sheet, for `inputType=String` and `inputType=Number`, you can set `suffixLabel=sectionName:valueSuffix` in the `parameters` column to display a translatable suffix label on the right side of the input (fixes [#1241](https://github.com/chairemobilite/evolution/issues/1241)).
- **Generator built-in widgets**: In the `Widgets` Excel sheet, set `inputType=BuiltIn` and add `builtInFunction={{yourBuiltInFunctionName}}` in the `parameters` column (Part [#902](https://github.com/chairemobilite/evolution/issues/902)).
- **Generator conditionals context tokens**: Conditional `path` values can now include `${currentJourney}`, `${currentTrip}`, `${currentSegment}`, and `${currentVisitedPlace}` tokens (in addition to `${currentPerson}`) so generated conditionals can target the “current” OD survey objects (fixes [#1081](https://github.com/chairemobilite/evolution/issues/1081)).
- Added the `WidgetConfigFactory` and `SectionConfigFactory` interfaces that can be implemented to provide builtin widgets and features. These interfaces are expected to return the complete section and widget configurations necessary for the builtin feature. (commit [f2ade4d](https://github.com/chairemobilite/evolution/commit/f2ade4d1e3e69b13e30e851d034b751e1955efc9))
- Segment section configuration accepts additional widget names as an array of strings in the `additionalSegmentWidgetNames` property. The widgets need to be defined in the survey and will be added after the mode questions (#1345). It also includes the option to ask who was driving a vehicle, with the `askSegmentDriver` boolean option (fixes [#1434](https://github.com/chairemobilite/evolution/issues/1434)).
- Segment section configuration can set an array of fields representing geolocalization by setting the `fieldsWithGeojsonPoint` property. (fixes [#1603](https://github.com/chairemobilite/evolution/issues/1603)).
- Segment section configuration supports a category/mode mapping to fine-tune surveys (fixes [#1658](https://github.com/chairemobilite/evolution/issues/1658)).
- Added various builtin audit checks: home in survey area, survey contactEmail and helpContactEmail validation, missing home, mismatched household members and declared count, missing or invalid vehicle count
- Added `platform`, `os`, `browser` and `language` fields to each record of the exported paradata (fixes [#1395](https://github.com/chairemobilite/evolution/issues/1395))
- Config: Added the `workingAge` (default to 15) and `schoolMandatoryAge` (default to 15) configuration options, used to show various questions about work or school in the household sections (commit [0014238](https://github.com/chairemobilite/evolution/commit/0014238cf7a111fccac067b7fe50ba50291b2ce7)).
- OD survey helpers: new helper functions available directly in survey: 
  - `isStudentFromSchoolType` (commit [e742efa](https://github.com/chairemobilite/evolution/commit/55d89bbaa7d11eb533cd38c639bdde742efa94b3e42f4a1a28471ed671f9ee567654aa9a90c59e52))
  - `hasOrUnknownDrivingLicense` (commit [b5e8171](https://github.com/chairemobilite/evolution/commit/b5e81716ab620876a7fbd5661c23d786fbfcc699))
  - `getCarsharingMembersCount` (commit [33353d9](https://github.com/chairemobilite/evolution/commit/33353d901fd0d71ba370d93a3de520f80e22f9a5))
  - `getPotentialDrivers`  (commit [95e198d](https://github.com/chairemobilite/evolution/commit/95e198db3854771ad1b09886e72a0392dbb2a604))
  - `isLoopActivity` (commit [26cdb7e](https://github.com/chairemobilite/evolution/commit/26cdb7e92e8fa539d57c9d00439aacdbd97512bc))
  - `getFirstIncompleteVisitedPlace` (commit [600bb6e](https://github.com/chairemobilite/evolution/commit/600bb6ea2f019dc07400440f84c380d1f4cc1dce))
  - `reconcileVisitedPlaces` (commit [cb1e699](https://github.com/chairemobilite/evolution/commit/cb1e699ba27534c8056597045012e5e7af2157e9))
  - `deleteVisitedPlace` (commit [fd6e33b](https://github.com/chairemobilite/evolution/commit/fd6e33bfa36c16b741469b30dd5ca90ef1948083))
  - `insertEmptyVisitedPlace`/`insertVisitedPlace` (commits [481c0ba](https://github.com/chairemobilite/evolution/commit/481c0ba5ff600baddd1aed9269cc03f4d85507ae) and [1bb4428](https://github.com/chairemobilite/evolution/commit/1bb4428e5782301d902c6de8825ee459b62182e3))
  - `getHomeAddressOneLine` (commit [3b28f45](https://github.com/chairemobilite/evolution/commit/3b28f454515445b4b438bfcb6cf00e1a8fffcde9))
  - `shouldShowTripsAndPlacesSections` (commit [852a240](https://github.com/chairemobilite/evolution/commit/852a240a98d3c3a92197fe9684102df1326545f4))
  - `getJourneyContextFromPath`, `getTripContextFromPath`, `getVisitedPlaceContextFromPath`, `getSegmentContextFromPath` to get all objects in the interview from the path (fixes [#1538](https://github.com/chairemobilite/evolution/issues/1538))
  - `getCurrentJourneyId`, `getCurrentTripId`, `getCurrentSegmentId`, `getCurrentVisitedPlaceId` to extract current context ids from a widget path or from the interview’s active ids (commits [92f001e](https://github.com/chairemobilite/evolution/commit/92f001ef347195dce28a806280dfbfe508ca698d) and [492ce647](https://github.com/chairemobilite/evolution/commit/492ce6478bb82610523428136dbc231e79fbec1f))
  - `getVisitedPlaceDescription` (commit [d203578](https://github.com/chairemobilite/evolution/commit/d20357804046c1691278b97a5fd9caa74a2d587a))
  - `isUsualActivity` (commit [83e0bf4](https://github.com/chairemobilite/evolution/commit/83e0bf49d6b1d6f59c41a703dcc746195393527d))
- Added a `visitedPlaces` section configuration, which includes activity, location, shortcuts, on the road, next place category questions, as well as save/cancel/delete buttons with the  `VisitedPlacesSectionFactory` class (fixes [#1437](https://github.com/chairemobilite/evolution/issues/1437), [#1069](https://github.com/chairemobilite/evolution/issues/1069), [#1435](https://github.com/chairemobilite/evolution/issues/1435), [#1436](https://github.com/chairemobilite/evolution/issues/1436), [#1455](https://github.com/chairemobilite/evolution/issues/1455), [#1484](https://github.com/chairemobilite/evolution/issues/1484), [#1485](https://github.com/chairemobilite/evolution/issues/1485))
- Provide a `VisitedPlacesSection` template to be used in the UI to display visited places. The template can be used by the `visitedPlaces` name in the `template` property of a section's configuration (fixes [#1446](https://github.com/chairemobilite/evolution/issues/1446)).
- The `getFormattedDate` widget factory option now takes an optional options parameter to fine-tune the desired format of the date (commit [8dbd493](https://github.com/chairemobilite/evolution/commit/8dbd4938c1dd4f5466a8c19b3b90f934e63b953f))
- Add a `QuestionnaireConfiguration` type, that allows to configure an optional trip diary (which can include a visited places and segments sections). The `QuestionnaireFactory` class receives the configuration and returns the builtin widgets and sections from config. (commit [be226aa](https://github.com/chairemobilite/evolution/commit/be226aab8ad8f84b027a380dd90af70e2989e62d)).
- **Generator conditional hidden values**: In the `Conditionals` Excel sheet, you can now set an optional `value_when_hidden` so a value is applied when the conditional hides the question (fixes [#979](https://github.com/chairemobilite/evolution/issues/979)).
- **Generator section conditionals**: The `Sections` Excel sheet supports optional `enable_conditional` and `completion_conditional` columns. Set them to a conditional name from the `Conditionals` sheet (generated as `conditionals.<name>`) or to a custom conditional whose name ends with `CustomConditional` (generated as `customConditionals.<name>`). When omitted, the generator keeps the previous defaults (`true` or `isSectionCompleted` with the previous or current section as appropriate). (fixes [#997](https://github.com/chairemobilite/evolution/issues/997)).
- **Generator selective script generation**: The generator now accepts a `--only` command-line argument to generate only specified scripts (e.g., widgets, conditionals, labels) instead of everything (fixes [#1601](https://github.com/chairemobilite/evolution/issues/1601))
- **Experimental** Add a `selectFeature` input type that takes a geojson point feature collection and sorts them in a select widget by proximity to a reference geography in the survey (fixes [#1604](https://github.com/chairemobilite/evolution/issues/1604))

### Changed

- **BREAKING**: Age thresholds in survey project configuration must now be nested under `ages` instead of top-level keys (for example, use `ages: { adultAge: 18, drivingLicenseAge: 16 }` instead of `adultAge: 18`). Vehicle limits must be nested under `vehicles` (for example, `vehicles: { maxCarsPerHouseholdMember: 3 }`). See `example/demo_survey/config.js` for the updated structure.
- **BREAKING**: if using the webpack generation functions and the project has a `locales` folder, make sure an empty module file is present in the folder for build time import. An empty file named `index.js` at the root of the project's `locales` folder is enough. Webpack will replace it with the actual translations in the build. (fixes [#1426](https://github.com/chairemobilite/evolution/issues/1426))
- **BREAKING**: the `addGroupedObjects` function now returns an object of type `{ valuesByPath: Record<string, unknown>, newObjects: QuestionnaireObjectWithUuidAndSequence[] }` instead of only the values by path. Previous code can simply use the response's `valuesByPath` field to have the same data as before (commit [8f0efbf](https://github.com/chairemobilite/evolution/commit/8f0efbf03e736b050d873b4c676c38053749f489)).
- **BREAKING**: Add a second field for the `buttonActions` of the `WidgetFactoryOptions`: the previous `validateButtonAction` is now expected to simply validate without checking the section completion (to be used for grouped object for example), while the `validateButtonActionWithCompleteSection` will handle section completion as well and should be used at the end of sections (commit [52660e1](https://github.com/chairemobilite/evolution/commit/52660e16d4ff1faa217ea5b0648028c59bd8795d))
- **BREAKING**: Many builtin widgets now implement the `WidgetConfigFactory` and `SectionConfigFactory` instead of simple function calls (commit [f2ade4d](https://github.com/chairemobilite/evolution/commit/f2ade4d1e3e69b13e30e851d034b751e1955efc9)).
  - `getSwitchPersonWidgets` => `SwitchPersonWidgetsFactory`
  - `getPersonsTripsGroupConfig` => `PersonTripsGroupConfigFactory`
  - `getSegmentsGroupConfig` => `SegmentsGroupConfigFactory`
  - `getSegmentsSectionConfig` => `SegmentsSectionFactory`
- **BREAKING**: Rename the map widget's `updateDefaultValueWhenResponded` to `resetToDefaultUnlessUserInteracted` for clarity. The property applies to all map types, not just 'findPlace'. (commit [325d6ca](https://github.com/chairemobilite/evolution/commit/325d6cafe6b31e2964f95bed00999add0f1ddbae))
- **BREAKING**: The generator's `Labels` sheet in the Excel file should rename the "section" and "path" columns to "namespace" and "key", which better represents where we want the key to be (fixes [#1530](https://github.com/chairemobilite/evolution/issues/1530)).
- **BREAKING**: The generator now use the question name as translation label key instead of the path. Surveys using the generator will automatically update all label fields, but if additional label with context had been added in the "Labels" sheet to match the question's original label, these might need to be updated (fixes [#1530](https://github.com/chairemobilite/evolution/issues/1530)).
- **BREAKING**: Generator inactive widgets: `active` now behaves like a real boolean (Excel `0`/`1` included), defaults to inactive when omitted, and inactive rows stay commented-out in generated widget files instead of emitting broken code (fixes [#1597](https://github.com/chairemobilite/evolution/issues/1597)).
- **BREAKING**: Builtin widgets now only use the widget name with section as namespace as locale translation key. Any key that was overridden in the `customSurvey` namespace should be moved to the widget's namespace. (fixes [#1441](https://github.com/chairemobilite/evolution/issues/1441))
- The Google map widgets were migrated from the deprecated `@react-google-maps/api` package to `@vis.gl/react-google-maps`, which renders vector maps and uses `AdvancedMarker` (fixes [#453](https://github.com/chairemobilite/evolution/issues/453)). This uses the new Google Map ID, for which we provide a default style, but a new `GOOGLE_MAP_ID` environment variable was added if someone wants to override the default style. See `.env.example` and the [Get a Map ID](https://developers.google.com/maps/documentation/get-map-id) docs.
- Audit and survey-object factory console logs are prefixed with `[Audit]` via `AuditLog` so they can be filtered in server error logs (fixes [#1836](https://github.com/chairemobilite/evolution/issues/1836)).
- **BREAKING**: Participant-strings are not escaped in the helpers anymore, but the strings should be sanitized at render time. Any template trusting html-safe strings should now use sanitation functions like `stripUnsafeHtml` from `frontendHelpers` (fixes [#1838](https://github.com/chairemobilite/evolution/issues/1838))

### Deprecated

- `eightDigitsAccessCodeFormatter` is deprecated. Set the `accessCodeFormat` config option to `'0000-0000'` (the default) and use `accessCodeFormatter` instead (fixes [#1668](https://github.com/chairemobilite/evolution/issues/1668)).
- The evolution-frontend's `frontendHelper#getVisitedPlaceDescription` has been deprecated. Use the `getVisitedPlaceDescription` OD survey helper function from `evolution-common/lib/services/odSurvey/helpers` (commit [d203578](https://github.com/chairemobilite/evolution/commit/d20357804046c1691278b97a5fd9caa74a2d587a))
- The `InputMapPoint` widget (and the underlying `geocodeSinglePoint` helper) is deprecated in favor of `InputMapFindPlace`. `InputMapPoint` silently auto-selects the first geocoding result, which can mask wrong matches; `InputMapFindPlace` surfaces all candidates to the participant and auto-selects only when there is a single result. New surveys should use `InputMapFindPlace` for all map point inputs. (commit [59d66d7](https://github.com/chairemobilite/evolution/commit/59d66d7341c00541528e9b453d869f1c85809454))

### Removed

### Fixed

- Segments: create the first segment automatically when a trip becomes active, so its mode is asked directly instead of behind a "choose first mode" button. Added `tripHasDefinedSegments`, true when a trip has at least one segment with a non blank `mode` or `modePre`, to tell a trip the respondent started from one that only has that empty first segment (fixes [#1825](https://github.com/chairemobilite/evolution/issues/1825)).
- Fix HTML markup showing up in templates, by using the `stripHtml` function from `frontendHelpers` (fixes [#1584](https://github.com/chairemobilite/evolution/issues/1584))
- Fix confirm button placements in `TripsAndSegmentsSection` template to go below the map on small screens (fixes [#1837](https://github.com/chairemobilite/evolution/issues/1837))
- InfoMap titles can be HTML (`containsHtml`), so generator tags (`<span class="_pale _oblique">`, `style="..."`) render instead of showing as text. The visited places map widget sets this flag.
- `joinWith` now works for widgets inside a group: the next widget status is read from the group status path instead of the top-level `widgets`, so grouped widgets are joined as expected, and the dashed separator stays continuous across joined widgets (fixes [#1621](https://github.com/chairemobilite/evolution/issues/1621)).
- Allow to effectively override locales from Evolution by survey specifics with the same key. Fix is applied automatically on projects calling the `createParticipantWebpackConfig` and `createAdminWebpackConfig` webpack helpers. (fixes [#1426](https://github.com/chairemobilite/evolution/issues/1426))
- Yaml translation files generated by the generator now produce nested keys instead of '.' separated, to match Evolution's builtin format (fixes [#1529](https://github.com/chairemobilite/evolution/issues/1529))
- Fix the type of the `defaultValue` field of the `WidgetConfig#InputMapType` to be or return a geojson point feature as this is what the code really expects. (commit [a5b5534](https://github.com/chairemobilite/evolution/commit/a5b55342f79784ea3fa863bc4c462a1d6ab07cb5))
- Fix UI visibility tests for radio/checkbox widgets. (fixes [#1622](https://github.com/chairemobilite/evolution/issues/1622))
- Fix wrong interview passed to update callback when server updates the interview (fixes [#1700](https://github.com/chairemobilite/evolution/issues/1700))
- Fix UI tests by getting the objects IDs that come from the server too (fixes [#1711](https://github.com/chairemobilite/evolution/issues/1711))
- Fix widget preparation to not reset newly set values when the widget becomes visible (fixes [#1361](https://github.com/chairemobilite/evolution/issues/1361))
- Fix race condition with stale interview updates while a new interview is being fetched (fixes [#1772](https://github.com/chairemobilite/evolution/issues/1772))

### Security

- Require admin access to verify new user accounts

### Dependency updates

- Replaced `@react-google-maps/api` with `@vis.gl/react-google-maps` (and its transitive `@types/google.maps`) for the Google map widgets (fixes [#453](https://github.com/chairemobilite/evolution/issues/453))
- style-loader: 4.0.0
- lodash: 4.17.21 => 4.18.1
- @types/lodash: 4.17.21 => 4.17.23
- yargs: 17.7.2 => 18.0.0
- i18next: 25.7.4 => 26.0.6
- i18next-browser-languagedetector: 8.2.0 => 8.2.1
- i18next-fs-backend: 2.6.1 => 2.6.4
- @turf/turf: 7.3.1 => 7.3.5
- @casl/ability: 6.7.3 => 6.8.1
- @playwright/test 1.56.1 => 1.61.1
- pyjwt 2.12.0 => 2.13.0
- dompurify 3.4.11 => 3.4.12
- morgan 1.10.0 => 1.11.0
- multer 2.1.1 => 2.2.0
- In the root `package.json` add a resolution of `kdbush` to 3.0.0 to avoid compilation errors with some packages depending on a more recent version. This requirement comes from Transition, who does the same (see https://github.com/chairemobilite/transition/issues/921 to track issue to upgrade/remove `kdbush`).
- Added dependency to `i18next-intervalplural-postprocessor` 3.0.0 to support i18next [interval pluralization](https://www.i18next.com/translation-function/plurals#interval-plurals)

## [Unreleased (0.5.3)] - YYYY-MM-DD

### Added

### Changed

### Deprecated

### Removed

### Fixed

### Security

### Dependency updates

## [0.5.2] - 2026-09-29

Audits: This version of the 0.5.x branch has feature parity with Evolution's [`0.6.5` version](https://github.com/chairemobilite/evolution/blob/main/CHANGELOG.md).


## [0.5.1] - 2026-09-14

Audits: This version of the 0.5.x branch has feature parity with Evolution's [`0.6.3` version](https://github.com/chairemobilite/evolution/blob/main/CHANGELOG.md).

### Added
- Added `platform`, `os`, `browser` and `language` fields to each record of the exported paradata (#1395)

### Changed

### Deprecated

### Removed

### Fixed

### Security

- Require admin access to verify new user accounts

### Dependency updates

- Morgan: 1.10.0 => 1.12.0


## [0.5.0] - 2026-01-30

### Added

- Initial CHANGELOG.md structure
- Navigation between section is now handled through a `SectionConfig` type (see #976, _needs documentation_)
- The `startNavigate` redux action was introduced for section changes instead of `startUpdateInterview` with a `response._activeSection` (0541f0663fa9ba521d384359eacc99392c509dee)

### Changed

- BREAKING: rename `requestResponses` to `requestedFields` in the `downloadCsvFile` function call (f5d33f73b930a4ceb3741bd165a0d0b46680def4)
- BREAKING: The generator now escapes label with nicknames. Projects using this feature need to make sure to have the `lodash/escape` dependency (fe502f657335aed90c86750f4405a6a1ae13eecd)
- BREAKING: In generated surveys, the `preload` functions need to be renamed to `customPreload` (b4086b1d0ed07cd020cb6ba20d836ddf74fa5b9b)
- BREAKING: Label columns in the Excel files for the generator need to be renamed to `label::fr` and `label::en` (b4086b1d0ed07cd020cb6ba20d836ddf74fa5b9b)
- BREAKING: `responses` is renamed to `response` and `validated_date` to `corrected_response` (see ff99479a4653798d5e135bc5966d24888a8e7b79 and 2d96e3d4ed56e3e15da86723f0281be1b4d15611)
- BREAKING: The `startUpdateInterview` action call now takes named arguments instead of positional ones, for more clarity (03db104f9fea64081848d5ecbfd5b8e7074a12b2)
- BREAKING: Generator specific typescript types imported from `evolution-generator` now use the equivalent in evolution-common (59699a105f6279a7a9d6c217f36cc19853b489aa)
- Update sass stylesheets (ee6efc8a788bbc3bd00c7377957ff5e818142ff2)

### Deprecated

- Navigating to another section by calling `startUpdateInterview` with a `response._activeSection` is now deprecated, use the `startNavigate` action instead (0541f0663fa9ba521d384359eacc99392c509dee)

### Removed

### Fixed

### Security

### Dependency updates

---

## Guidelines for updating this changelog

### Types of changes

- **Added** for new features
- **Changed** for changes in existing functionality
- **Deprecated** for soon-to-be removed features
- **Removed** for now removed features
- **Fixed** for any bug fixes
- **Security** for vulnerability fixes

### Version format

- Use semantic versioning (MAJOR.MINOR.PATCH)
- MAJOR: incompatible API changes
- MINOR: backwards-compatible functionality additions
- PATCH: backwards-compatible bug fixes

### Best practices

- Keep an "Unreleased" section at the top for upcoming changes
- Add release date in YYYY-MM-DD format when publishing a version
- Group changes by type (Added, Changed, etc.)
- Write from the user's perspective
- Be concise but descriptive
- Link to issues/PRs when relevant
