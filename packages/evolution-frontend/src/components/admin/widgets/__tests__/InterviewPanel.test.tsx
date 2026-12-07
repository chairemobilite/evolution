/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { render } from '@testing-library/react';
import type { AuditForObject } from 'evolution-common/lib/services/audits/types';
import type { ReviewDecisionEffectiveStatus } from 'evolution-common/lib/services/reviews/types';
import { InterviewPanel } from '../InterviewPanel';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key })
}));

jest.mock('evolution-common/lib/config/project.config', () => ({
    __esModule: true,
    default: { timezone: 'America/Montreal' }
}));

jest.mock('../../AuditDisplay', () => ({
    __esModule: true,
    default: ({ audits }: { audits?: AuditForObject[] }) => (
        <div data-testid="audit-display">{audits?.map((audit) => audit.message).join(' ')}</div>
    )
}));

const mockedUseReviewDecisionStatusByObject = jest.fn();
jest.mock('../../../../services/admin/useObjectReview', () => ({
    useReviewDecisionStatusByObject: (...args: unknown[]) => mockedUseReviewDecisionStatusByObject(...args)
}));

const interviewUuid = '11111111-1111-4111-8111-111111111111';
const interview = { uuid: interviewUuid, paradata: { languages: [] } } as any;

// [effective status, expected class on the panel]
const statusCases: [ReviewDecisionEffectiveStatus | 'notReviewedAtAll', string | null][] = [
    ['approved', 'admin__survey-object-box--approved'],
    ['forceApproved', 'admin__survey-object-box--approved'],
    ['rejected', 'admin__survey-object-box--rejected'],
    ['conflict', 'admin__survey-object-box--conflict'],
    ['notReviewedAtAll', null]
];

test.each(statusCases)('the panel of a %s interview carries the class %s', (effectiveStatus, expectedClass) => {
    mockedUseReviewDecisionStatusByObject.mockReturnValue(
        effectiveStatus === 'notReviewedAtAll'
            ? undefined
            : { objectType: 'interview', objectUuid: interviewUuid, effectiveStatus, isReviewed: true }
    );

    const { container } = render(<InterviewPanel interview={interview} />);

    const details = container.querySelector('details') as HTMLDetailsElement;
    // Only the status modifier is applied: the interview panel keeps no frame of its own.
    expect(details.className).toBe(expectedClass ?? '');
});

