/*
 * Copyright 2025, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React, { JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCheck,
    faTimes,
    faCircleUser,
    faBus,
    faIdCard,
    faCarSide,
    faBicycle,
    faChevronDown,
    faChevronRight
} from '@fortawesome/free-solid-svg-icons';
import { _isBlank } from 'chaire-lib-common/lib/utils/LodashExtensions';
import { secondsSinceMidnightToTimeStr, toXXhrYYminZZsec } from 'chaire-lib-common/lib/utils/DateTimeUtils';
import { roundToDecimals } from 'chaire-lib-common/lib/utils/MathUtils';
import steeringWheelSvg from '../../../assets/images/admin/steering-wheel-solid.svg';
import { Person } from 'evolution-common/lib/services/baseObjects/Person';
import { Journey } from 'evolution-common/lib/services/baseObjects/Journey';
import { VisitedPlace } from 'evolution-common/lib/services/baseObjects/VisitedPlace';
import { Trip } from 'evolution-common/lib/services/baseObjects/Trip';
import { Segment } from 'evolution-common/lib/services/baseObjects/Segment';
import { getAnswerValue } from 'evolution-common/lib/services/baseObjects/attributeTypes/AnswerStatus';
import { getAnswerDisplayString } from '../../../services/display/answerStatusHelper';
import { AuditForObject, AuditsByObject } from 'evolution-common/lib/services/audits/types';
import { getActivityIcon } from 'evolution-common/lib/services/questionnaire/sections/visitedPlaces/activityIconMapping';
import { getModeIcon } from 'evolution-common/lib/services/questionnaire/sections/segments/modeIconMapping';
import type { Activity } from 'evolution-common/lib/services/odSurvey/types';
import { VisitedPlaceDecorator } from '../../../services/surveyObjectDecorators/VisitedPlaceDecorator';
import AuditDisplay from '../AuditDisplay';
import { SurveyObjectBox } from './SurveyObjectBox';
import { LastActionWidget } from './LastActionWidget';
import { JourneyItemLine } from './JourneyItemLine';
import {
    getInheritedStatusForDisplay,
    type InheritedReviewDisplayStatus
} from '../../../services/admin/reviewDecisionStatusHelper';
import { useReviewDecisionStatusByObject } from '../../../services/admin/useObjectReview';

const ObjectAudits = ({ audits, showAuditErrorCode }: { audits?: AuditForObject[]; showAuditErrorCode?: boolean }) =>
    audits && audits.length > 0 ? <AuditDisplay audits={audits} showAuditErrorCode={showAuditErrorCode} /> : null;

/**
 * Entry station, intermediate transfers and exit station, in order.
 * @param segment Segment being summarized
 * @param label Translated label for the station list
 */
const transitStationSummary = (segment: Segment, label: string): string | undefined => {
    const stations = segment.stations;
    if (stations === undefined || stations.length === 0) {
        return undefined;
    }
    return `(${label}: ${stations.join(' -> ')})`;
};

/**
 * Who was driving, for a car passenger segment.
 * A household member is shown with the same person index as that person's panel.
 * The title is the person id.
 * Another driver type is shown with its translated label.
 * @param segment Segment being summarized
 * @param t Translation function of the admin namespace
 * @param personIndexByUuid Person index shown on each person panel, keyed by person id
 * @returns The driver, or undefined when the question has no answer: a missing answer
 * that is required is reported by an audit
 */
const carPassengerDriverSummary = (
    segment: Segment,
    t: TFunction,
    personIndexByUuid: { [personUuid: string]: number } | undefined
): JSX.Element | undefined => {
    if (_isBlank(segment.driverType)) {
        return undefined;
    }
    const driverLabel = t('interviewStats.labels.segment.driverType');
    if (segment.driverType !== 'householdMember') {
        return <>({`${driverLabel}: ${t(`interviewStats.labels.driverTypeValues.${segment.driverType}`)}`})</>;
    }
    const personIndex = segment.driverUuid !== undefined ? personIndexByUuid?.[segment.driverUuid] : undefined;
    const personNumber = personIndex !== undefined ? personIndex : '?';
    return (
        <>
            {`(${driverLabel}: `}
            <span title={segment.driverUuid}>{personNumber}</span>
            {')'}
        </>
    );
};

