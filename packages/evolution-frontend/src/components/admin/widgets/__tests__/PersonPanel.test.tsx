/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { Person } from 'evolution-common/lib/services/baseObjects/Person';
import type { Journey } from 'evolution-common/lib/services/baseObjects/Journey';
import { Trip } from 'evolution-common/lib/services/baseObjects/Trip';
import type { Segment } from 'evolution-common/lib/services/baseObjects/Segment';
import type { VisitedPlace } from 'evolution-common/lib/services/baseObjects/VisitedPlace';
import { SurveyObjectsRegistry } from 'evolution-common/lib/services/baseObjects/SurveyObjectsRegistry';
import type { AuditForObject } from 'evolution-common/lib/services/audits/types';
import { PersonPanel } from '../PersonPanel';
import { SurveyObjectBox } from '../SurveyObjectBox';
import { getReviewDecisionStatusForObject } from '../../../../services/admin/reviewDecisionStatusHelper';
import { createRejectedReviewDecisionStatus } from '../../../../services/admin/__tests__/reviewDecisionStatusHelperTestUtils';
import type { InheritedReviewDisplayStatus } from '../../../../services/admin/reviewDecisionStatusHelper';

jest.mock('../../../../assets/images/admin/steering-wheel-solid.svg', () => 'steering-wheel.svg');

jest.mock('../../../../services/surveyObjectDecorators/VisitedPlaceDecorator', () => ({
    VisitedPlaceDecorator: jest.fn().mockImplementation(() => ({
        getActivityLabel: () => 'visited place'
    }))
}));

jest.mock('../../AuditDisplay', () => ({
    __esModule: true,
    default: ({ audits }: { audits?: AuditForObject[] }) =>
        audits && audits.length > 0 ? <div>{audits.map((audit) => audit.errorCode).join(' ')}</div> : null
}));

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        // A default value replaces the key, and the count of an interval plural is appended to it.
        t: (key: string, options?: string | { postProcess?: string; count?: number }) => {
            if (typeof options === 'string') {
                return options;
            }
            return options?.postProcess === 'interval' ? `${key}[${options.count}]` : key;
        }
    })
}));

jest.mock('../SurveyObjectBox', () => ({
    SurveyObjectBox: jest.fn(({ children }: { children: React.ReactNode }) => <div>{children}</div>)
}));

jest.mock('../../../../services/admin/useObjectReview', () => ({
    useReviewDecisionStatusByObject: jest.fn(() => ({}))
}));

jest.mock('../../../../services/admin/reviewDecisionStatusHelper');

const mockSurveyObjectBox = SurveyObjectBox as jest.MockedFunction<typeof SurveyObjectBox>;
const mockGetReviewDecisionStatusForObject = getReviewDecisionStatusForObject as jest.MockedFunction<
    typeof getReviewDecisionStatusForObject
>;
const personUuid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const journeyUuid = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const tripUuid = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const segmentUuid = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

/**
 * A Trip between two partial places, with its times taken from the places as TripFactory does.
 */
const createTrip = ({
    startPlace,
    endPlace,
    segments
}: {
    startPlace: Partial<VisitedPlace>;
    endPlace: Partial<VisitedPlace>;
    segments: Partial<Segment>[];
}): Trip => {
    const trip = new Trip({ _uuid: tripUuid }, new SurveyObjectsRegistry());
    trip.startPlace = startPlace as VisitedPlace;
    trip.endPlace = endPlace as VisitedPlace;
    trip.segments = segments as Segment[];
    trip.setupStartAndEndTimes();
    return trip;
};

const person = { _uuid: personUuid } as Person;
const journey = {
    _uuid: journeyUuid,
    visitedPlaces: [],
    trips: [
        createTrip({
            startPlace: { endTime: 100 },
            endPlace: { startTime: 200 },
            segments: [{ _uuid: segmentUuid, mode: 'walk' }]
        })
    ]
} as unknown as Journey;

const rejectedStatus = createRejectedReviewDecisionStatus;

const getInheritedStatus = (objectType: string, objectUuid: string): string | undefined =>
    mockSurveyObjectBox.mock.calls.find(
        ([props]) => props.objectType === objectType && props.objectUuid === objectUuid
    )?.[0].inheritedStatus;

const renderPersonPanel = (inheritedStatus?: InheritedReviewDisplayStatus) =>
    render(
        <PersonPanel
            person={person}
            journey={journey}
            personId={personUuid}
            selectPlace={jest.fn()}
            selectTrip={jest.fn()}
            inheritedStatus={inheritedStatus}
        />
    );