describe('InterviewPanel travel date', () => {
    const assignedDate = '2026-12-01';
    const label = 'interviewStats.labels.daysFromInterviewStartToTravelDate';

    beforeEach(() => {
        mockedUseReviewDecisionStatusByObject.mockReturnValue(undefined);
    });

    test('shows the day of the week of the travel date', () => {
        const { container } = render(<InterviewPanel interview={{ ...interview, assignedDate }} />);

        expect(container.textContent).toContain('Tuesday');
    });

    test.each([
        {
            description: 'the next calendar day',
            startedAt: Date.parse('2026-12-02T15:00:00Z') / 1000,
            expectedDays: '-1'
        },
        {
            description: 'in the evening, when the UTC day is already the next one',
            // 2026-12-02 at 22:00 in Montreal, but 2026-12-03 in UTC
            startedAt: Date.parse('2026-12-03T03:00:00Z') / 1000,
            expectedDays: '-1'
        },
        {
            description: 'on the travel date',
            startedAt: Date.parse('2026-12-01T15:00:00Z') / 1000,
            expectedDays: '0'
        },
        {
            description: 'before a travel date assigned later',
            startedAt: Date.parse('2026-11-25T15:00:00Z') / 1000,
            expectedDays: '+6'
        }
    ])('shows the days to the travel date for an interview started $description', ({ startedAt, expectedDays }) => {
        const { container } = render(
            <InterviewPanel interview={{ ...interview, assignedDate, paradata: { languages: [], startedAt } }} />
        );

        expect(container.textContent).toContain(`${label}: ${expectedDays}`);
    });

    test.each([
        { days: 1, shownDays: '+1', expectedClass: '_strong' },
        { days: 0, shownDays: '0', expectedClass: '_strong' },
        { days: -1, shownDays: '-1', expectedClass: '_strong _green' },
        { days: -2, shownDays: '-2', expectedClass: '_strong _yellow' },
        { days: -3, shownDays: '-3', expectedClass: '_strong _orange' },
        { days: -4, shownDays: '-4', expectedClass: '_strong _red' },
        { days: -7, shownDays: '-7', expectedClass: '_strong _red' }
    ])('colors $days days to the travel date with $expectedClass', ({ days, shownDays, expectedClass }) => {
        // Noon in Montreal, `days` days before the travel date
        const startedAt = Date.parse('2026-12-01T17:00:00Z') / 1000 - days * 24 * 3600;
        const { getByText } = render(
            <InterviewPanel interview={{ ...interview, assignedDate, paradata: { languages: [], startedAt } }} />
        );

        expect(getByText(shownDays, { exact: true }).className).toEqual(expectedClass);
    });

    test.each([
        {
            description: 'positive',
            startedAt: Date.parse('2026-11-25T15:00:00Z') / 1000,
            expectedTitle: 'interviewStats.labels.travelDateAssignedLater'
        },
        {
            description: 'zero',
            startedAt: Date.parse('2026-12-01T15:00:00Z') / 1000,
            expectedTitle: 'interviewStats.labels.travelDateAssignedLater'
        },
        { description: 'negative', startedAt: Date.parse('2026-12-02T15:00:00Z') / 1000, expectedTitle: null }
    ])('explains a later assignment on hover when the days are $description', ({ startedAt, expectedTitle }) => {
        const { getByText } = render(
            <InterviewPanel interview={{ ...interview, assignedDate, paradata: { languages: [], startedAt } }} />
        );

        const days = getByText(/^[+-]?\d+$/);
        expect(days.getAttribute('title')).toEqual(expectedTitle);
    });

    test.each([
        {
            description: 'the interview start is unknown',
            assignedDate,
            startedAt: undefined
        },
        {
            description: 'the interview start is not a number',
            assignedDate,
            startedAt: NaN
        },
        {
            description: 'there is no travel date',
            assignedDate: undefined,
            startedAt: Date.parse('2026-12-02T15:00:00Z') / 1000
        },
        {
            description: 'the travel date is invalid',
            assignedDate: '2026-13-45',
            startedAt: Date.parse('2026-12-02T15:00:00Z') / 1000
        }
    ])('does not show the days to the travel date when $description', ({ assignedDate, startedAt }) => {
        const { container } = render(
            <InterviewPanel interview={{ ...interview, assignedDate, paradata: { languages: [], startedAt } }} />
        );

        expect(container.textContent).not.toContain(label);
    });
});

test.each([
    { description: 'the respondent comments', respondentComments: 'I forgot a trip', expectedText: 'I forgot a trip' },
    {
        description: 'the no comments label without comments',
        respondentComments: undefined,
        expectedText: 'interviewStats.labels.noComments'
    },
    {
        description: 'the no comments label with empty comments',
        respondentComments: '',
        expectedText: 'interviewStats.labels.noComments'
    }
])('the panel shows $description', ({ respondentComments, expectedText }) => {
    mockedUseReviewDecisionStatusByObject.mockReturnValue(undefined);

    const { getByText } = render(<InterviewPanel interview={{ ...interview, respondentComments }} />);

    expect(getByText(expectedText)).toBeTruthy();
});

test('the panel shows the respondent comments before the audits', () => {
    mockedUseReviewDecisionStatusByObject.mockReturnValue(undefined);
    const audits = [
        { objectType: 'interview', objectUuid: interviewUuid, errorCode: 'I_M_Audit', message: 'Audit message' }
    ] as AuditForObject[];

    const { getByText, getByTestId } = render(
        <InterviewPanel interview={{ ...interview, respondentComments: 'I forgot a trip' }} audits={audits} />
    );

    expect(
        getByText('I forgot a trip').compareDocumentPosition(getByTestId('audit-display')) &
            Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
});