/**
 * Yes or no for an answered boolean, or the label of the answer status otherwise.
 * @param answer Boolean answer, possibly wrapped in an answer status
 * @param t Translation function
 */
const booleanAnswerSummary = (answer: Segment['paidForParking'], t: TFunction): string => {
    const value = getAnswerValue(answer);
    if (value === true) {
        return t('survey:Yes');
    }
    if (value === false) {
        return t('survey:No');
    }
    return getAnswerDisplayString(answer, t);
};

/**
 * Translated gender or sex assigned at birth of a person.
 * With an age, the `_interval` label of the value lets each language and survey
 * name it by age range (girl or woman, for example), with i18next interval
 * plurals. Without an age, or for an age outside these ranges, the label of
 * the value is used.
 * @param value Gender or sex assigned at birth
 * @param age Age of the person, in years
 * @param t Translation function of the admin namespace
 */
const genderLabel = (value: string, age: number | undefined, t: TFunction): string =>
    age === undefined
        ? t(`interviewStats.labels.genderAndSexValues.${value}`)
        : t(`interviewStats.labels.genderAndSexValues.${value}_interval`, { postProcess: 'interval', count: age });

/**
 * Bird speed of a trip with its unit, rounded to one decimal.
 * A distance travelled in a duration of 0 gives the infinity sign.
 * @param trip Trip being summarized
 * @returns The speed to display, or undefined when it cannot be calculated: a missing duration or
 * geography, or no distance travelled in a duration of 0
 */
const birdSpeedSummary = (trip: Trip): string | undefined => {
    const birdSpeedKph = trip.getBirdSpeedKph();
    if (birdSpeedKph !== undefined) {
        return `${roundToDecimals(birdSpeedKph, 1)} km/h`;
    }
    const birdDistanceMeters = trip.getBirdDistanceMeters();
    const isInfinite = trip.getDurationSeconds() === 0 && birdDistanceMeters !== undefined && birdDistanceMeters > 0;
    return isInfinite ? '∞ km/h' : undefined;
};

/**
 * Bird distance of a trip with its unit: in meters under one kilometer, to compare with the
 * short distances of the audits, else in kilometers rounded to one decimal.
 * @param birdDistanceMeters Bird distance of the trip, in meters
 * @returns The distance to display
 */
const birdDistanceSummary = (birdDistanceMeters: number): string =>
    birdDistanceMeters < 1000 ? `${birdDistanceMeters} m` : `${roundToDecimals(birdDistanceMeters / 1000, 1)} km`;

export interface PersonPanelProps {
    person: Person;
    journey?: Journey;
    personId: string;
    personIndex?: number;
    /**
     * 1-based position of the person in the random order of the trip diaries, which is also the
     * order of the person selector. Undefined when the person is not in that order.
     */
    personRandomSequenceNumber?: number;
    /** Person index shown on each person panel, keyed by person id. */
    personIndexByUuid?: { [personUuid: string]: number };
    audits?: AuditForObject[];
    auditsByObject?: Partial<AuditsByObject>;
    activeTripUuid?: string;
    activePlacePath?: string;
    selectPlace: (path: string | undefined) => void;
    selectTrip: (uuid: string | undefined) => void;
    showAuditErrorCode?: boolean;
    /** Review decision inherited from the interview/household ancestors (display only). */
    inheritedStatus?: InheritedReviewDisplayStatus;
}