beforeEach(() => {
    jest.clearAllMocks();
    mockGetReviewDecisionStatusForObject.mockReturnValue(undefined);
});

describe('PersonPanel transit stations', () => {
    test.each([
        {
            mode: 'transitRRT',
            segment: { stations: ['guyConcordia', 'berriUqam', 'montmorency'] },
            expected: 'interviewStats.labels.segment.stations: guyConcordia -> berriUqam -> montmorency'
        },
        {
            mode: 'transitRegionalRail',
            segment: { stations: ['Centrale', 'Lucien-L Allier'] },
            expected: 'interviewStats.labels.segment.stations: Centrale -> Lucien-L Allier'
        },
        {
            mode: 'transitLRRT',
            segment: { stations: ['Gare Centrale', 'Brossard'] },
            expected: 'interviewStats.labels.segment.stations: Gare Centrale -> Brossard'
        },
        {
            mode: 'transitRRT',
            segment: { stations: [] },
            expected: undefined
        }
    ])('$mode', ({ mode, segment, expected }) => {
        const journeyWithStations = {
            ...journey,
            trips: [
                createTrip({
                    startPlace: { endTime: 100 },
                    endPlace: { startTime: 200 },
                    segments: [{ _uuid: segmentUuid, mode, ...segment } as Partial<Segment>]
                })
            ]
        } as unknown as Journey;

        render(
            <PersonPanel
                person={person}
                journey={journeyWithStations}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        if (expected === undefined) {
            expect(screen.queryByText(/interviewStats\.labels\.segment\.stations/)).toBeNull();
        } else {
            expect(screen.getByText(new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeTruthy();
        }
    });
});

describe('PersonPanel translated values', () => {
    // SurveyObjectBox is mocked, so the person header is rendered from the props it received.
    const renderPersonSummary = () => {
        const personBoxProps = mockSurveyObjectBox.mock.calls.find(([props]) => props.objectType === 'person')?.[0];
        return render(<>{personBoxProps && 'summary' in personBoxProps ? personBoxProps.summary : null}</>)
            .container;
    };

    test.each([
        {
            description: 'gender is shown when set',
            personAttributes: { gender: 'male', sexAssignedAtBirth: 'female' },
            expected: 'interviewStats.labels.genderAndSexValues.male'
        },
        {
            description: 'sex assigned at birth is shown without a gender',
            personAttributes: { sexAssignedAtBirth: 'female' },
            expected: 'interviewStats.labels.genderAndSexValues.female'
        },
        {
            description: 'unknown without gender and sex',
            personAttributes: {},
            expected: '?'
        },
        {
            description: 'gender of a person with an age uses the interval label of the age',
            personAttributes: { gender: 'female', age: 15 },
            expected: 'interviewStats.labels.genderAndSexValues.female_interval[15]'
        },
        {
            description: 'sex assigned at birth of a newborn uses the interval label of the age',
            personAttributes: { sexAssignedAtBirth: 'male', age: 0 },
            expected: 'interviewStats.labels.genderAndSexValues.male_interval[0]'
        }
    ])('header: $description', ({ personAttributes, expected }) => {
        render(
            <PersonPanel
                person={{ ...person, ...personAttributes } as Person}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(renderPersonSummary().textContent).toContain(`${expected} •`);
    });

    test('gender and occupation are translated in the person details', () => {
        render(
            <PersonPanel
                person={{ ...person, gender: 'female', age: 15, occupation: 'fullTimeWorker' } as Person}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(screen.getByText('interviewStats.labels.genderAndSexValues.female_interval[15]')).toBeInTheDocument();
        expect(screen.getByText('interviewStats.labels.occupationValues.fullTimeWorker')).toBeInTheDocument();
    });

    test('no trip reasons are translated', () => {
        render(
            <PersonPanel
                person={person}
                journey={{ ...journey, noWorkTripReason: 'workAtHome', noSchoolTripReason: 'holidays' } as Journey}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(screen.getByText('interviewStats.labels.noWorkTripReasonValues.workAtHome')).toBeInTheDocument();
        expect(screen.getByText('interviewStats.labels.noSchoolTripReasonValues.holidays')).toBeInTheDocument();
    });

    test('segment mode is translated with the short mode label', () => {
        renderPersonPanel();

        expect(screen.getByText('segments:mode:short:walk')).toBeInTheDocument();
    });

    test.each([
        { description: 'paid', paidForParking: { status: 'answered', value: true }, expected: 'survey:Yes' },
        { description: 'not paid', paidForParking: { status: 'answered', value: false }, expected: 'survey:No' },
        { description: 'refused', paidForParking: { status: 'refusal' }, expected: 'interviewStats.answerStatus.refusal' }
    ])('paid for parking: $description', ({ paidForParking, expected }) => {
        const journeyWithCarDriver = {
            ...journey,
            trips: [
                createTrip({
                    startPlace: { endTime: 100 },
                    endPlace: { startTime: 200 },
                    segments: [{ _uuid: segmentUuid, mode: 'carDriver', paidForParking } as Partial<Segment>]
                })
            ]
        } as unknown as Journey;

        render(
            <PersonPanel
                person={person}
                journey={journeyWithCarDriver}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(document.body.textContent).toContain(`interviewStats.labels.segment.paidForParking: ${expected})`);
    });
});

describe('PersonPanel person random sequence number', () => {
    // SurveyObjectBox is mocked, so the person header is rendered from the props it received.
    const renderPersonSummary = (personRandomSequenceNumber?: number) => {
        render(
            <PersonPanel
                person={person}
                personId={personUuid}
                personIndex={1}
                personRandomSequenceNumber={personRandomSequenceNumber}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );
        const personBoxProps = mockSurveyObjectBox.mock.calls.find(([props]) => props.objectType === 'person')?.[0];
        return render(<>{personBoxProps && 'summary' in personBoxProps ? personBoxProps.summary : null}</>)
            .container;
    };

    test('shows the position in the random order beside the person index', () => {
        const summary = renderPersonSummary(4);

        expect(summary.textContent).toMatch(/^1\. #4 /);
        expect(screen.getByTitle('interviewStats.labels.personRandomSequence')).toHaveTextContent('#4');
    });

    test('shows no number when the person is not in the random order', () => {
        const summary = renderPersonSummary(undefined);

        expect(summary.textContent).not.toContain('#');
        expect(screen.queryByTitle('interviewStats.labels.personRandomSequence')).toBeNull();
    });
});

describe('PersonPanel car passenger driver', () => {
    const driverUuid = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const otherUuid = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

    const renderPassenger = (
        segment: { driverType?: string; driverUuid?: string },
        personIndexByUuid: { [personUuid: string]: number }
    ) => {
        const journeyWithPassenger = {
            ...journey,
            trips: [
                createTrip({
                    startPlace: { endTime: 100 },
                    endPlace: { startTime: 200 },
                    segments: [{ _uuid: segmentUuid, mode: 'carPassenger', ...segment } as Partial<Segment>]
                })
            ]
        } as unknown as Journey;

        render(
            <PersonPanel
                person={person}
                journey={journeyWithPassenger}
                personId={personUuid}
                personIndexByUuid={personIndexByUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );
    };

    test.each([
        {
            description: 'household member uses the person panel index',
            segment: { driverType: 'householdMember', driverUuid },
            personIndexByUuid: { [otherUuid]: 1, [driverUuid]: 2 },
            expected: 'interviewStats.labels.segment.driverType: 2',
            title: driverUuid,
            shown: '2'
        },
        {
            description: 'unknown household member stays unknown',
            segment: { driverType: 'householdMember', driverUuid },
            personIndexByUuid: { [otherUuid]: 1 },
            expected: 'interviewStats.labels.segment.driverType: ?',
            title: driverUuid,
            shown: '?'
        },
        {
            description: 'another driver type shows its translated label',
            segment: { driverType: 'colleague' },
            personIndexByUuid: { [driverUuid]: 1 },
            expected: 'interviewStats.labels.segment.driverType: interviewStats.labels.driverTypeValues.colleague',
            title: undefined,
            shown: undefined
        }
    ])('$description', ({ segment, personIndexByUuid, expected, title, shown }) => {
        renderPassenger(segment, personIndexByUuid as { [personUuid: string]: number });

        expect(document.body.textContent).toContain(`(${expected})`);
        if (title === undefined || shown === undefined) {
            expect(screen.queryByTitle(driverUuid)).toBeNull();
        } else {
            expect(screen.getByTitle(title)).toHaveTextContent(shown);
        }
    });

    test('missing driver type is not shown', () => {
        renderPassenger({}, {});

        expect(document.body.textContent).not.toContain('interviewStats.labels.segment.driverType');
    });
});

describe('PersonPanel visited place times', () => {
    test('displays duration when visited place starts at midnight (0)', () => {
        const journeyWithMidnightPlace = {
            ...journey,
            visitedPlaces: [{ _uuid: 'place-midnight', startTime: 0, endTime: 3600 }]
        } as unknown as Journey;

        const { getByText } = render(
            <PersonPanel
                person={person}
                journey={journeyWithMidnightPlace}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(getByText(/– 1 interviewStats.labels.hourAbbr/)).toBeTruthy();
    });
});

describe('PersonPanel trip bird distance and speed', () => {
    const pointAt = (latitude: number): GeoJSON.Feature<GeoJSON.Point> => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates: [-73.6, latitude] }
    });
    // The translation mock returns the keys
    const tripLabel = 'interviewStats.labels.tripShortLabel';
    const minuteUnit = 'interviewStats.labels.minuteAbbr';
    const originGeography = pointAt(45.5);
    const destinationGeography = pointAt(45.51);

    test.each([
        {
            description: 'both geographies and a duration',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { startTime: 4200, geography: destinationGeography },
            expectedText: `${tripLabel}10 ${minuteUnit} • 1.1 km • 6.7 km/h`,
            expectedHoverTexts: [
                ['1.1 km', 'interviewStats.labels.trip.birdDistance'],
                ['6.7 km/h', 'interviewStats.labels.trip.birdSpeed']
            ]
        },
        {
            description: 'a distance in a duration of 0 has an infinite speed',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { startTime: 3600, geography: destinationGeography },
            expectedText: `${tripLabel}0 ${minuteUnit} • 1.1 km • ∞ km/h`,
            expectedHoverTexts: [
                ['1.1 km', 'interviewStats.labels.trip.birdDistance'],
                ['∞ km/h', 'interviewStats.labels.trip.birdSpeed']
            ]
        },
        {
            description: 'no distance in a duration of 0 has no speed',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { startTime: 3600, geography: originGeography },
            expectedText: `${tripLabel}0 ${minuteUnit} • 0 m`,
            expectedHoverTexts: [['0 m', 'interviewStats.labels.trip.birdDistance']]
        },
        {
            description: 'no distance in a duration has a speed of 0',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { startTime: 4200, geography: originGeography },
            expectedText: `${tripLabel}10 ${minuteUnit} • 0 m • 0 km/h`,
            expectedHoverTexts: [
                ['0 m', 'interviewStats.labels.trip.birdDistance'],
                ['0 km/h', 'interviewStats.labels.trip.birdSpeed']
            ]
        },
        {
            description: 'no arrival time has no speed',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { geography: destinationGeography },
            expectedText: `${tripLabel}1.1 km`,
            expectedHoverTexts: [['1.1 km', 'interviewStats.labels.trip.birdDistance']]
        },
        {
            description: 'a missing geography has no distance nor speed',
            startPlace: { endTime: 3600, geography: originGeography },
            endPlace: { startTime: 4200 },
            expectedText: `${tripLabel}10 ${minuteUnit}`,
            expectedHoverTexts: []
        }
    ])('$description', ({ startPlace, endPlace, expectedText, expectedHoverTexts }) => {
        const journeyWithGeographies = {
            ...journey,
            trips: [createTrip({ startPlace, endPlace, segments: [] })]
        } as unknown as Journey;

        render(
            <PersonPanel
                person={person}
                journey={journeyWithGeographies}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        // The SurveyObjectBox mock renders only its children, so the trip line is rendered from the props it received.
        const tripBoxProps = mockSurveyObjectBox.mock.calls.find(([props]) => props.objectType === 'trip')![0];
        const tripLine = 'selectableContent' in tripBoxProps ? tripBoxProps.selectableContent : undefined;
        const { container } = render(<>{tripLine}</>);
        expect(container.textContent).toEqual(expectedText);
        const hoverTextByValue = Array.from(container.querySelectorAll('span[title]')).map((element) => [
            element.textContent,
            element.getAttribute('title')
        ]);
        expect(hoverTextByValue).toEqual(expectedHoverTexts);
    });
});

describe('PersonPanel visited place line', () => {
    test('shows the label, times, activity icon and duration, then the name and the searched text', () => {
        const visitedPlace = {
            _uuid: 'place-1',
            activity: 'workUsual',
            startTime: 8 * 3600,
            endTime: 16 * 3600 + 25 * 60,
            name: 'ARTM',
            geography: {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [0, 0] },
                properties: { geocodingQueryString: 'artm montreal' }
            }
        };

        const { container } = render(
            <PersonPanel
                person={person}
                journey={{ ...journey, visitedPlaces: [visitedPlace] } as unknown as Journey}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        const placeLine = container.querySelector('.admin__journey-item')!;
        expect(placeLine.querySelector('.admin__journey-item__label')!.textContent).toEqual(
            'interviewStats.labels.visitedPlaceShortLabel'
        );
        expect(
            Array.from(placeLine.querySelectorAll('.admin__journey-item__times span')).map((time) => time.textContent)
        ).toEqual(['8:00', '16:25']);
        expect(placeLine.querySelector('img')!.getAttribute('src')).toEqual('/dist/icons/activities/work/briefcase.svg');
        const [title, details] = Array.from(placeLine.querySelector('.admin__journey-item__text')!.children);
        expect(title.textContent).toEqual(
            'visited place – 8 interviewStats.labels.hourAbbr 25 interviewStats.labels.minuteAbbr'
        );
        expect(Array.from(details.querySelectorAll('._widget')).map((detail) => detail.textContent)).toEqual([
            'ARTM',
            '"artm montreal"'
        ]);
    });
});

describe('PersonPanel segment line', () => {
    const otherSegmentUuid = '99999999-9999-4999-8999-999999999999';

    test.each([
        {
            description: 'the icon and the mode, then the answers',
            segment: { mode: 'transitBus' as const, busLines: ['24'] },
            expectedIcons: ['/dist/icons/modes/bus/bus_city.svg'],
            expectedText: 'segments:mode:short:transitBus (interviewStats.labels.segment.busLines: 24)'
        },
        {
            description: 'a car driver without occupancy nor parking answers has the mode only',
            segment: { mode: 'carDriver' as const },
            expectedIcons: ['/dist/icons/modes/car/car_driver_without_passenger.svg'],
            expectedText: 'segments:mode:short:carDriver '
        },
        {
            description: 'a car driver with the occupancy only',
            segment: { mode: 'carDriver' as const, vehicleOccupancy: { status: 'answered' as const, value: 2 } },
            expectedIcons: ['/dist/icons/modes/car/car_driver_without_passenger.svg'],
            expectedText: 'segments:mode:short:carDriver (interviewStats.labels.segment.vehicleOccupancy: 2)'
        },
        {
            description: 'a bus without lines has the mode only',
            segment: { mode: 'transitBus' as const, busLines: [] },
            expectedIcons: ['/dist/icons/modes/bus/bus_city.svg'],
            expectedText: 'segments:mode:short:transitBus '
        },
        {
            description: 'a segment without mode has ? and no icon',
            segment: {},
            expectedIcons: [],
            expectedText: '? '
        }
    ])('$description', ({ segment, expectedIcons, expectedText }) => {
        render(
            <PersonPanel
                person={person}
                journey={
                    {
                        ...journey,
                        trips: [
                            createTrip({
                                startPlace: { endTime: 100 },
                                endPlace: { startTime: 200 },
                                segments: [{ _uuid: segmentUuid, ...segment } as Partial<Segment>]
                            })
                        ]
                    } as unknown as Journey
                }
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        // The SurveyObjectBox mock renders only its children: the segment line is rendered from its props.
        const segmentBoxProps = mockSurveyObjectBox.mock.calls.find(
            ([props]) => props.objectType === 'segment' && props.objectUuid === segmentUuid
        )![0];
        const { container } = render(<>{segmentBoxProps.children}</>);
        const segmentLine = container.firstElementChild!;
        expect(segmentLine.textContent).toEqual(expectedText);
        expect(Array.from(segmentLine.querySelectorAll('img')).map((icon) => icon.getAttribute('src'))).toEqual(
            expectedIcons
        );
    });

    test('each segment of a multimodal trip has its line', () => {
        render(
            <PersonPanel
                person={person}
                journey={
                    {
                        ...journey,
                        trips: [
                            createTrip({
                                startPlace: { endTime: 100 },
                                endPlace: { startTime: 200 },
                                segments: [
                                    { _uuid: segmentUuid, mode: 'walk' },
                                    { _uuid: otherSegmentUuid, mode: 'transitBus' }
                                ]
                            })
                        ]
                    } as unknown as Journey
                }
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        const segmentBoxUuids = mockSurveyObjectBox.mock.calls
            .map(([props]) => props)
            .filter((props) => props.objectType === 'segment')
            .map((props) => props.objectUuid);
        expect(segmentBoxUuids).toEqual([segmentUuid, otherSegmentUuid]);
    });
});

describe('PersonPanel visited place lastAction', () => {
    test.each(['shortcut', 'findPlace'])('from geography (%s)', (lastAction) => {
        const visitedPlace = {
            _uuid: 'place-1',
            geography: {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [0, 0] },
                properties: { lastAction }
            }
        };

        render(
            <PersonPanel
                person={person}
                journey={
                    {
                        ...journey,
                        visitedPlaces: [visitedPlace]
                    } as unknown as Journey
                }
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(screen.getByTitle('interviewStats.labels.lastAction')).toHaveTextContent(lastAction);
    });

    test('does not show lastAction when it is missing', () => {
        render(
            <PersonPanel
                person={person}
                journey={
                    {
                        ...journey,
                        visitedPlaces: [{ _uuid: 'place-1' }]
                    } as unknown as Journey
                }
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        expect(screen.queryByTitle('interviewStats.labels.lastAction')).not.toBeInTheDocument();
    });
});

const placeUuid = 'place-1';

const auditFor = (objectType: string, objectUuid: string, errorCode: string): AuditForObject => ({
    version: 1,
    objectType,
    objectUuid,
    errorCode,
    level: 'error'
});

describe('PersonPanel journey box', () => {
    const journeyWithoutContent = { _uuid: journeyUuid, visitedPlaces: [], trips: [] } as unknown as Journey;

    test.each([
        {
            title: 'a journey with trips',
            expectedRendered: true,
            journeyToRender: journey
        },
        {
            title: 'a journey with visited places only',
            expectedRendered: true,
            journeyToRender: {
                _uuid: journeyUuid,
                visitedPlaces: [{ _uuid: placeUuid }],
                trips: []
            } as unknown as Journey
        },
        {
            title: 'a journey without visited places nor trips',
            expectedRendered: false,
            journeyToRender: journeyWithoutContent
        },
        {
            title: 'a journey whose trips have no start or end place',
            expectedRendered: false,
            journeyToRender: {
                _uuid: journeyUuid,
                visitedPlaces: [],
                trips: [{ _uuid: tripUuid }]
            } as unknown as Journey
        },
        {
            title: 'no journey',
            expectedRendered: false,
            journeyToRender: undefined
        },
        {
            title: 'a journey without places or trips but with an audit',
            expectedRendered: true,
            journeyToRender: journeyWithoutContent,
            auditsByObject: {
                journeys: { [journeyUuid]: [auditFor('journey', journeyUuid, 'J_L_JourneyNotClosed')] }
            }
        }
    ])('$title: journey box rendered is $expectedRendered', ({ expectedRendered, journeyToRender, auditsByObject }) => {
        render(
            <PersonPanel
                person={person}
                journey={journeyToRender}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
                auditsByObject={auditsByObject}
            />
        );

        const journeyBoxRendered = mockSurveyObjectBox.mock.calls.some(
            ([props]) => props.objectType === 'journey' && props.objectUuid === journeyUuid
        );
        expect(journeyBoxRendered).toBe(expectedRendered);
    });
});

describe('PersonPanel journey order', () => {
    test('shows each trip after the visited place it starts from, then trips from an unknown place', () => {
        const visitedPlaces = ['place-1', 'place-2', 'place-3'].map((_uuid) => ({ _uuid }) as VisitedPlace);
        const tripBetween = (tripId: string, startPlace: VisitedPlace, endPlace: VisitedPlace) => {
            const trip = new Trip({ _uuid: tripId }, new SurveyObjectsRegistry());
            trip.startPlace = startPlace;
            trip.endPlace = endPlace;
            return trip;
        };
        const unknownPlace = { _uuid: 'unknown-place' } as VisitedPlace;
        const firstTripUuid = '11111111-1111-4111-8111-111111111111';
        const secondTripUuid = '22222222-2222-4222-8222-222222222222';
        const tripFromUnknownPlaceUuid = '33333333-3333-4333-8333-333333333333';

        render(
            <PersonPanel
                person={person}
                journey={
                    {
                        _uuid: journeyUuid,
                        visitedPlaces,
                        // Not in the order of the places, to check that they are placed by their start place
                        trips: [
                            tripBetween(secondTripUuid, visitedPlaces[1], visitedPlaces[2]),
                            tripBetween(tripFromUnknownPlaceUuid, unknownPlace, visitedPlaces[0]),
                            tripBetween(firstTripUuid, visitedPlaces[0], visitedPlaces[1])
                        ]
                    } as unknown as Journey
                }
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        );

        const renderedJourneyItems = mockSurveyObjectBox.mock.calls
            .map(([props]) => props)
            .filter((props) => props.objectType === 'visitedPlace' || props.objectType === 'trip')
            .map((props) => props.objectUuid);
        expect(renderedJourneyItems).toEqual([
            'place-1',
            firstTripUuid,
            'place-2',
            secondTripUuid,
            'place-3',
            tripFromUnknownPlaceUuid
        ]);
    });
});

describe('PersonPanel collapse', () => {
    // The translation mock returns the keys
    const collapseAllLabel = 'interviewStats.labels.collapseAllDetails';
    const expandAllLabel = 'interviewStats.labels.expandAllDetails';
    const otherSegmentUuid = '99999999-9999-4999-8999-999999999999';
    const placeWithName = { _uuid: placeUuid, startTime: 0, endTime: 100, name: 'ARTM' };
    const journeyWithDetails = {
        _uuid: journeyUuid,
        visitedPlaces: [placeWithName],
        trips: [
            createTrip({
                startPlace: placeWithName,
                endPlace: { startTime: 200 },
                segments: [
                    { _uuid: segmentUuid, mode: 'walk' },
                    { _uuid: otherSegmentUuid, mode: 'transitBus' }
                ]
            })
        ]
    } as unknown as Journey;
    const auditsByObject = { segments: { [otherSegmentUuid]: [auditFor('segment', otherSegmentUuid, 'S_M_Mode')] } };

    const renderJourney = (journeyToRender: Journey) =>
        render(
            <PersonPanel
                person={person}
                journey={journeyToRender}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
                auditsByObject={auditsByObject}
            />
        );
    const renderedSegmentBoxUuids = () =>
        mockSurveyObjectBox.mock.calls
            .map(([props]) => props)
            .filter((props) => props.objectType === 'segment')
            .map((props) => props.objectUuid);

    test('the chevron of a visited place hides and shows its details', () => {
        renderJourney(journeyWithDetails);

        fireEvent.click(screen.getByTitle('interviewStats.labels.collapseDetails'));
        expect(screen.queryByText('ARTM')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTitle('interviewStats.labels.expandDetails'));
        expect(screen.getByText('ARTM')).toBeInTheDocument();
    });

    test('collapse all hides the place details and the segments without audits, expand all shows them', () => {
        renderJourney(journeyWithDetails);
        expect(renderedSegmentBoxUuids()).toEqual([segmentUuid, otherSegmentUuid]);

        mockSurveyObjectBox.mockClear();
        fireEvent.click(screen.getByText(collapseAllLabel));
        expect(screen.queryByText('ARTM')).not.toBeInTheDocument();
        expect(renderedSegmentBoxUuids()).toEqual([otherSegmentUuid]);

        mockSurveyObjectBox.mockClear();
        fireEvent.click(screen.getByText(expandAllLabel));
        expect(screen.getByText('ARTM')).toBeInTheDocument();
        expect(renderedSegmentBoxUuids()).toEqual([segmentUuid, otherSegmentUuid]);
    });

    test('a journey without details to collapse has no collapse button', () => {
        renderJourney({
            _uuid: journeyUuid,
            visitedPlaces: [{ _uuid: placeUuid, startTime: 0, endTime: 100 }],
            trips: [
                createTrip({
                    startPlace: { _uuid: placeUuid, endTime: 100 },
                    endPlace: { startTime: 200 },
                    segments: [{ _uuid: otherSegmentUuid, mode: 'transitBus' }]
                })
            ]
        } as unknown as Journey);

        expect(screen.queryByText(collapseAllLabel)).not.toBeInTheDocument();
        expect(screen.queryByTitle('interviewStats.labels.collapseDetails')).not.toBeInTheDocument();
    });
});

describe('PersonPanel object audits', () => {
    const journeyWithPlace = {
        _uuid: journeyUuid,
        visitedPlaces: [{ _uuid: placeUuid, startTime: 0, endTime: 3600 }],
        trips: journey.trips
    } as unknown as Journey;

    test.each([
        {
            title: 'person',
            errorCode: 'P_W_VeryOldAge',
            audits: [auditFor('person', personUuid, 'P_W_VeryOldAge')],
            auditsByObject: { persons: { [personUuid]: [auditFor('person', personUuid, 'P_W_VeryOldAge')] } }
        },
        {
            title: 'journey',
            errorCode: 'J_L_JourneyNotClosed',
            auditsByObject: { journeys: { [journeyUuid]: [auditFor('journey', journeyUuid, 'J_L_JourneyNotClosed')] } }
        },
        {
            title: 'visited place',
            errorCode: 'VP_M_Geography',
            auditsByObject: { visitedPlaces: { [placeUuid]: [auditFor('visitedPlace', placeUuid, 'VP_M_Geography')] } }
        },
        {
            title: 'trip',
            errorCode: 'T_L_TripSegmentsNotClosed',
            auditsByObject: { trips: { [tripUuid]: [auditFor('trip', tripUuid, 'T_L_TripSegmentsNotClosed')] } }
        },
        {
            title: 'segment',
            errorCode: 'S_M_Mode',
            auditsByObject: { segments: { [segmentUuid]: [auditFor('segment', segmentUuid, 'S_M_Mode')] } }
        }
    ])('shows the $title audit on that object', ({ errorCode, audits, auditsByObject }) => {
        render(
            <PersonPanel
                person={person}
                journey={journeyWithPlace}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
                audits={audits}
                auditsByObject={auditsByObject}
            />
        );

        expect(screen.getByText(errorCode)).toBeInTheDocument();
    });
});

describe('PersonPanel review decision inheritance', () => {
    test('ancestor approval propagates through the journey subtree', () => {
        renderPersonPanel('approved');

        expect(getInheritedStatus('trip', tripUuid)).toBe('approved');
        expect(getInheritedStatus('segment', segmentUuid)).toBe('approved');
    });

    test('a rejected trip stays rejected inside an approved ancestor', () => {
        mockGetReviewDecisionStatusForObject.mockImplementation((_map, objectType, objectUuid) =>
            objectType === 'trip' && objectUuid === tripUuid ? rejectedStatus('trip', tripUuid) : undefined
        );

        renderPersonPanel('approved');

        expect(getInheritedStatus('trip', tripUuid)).toBe('approved');
        expect(getInheritedStatus('segment', segmentUuid)).toBe('rejected');
    });
});

describe('PersonPanel rejection inheritance', () => {
    test('journey rejection propagates to trip and segment boxes', () => {
        mockGetReviewDecisionStatusForObject.mockImplementation((_map, objectType, objectUuid) => {
            if (objectType === 'journey' && objectUuid === journeyUuid) {
                return rejectedStatus('journey', journeyUuid);
            }
            return undefined;
        });

        renderPersonPanel();

        expect(getInheritedStatus('trip', tripUuid)).toBe('rejected');
        expect(getInheritedStatus('segment', segmentUuid)).toBe('rejected');
    });

    test('trip rejection propagates to segment but not the trip box itself', () => {
        mockGetReviewDecisionStatusForObject.mockImplementation((_map, objectType, objectUuid) => {
            if (objectType === 'trip' && objectUuid === tripUuid) {
                return rejectedStatus('trip', tripUuid);
            }
            return undefined;
        });

        renderPersonPanel();

        expect(getInheritedStatus('trip', tripUuid)).toBeUndefined();
        expect(getInheritedStatus('segment', segmentUuid)).toBe('rejected');
    });

    test('person rejection propagates to journey subtree descendants', () => {
        mockGetReviewDecisionStatusForObject.mockImplementation((_map, objectType, objectUuid) => {
            if (objectType === 'person' && objectUuid === personUuid) {
                return rejectedStatus('person', personUuid);
            }
            return undefined;
        });

        renderPersonPanel();

        expect(getInheritedStatus('trip', tripUuid)).toBe('rejected');
        expect(getInheritedStatus('segment', segmentUuid)).toBe('rejected');
    });

    test('ancestor rejection propagates through the trip subtree', () => {
        renderPersonPanel('rejected');

        expect(getInheritedStatus('trip', tripUuid)).toBe('rejected');
        expect(getInheritedStatus('segment', segmentUuid)).toBe('rejected');
    });
});