export const PersonPanel = ({
    person,
    journey,
    personId,
    personIndex,
    personRandomSequenceNumber,
    personIndexByUuid,
    audits,
    auditsByObject,
    activeTripUuid,
    activePlacePath,
    selectPlace,
    selectTrip,
    showAuditErrorCode,
    inheritedStatus
}: PersonPanelProps) => {
    const { t } = useTranslation(['admin']);
    const formatDuration = (durationSeconds: number) =>
        toXXhrYYminZZsec(durationSeconds, t, {
            hourUnit: 'interviewStats.labels.hourAbbr',
            minuteUnit: 'interviewStats.labels.minuteAbbr',
            secondsUnit: '',
            withSeconds: false
        });

    const journeyUuid = journey?._uuid;
    const personUuid = person._uuid;

    // Visited places and trips whose details the reviewer collapsed, by uuid
    const [collapsedItemUuids, setCollapsedItemUuids] = useState<ReadonlySet<string>>(new Set());
    // Visited places and trips that have details to collapse, filled while the items are built
    const collapsibleItemUuids: string[] = [];
    const collapseToggleOf = (itemUuid: string) => {
        collapsibleItemUuids.push(itemUuid);
        return {
            isCollapsed: collapsedItemUuids.has(itemUuid),
            onToggle: () =>
                setCollapsedItemUuids((previous) => {
                    const next = new Set(previous);
                    if (!next.delete(itemUuid)) {
                        next.add(itemUuid);
                    }
                    return next;
                })
        };
    };

    const reviewDecisionStatusByObject = useReviewDecisionStatusByObject();
    const personStatusForDisplay = getInheritedStatusForDisplay(reviewDecisionStatusByObject, {
        objectType: 'person',
        objectUuid: personUuid,
        inheritedStatus
    });
    const journeySubtreeInheritedStatus = getInheritedStatusForDisplay(reviewDecisionStatusByObject, {
        objectType: 'journey',
        objectUuid: journeyUuid,
        inheritedStatus: personStatusForDisplay
    });

    // Gender, or sex assigned at birth when the survey does not ask for the gender.
    const genderOrSex = person.gender || person.sexAssignedAtBirth;

    // Handle visited places
    const visitedPlacesStats: JSX.Element[] = [];
    const visitedPlacesArray: VisitedPlace[] = journey?.visitedPlaces || [];

    for (let i = 0, count = visitedPlacesArray.length; i < count; i++) {
        const visitedPlace: VisitedPlace = visitedPlacesArray[i];
        const visitedPlaceDecorator = new VisitedPlaceDecorator(visitedPlace);
        const visitedPlaceId = visitedPlace._uuid!;
        const visitedPlacePath = journeyUuid
            ? `response.household.persons.${personId}.journeys.${journeyUuid}.visitedPlaces.${visitedPlaceId}`
            : undefined;
        const lastAction = visitedPlace.geography?.properties?.lastAction as string | undefined;
        // The text the respondent searched for the place, when it was found with the search
        const geocodingQueryString = visitedPlace.geography?.properties?.geocodingQueryString as string | undefined;
        const activityLabel = visitedPlaceDecorator.getActivityLabel();
        const arrivalTime = visitedPlace.startTime;
        const departureTime = visitedPlace.endTime;
        const hasDetails = [visitedPlace.name, geocodingQueryString, lastAction].some((detail) => !_isBlank(detail));
        const visitedPlaceLabel = (
            <JourneyItemLine
                label={t('interviewStats.labels.visitedPlaceShortLabel', { number: i + 1 })}
                times={[arrivalTime, departureTime]
                    .filter((time): time is number => !_isBlank(time))
                    .map((time) => secondsSinceMidnightToTimeStr(time))}
                // The survey objects type the activity as any string: an unknown activity gets the default icon
                icons={
                    <img
                        src={getActivityIcon(visitedPlace.activity as Activity)}
                        alt={activityLabel}
                        title={activityLabel}
                    />
                }
                title={
                    <>
                        <strong>{activityLabel}</strong>
                        {!_isBlank(arrivalTime) &&
                            !_isBlank(departureTime) &&
                            ` – ${formatDuration(departureTime! - arrivalTime!)}`}
                    </>
                }
                details={
                    <>
                        {[visitedPlace.name, geocodingQueryString && `"${geocodingQueryString}"`]
                            .filter((detail) => !_isBlank(detail))
                            .map((detail) => (
                                <span key={detail} className="_widget">
                                    {detail}
                                </span>
                            ))}
                        <LastActionWidget lastAction={lastAction} />
                    </>
                }
                collapse={hasDetails ? collapseToggleOf(visitedPlaceId) : undefined}
            />
        );
        const isVisitedPlaceActive = Boolean(visitedPlacePath && activePlacePath === visitedPlacePath);
        const visitedPlaceStats = visitedPlacePath ? (
            <SurveyObjectBox
                key={visitedPlaceId}
                objectType="visitedPlace"
                objectUuid={visitedPlaceId}
                extraClassNames="_selectable"
                inheritedStatus={journeySubtreeInheritedStatus}
                nested
                onClick={() => selectPlace(visitedPlacePath)}
                selectableClassName="_widget"
                isActive={isVisitedPlaceActive}
            >
                {visitedPlaceLabel}
                <ObjectAudits
                    audits={auditsByObject?.visitedPlaces?.[visitedPlaceId]}
                    showAuditErrorCode={showAuditErrorCode}
                />
            </SurveyObjectBox>
        ) : (
            <SurveyObjectBox
                key={visitedPlaceId}
                objectType="visitedPlace"
                objectUuid={visitedPlaceId}
                inheritedStatus={journeySubtreeInheritedStatus}
                nested
            >
                <span className="_widget">{visitedPlaceLabel}</span>
                <ObjectAudits
                    audits={auditsByObject?.visitedPlaces?.[visitedPlaceId]}
                    showAuditErrorCode={showAuditErrorCode}
                />
            </SurveyObjectBox>
        );
        visitedPlacesStats.push(visitedPlaceStats);
    }

    // Handle trips
    const tripsStats: { startPlaceUuid?: string; element: JSX.Element }[] = [];
    const tripsArray: Trip[] = journey?.trips || [];

    for (let i = 0, count = tripsArray.length; i < count; i++) {
        const trip: Trip = tripsArray[i];
        const tripId = trip._uuid!;

        if (trip.startPlace && trip.endPlace) {
            const startAt = trip.startPlace.endTime as number;
            const endAt = trip.endPlace.startTime as number;
            const duration = !_isBlank(startAt) && !_isBlank(endAt) ? endAt! - startAt! : undefined;
            // Shown beside the duration, to compare with the bounds of the bird speed and short trip duration audits.
            const birdDistanceMeters = trip.getBirdDistanceMeters();
            const birdSpeed = birdSpeedSummary(trip);

            const tripSubtreeInheritedStatus = getInheritedStatusForDisplay(reviewDecisionStatusByObject, {
                objectType: 'trip',
                objectUuid: tripId,
                inheritedStatus: journeySubtreeInheritedStatus
            });

            const segmentsArray: Segment[] = trip.segments || [];
            const segmentsStats: JSX.Element[] = [];
            // A collapsed trip keeps the segments with audits, so that collapsing never hides an audit
            const hasSegmentsToCollapse = segmentsArray.some(
                (segment) => (auditsByObject?.segments?.[segment._uuid!] ?? []).length === 0
            );
            const tripCollapse = hasSegmentsToCollapse ? collapseToggleOf(tripId) : undefined;

            for (let j = 0, countJ = segmentsArray.length; j < countJ; j++) {
                const segment: Segment = segmentsArray[j];
                const segmentId = segment._uuid!;
                const segmentAudits = auditsByObject?.segments?.[segmentId];
                if (tripCollapse?.isCollapsed && (segmentAudits ?? []).length === 0) {
                    continue;
                }
                // Questions without an answer are not shown: a missing answer that is required is reported by an audit
                const segmentStats: React.ReactNode[] = [];
                if (!_isBlank(segment.mode)) {
                    if (segment.mode === 'carDriver') {
                        const carDriverAnswers = [
                            segment.vehicleOccupancy !== undefined &&
                                `${t('interviewStats.labels.segment.vehicleOccupancy')}: ${getAnswerDisplayString(segment.vehicleOccupancy, t)}`,
                            segment.paidForParking !== undefined &&
                                `${t('interviewStats.labels.segment.paidForParking')}: ${booleanAnswerSummary(segment.paidForParking, t)}`
                        ].filter((answer) => answer !== false);
                        if (carDriverAnswers.length > 0) {
                            segmentStats.push(`(${carDriverAnswers.join(' | ')})`);
                        }
                    } else if (segment.mode === 'carPassenger') {
                        const driverSummary = carPassengerDriverSummary(segment, t, personIndexByUuid);
                        if (driverSummary) {
                            segmentStats.push(<span key={`${segmentId}-driver`}>{driverSummary}</span>);
                        }
                    } else if (segment.mode === 'transitBus') {
                        if (segment.busLines && segment.busLines.length > 0) {
                            segmentStats.push(
                                `(${t('interviewStats.labels.segment.busLines')}: ${segment.busLines.join(',')})`
                            );
                        }
                    } else {
                        const stationSummary = transitStationSummary(
                            segment,
                            t('interviewStats.labels.segment.stations')
                        );
                        if (stationSummary) {
                            segmentStats.push(stationSummary);
                        }
                    }
                }
                segmentsStats.push(
                    <SurveyObjectBox
                        key={segmentId}
                        objectType="segment"
                        objectUuid={segmentId}
                        inheritedStatus={tripSubtreeInheritedStatus}
                        nested
                    >
                        {/* One block, so the mode and its details stay on the same row as the review buttons. */}
                        <div>
                            {segment.mode && (
                                <img
                                    src={getModeIcon(segment.mode)}
                                    alt=""
                                    className="admin__survey-object-box__segment-icon"
                                />
                            )}
                            <strong>{segment.mode ? t(`segments:mode:short:${segment.mode}`) : '?'}</strong>{' '}
                            <span className="_pale">{segmentStats}</span>
                        </div>
                        <ObjectAudits audits={segmentAudits} showAuditErrorCode={showAuditErrorCode} />
                    </SurveyObjectBox>
                );
            }

            const isTripActive = activeTripUuid === tripId;
            const tripStats = (
                <SurveyObjectBox
                    key={tripId}
                    objectType="trip"
                    objectUuid={tripId}
                    extraClassNames="_selectable admin__survey-object-box--indented"
                    inheritedStatus={journeySubtreeInheritedStatus}
                    nested
                    onClick={() => selectTrip(tripId)}
                    selectableClassName="_widget"
                    isActive={isTripActive}
                    selectableContent={
                        <JourneyItemLine
                            label={t('interviewStats.labels.tripShortLabel', { number: i + 1 })}
                            // The color of the trip on the map, which is the color of the person
                            icons={
                                <span
                                    className="admin__journey-item__color"
                                    style={{ backgroundColor: person._color || '#000000' }}
                                />
                            }
                            // The modes are on the lines of the segments, under the trip
                            title={[
                                duration !== undefined && <span key="duration">{formatDuration(duration)}</span>,
                                birdDistanceMeters !== undefined && (
                                    <span key="distance" title={t('interviewStats.labels.trip.birdDistance')}>
                                        {birdDistanceSummary(birdDistanceMeters)}
                                    </span>
                                ),
                                birdSpeed !== undefined && (
                                    <span key="speed" title={t('interviewStats.labels.trip.birdSpeed')}>
                                        {birdSpeed}
                                    </span>
                                )
                            ]
                                .filter((summary) => summary !== false)
                                .flatMap((summary, index) => (index === 0 ? [summary] : [' • ', summary]))}
                            collapse={tripCollapse}
                        />
                    }
                >
                    <ObjectAudits audits={auditsByObject?.trips?.[tripId]} showAuditErrorCode={showAuditErrorCode} />
                    <div
                        key="segments"
                        className={`admin__survey-object-box__segments${isTripActive ? ' _active' : ''}`}
                    >
                        {segmentsStats}
                    </div>
                </SurveyObjectBox>
            );
            tripsStats.push({ startPlaceUuid: trip.startPlace._uuid, element: tripStats });
        }
    }

    // Each trip follows the visited place it starts from, so the journey reads in order. A trip
    // whose start place is not one of the visited places of the journey is shown after them.
    const visitedPlaceUuids = new Set(visitedPlacesArray.map((visitedPlace) => visitedPlace._uuid));
    const tripsStartingAt = (visitedPlaceUuid: string | undefined) =>
        tripsStats.filter((tripStats) => tripStats.startPlaceUuid === visitedPlaceUuid).map(({ element }) => element);
    const journeyItemsStats = [
        ...visitedPlacesArray.flatMap((visitedPlace, index) => [
            visitedPlacesStats[index],
            ...tripsStartingAt(visitedPlace._uuid)
        ]),
        ...tripsStats
            .filter(({ startPlaceUuid }) => !visitedPlaceUuids.has(startPlaceUuid))
            .map(({ element }) => element)
    ];
    const areAllItemsCollapsed =
        collapsibleItemUuids.length > 0 && collapsibleItemUuids.every((itemUuid) => collapsedItemUuids.has(itemUuid));
    const journeySubtreeContent =
        journeyItemsStats.length > 0 ? (
            <>
                {collapsibleItemUuids.length > 0 ? (
                    <div className="admin__journey-collapse-all">
                        <button
                            type="button"
                            aria-expanded={!areAllItemsCollapsed}
                            onClick={() =>
                                setCollapsedItemUuids(areAllItemsCollapsed ? new Set() : new Set(collapsibleItemUuids))
                            }
                        >
                            <FontAwesomeIcon
                                icon={areAllItemsCollapsed ? faChevronRight : faChevronDown}
                                className="faIconLeft"
                            />
                            {t(
                                areAllItemsCollapsed
                                    ? 'interviewStats.labels.expandAllDetails'
                                    : 'interviewStats.labels.collapseAllDetails'
                            )}
                        </button>
                    </div>
                ) : (
                    <br />
                )}
                {journeyItemsStats}
            </>
        ) : null;
    const journeyAudits = journeyUuid ? auditsByObject?.journeys?.[journeyUuid] : undefined;
    const showJourneyBox = Boolean(journeySubtreeContent || (journeyAudits && journeyAudits.length > 0));

    return (
        <SurveyObjectBox
            key={personId}
            as="details"
            defaultOpen
            objectType="person"
            objectUuid={personUuid}
            extraClassNames="_widget_container"
            inheritedStatus={inheritedStatus}
            summary={
                <summary>
                    {personIndex || 1}.{' '}
                    {personRandomSequenceNumber !== undefined && (
                        <>
                            <span title={t('interviewStats.labels.personRandomSequence')}>
                                #{personRandomSequenceNumber}
                            </span>{' '}
                        </>
                    )}
                    <span
                        style={{
                            display: 'inline-block',
                            width: '1.2rem',
                            height: '1.2rem',
                            borderRadius: '50%',
                            backgroundColor: person._color || '#000000',
                            marginRight: '0.2rem'
                        }}
                    ></span>{' '}
                    {genderOrSex ? genderLabel(genderOrSex, person.age, t) : '?'} • {person.age ?? '?'}{' '}
                    {t('interviewStats.labels.yearsOld')}
                </summary>
            }
        >
            <span className="_widget">
                <FontAwesomeIcon icon={faCircleUser} className="faIconLeft" />
                {person.age} {t('interviewStats.labels.yearsOld')}
            </span>
            <span className="_widget">{person.gender && genderLabel(person.gender, person.age, t)}</span>
            <span className="_widget">
                {person.occupation && t(`interviewStats.labels.occupationValues.${person.occupation}`)}
            </span>
            <span className="_widget">
                {person.whoWillAnswerForThisPerson !== person._uuid
                    ? t('interviewStats.labels.proxy')
                    : t('interviewStats.labels.nonProxy')}
            </span>
            <br />

            {journey?.noWorkTripReason && (
                <>
                    <span className="_widget _pale _oblique">{t('interviewStats.labels.noWorkTripReason')}</span>
                    <span className="_widget _pale _oblique">
                        {t(`interviewStats.labels.noWorkTripReasonValues.${journey.noWorkTripReason}`)}
                    </span>
                </>
            )}

            {journey?.noSchoolTripReason && (
                <>
                    <span className="_widget _pale _oblique">{t('interviewStats.labels.noSchoolTripReason')}</span>
                    <span className="_widget _pale _oblique">
                        {t(`interviewStats.labels.noSchoolTripReasonValues.${journey.noSchoolTripReason}`)}
                    </span>
                </>
            )}

            <br />
            {getAnswerValue(journey?.didTrips) === true && (
                <span className="_widget _green">{t('interviewStats.labels.didTrips')}</span>
            )}
            {getAnswerValue(journey?.didTrips) === false && (
                <span className="_widget _green">{t('interviewStats.labels.noTrips')}</span>
            )}
            {journey?.didTrips?.status === 'dont_know' && (
                <span className="_widget _red">{t('interviewStats.labels.dontKnowTrips')}</span>
            )}
            {person.drivingLicenseOwnership === 'yes' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faCheck} />
                    <img src={steeringWheelSvg} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.drivingLicenseOwnership === 'no' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faTimes} />
                    <img src={steeringWheelSvg} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.drivingLicenseOwnership === 'dontKnow' && (
                <span className="_widget">
                    ?<img src={steeringWheelSvg} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.transitPassOwnership === 'yes' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faCheck} />
                    <FontAwesomeIcon icon={faBus} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.transitPassOwnership === 'no' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faTimes} />
                    <FontAwesomeIcon icon={faBus} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.transitPassOwnership === 'dontKnow' && (
                <span className="_widget">
                    ?<FontAwesomeIcon icon={faBus} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.carsharingMember === 'yes' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faCheck} />
                    <FontAwesomeIcon icon={faCarSide} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.carsharingMember === 'no' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faTimes} />
                    <FontAwesomeIcon icon={faCarSide} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.carsharingMember === 'dontKnow' && (
                <span className="_widget">
                    ?<FontAwesomeIcon icon={faCarSide} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.bikesharingMember === 'yes' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faCheck} />
                    <FontAwesomeIcon icon={faBicycle} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.bikesharingMember === 'no' && (
                <span className="_widget">
                    <FontAwesomeIcon icon={faTimes} />
                    <FontAwesomeIcon icon={faBicycle} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {person.bikesharingMember === 'dontKnow' && (
                <span className="_widget">
                    ?<FontAwesomeIcon icon={faBicycle} />
                    <FontAwesomeIcon icon={faIdCard} />
                </span>
            )}
            {audits && audits.length > 0 && <AuditDisplay audits={audits} showAuditErrorCode={showAuditErrorCode} />}
            {/* A journey without any visited place, trip or audit has nothing to show or review, so
                its box is omitted rather than displayed empty with review buttons. */}
            {showJourneyBox &&
                (journeyUuid ? (
                    <SurveyObjectBox
                        objectType="journey"
                        objectUuid={journeyUuid}
                        inheritedStatus={personStatusForDisplay}
                        nested
                    >
                        <ObjectAudits audits={journeyAudits} showAuditErrorCode={showAuditErrorCode} />
                        {journeySubtreeContent && <div>{journeySubtreeContent}</div>}
                    </SurveyObjectBox>
                ) : (
                    journeySubtreeContent
                ))}
        </SurveyObjectBox>
    );
};
