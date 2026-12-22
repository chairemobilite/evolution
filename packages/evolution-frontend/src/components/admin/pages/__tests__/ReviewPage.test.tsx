/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore } from 'redux';
import ReviewPage from '../ReviewPage';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key
    }),
    withTranslation:
        () =>
            (Component: React.ComponentType<any>) =>
                (props: Record<string, unknown>) =>
                    require('react').createElement(Component, { ...props, t: (key: string) => key })
}));

// Opening an interview puts it in the store, as fetching it from the server does
jest.mock('../../../../actions/SurveyAdmin', () => ({
    startFetchCorrectedInterviewAndAudits: (uuid: string) => ({ type: 'openInterview', uuid })
}));
jest.mock('../../../../actions/Survey', () => ({
    setInterviewState: () => ({ type: 'closeInterview' })
}));

// The summary only shows its previous and next buttons, which follow the neighbours given
jest.mock('../../validations/InterviewSummary', () => ({
    __esModule: true,
    default: ({
        prevInterviewUuid,
        nextInterviewUuid,
        handleInterviewSummaryChange
    }: {
        prevInterviewUuid?: string;
        nextInterviewUuid?: string;
        handleInterviewSummaryChange: (uuid: string | null) => void;
    }) => (
        <div>
            {prevInterviewUuid && (
                <button onClick={() => handleInterviewSummaryChange(prevInterviewUuid)}>previousInterview</button>
            )}
            {nextInterviewUuid && (
                <button onClick={() => handleInterviewSummaryChange(nextInterviewUuid)}>nextInterview</button>
            )}
        </div>
    )
}));

jest.mock('../../../../services/admin/useObjectReview', () => ({
    useReviewDecisionStatusByObject: () => undefined
}));

// The filters of the list are not shown, except the completion one, a button keeping the completed interviews
jest.mock('../../validations/InterviewCompletedFilter', () => ({
    __esModule: true,
    default: ({ column }: { column: { setFilter: (value: string) => void } }) => (
        <button onClick={() => column.setFilter('true')}>keepCompleted</button>
    )
}));
jest.mock('../../validations/ReviewStatusColumnFilter', () => ({ ReviewStatusColumnFilter: () => null }));
jest.mock('../../validations/InterviewByCodeFilter', () => ({ __esModule: true, default: () => null }));
jest.mock('../../validations/InterviewByDateFilter', () => ({ __esModule: true, default: () => null }));
jest.mock('../../validations/ValidationAuditFilter', () => ({ __esModule: true, default: () => null }));
jest.mock('../../validations/InterviewByHomeGeographyFilter', () => ({ __esModule: true, default: () => null }));

// Three pages of 100 interviews, the last one holding a single interview. The interviews at an even
// position are the completed ones.
const interviewUuids = Array.from({ length: 201 }, (_, position) => `uuid-${position}`);

/** Renders the review page, with the list as the server would give it */
const renderReviewPage = async () => {
    // Interviews that left the list on the server, as when they no longer match its filters
    const leftUuids = new Set<string>();
    global.fetch = jest.fn(async (_url: string, init: { body: string }) => {
        const { pageIndex, pageSize, sortBy, ...filters } = JSON.parse(init.body);
        const filtered = interviewUuids.filter(
            (uuid, position) =>
                !leftUuids.has(uuid) && (filters['response._isCompleted'] !== 'true' || position % 2 === 0)
        );
        const sorted = sortBy[0]?.desc === true ? [...filtered].reverse() : filtered;
        return {
            status: 200,
            json: async () => ({
                interviews: sorted.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map((uuid) => ({ uuid })),
                totalCount: sorted.length
            })
        };
    }) as jest.Mock;
    const store = createStore(
        (state: { survey: { interview?: { uuid: string } } } = { survey: {} }, action: any) =>
            action.type === 'openInterview'
                ? { survey: { interview: { uuid: action.uuid } } }
                : action.type === 'closeInterview'
                    ? { survey: {} }
                    : state
    );
    render(
        <Provider store={store}>
            <ReviewPage />
        </Provider>
    );
    const expectOpen = (uuid: string) => waitFor(() => expect(store.getState().survey.interview?.uuid).toEqual(uuid));
    const listButtonOf = (uuid: string) => document.getElementById(`interviewButtonList_${uuid}`);
    const openFromList = async (uuid: string) => {
        await waitFor(() => expect(listButtonOf(uuid)).not.toBeNull());
        fireEvent.click(listButtonOf(uuid)!);
        await expectOpen(uuid);
    };
    const goTo = async (button: 'nextInterview' | 'previousInterview', expectedUuid: string) => {
        fireEvent.click(screen.getByText(button));
        await expectOpen(expectedUuid);
    };
    return { leftUuids, store, listButtonOf, openFromList, goTo };
};

describe('ReviewPage navigation between interviews', () => {
    // Each step renders the list of 100 interviews again, which takes longer than the default
    // timeout when the other test suites run alongside
    jest.setTimeout(30000);

    test('Turns the pages of the list with the next and previous buttons, each time they are asked to', async () => {
        const { openFromList, goTo } = await renderReviewPage();

        // Next from the last interview of the first page turns to the second page
        await openFromList('uuid-99');
        await goTo('nextInterview', 'uuid-100');
        await goTo('nextInterview', 'uuid-101');

        // Next from the last interview of the second page turns the page again in the same direction,
        // to the last interview of the list
        await openFromList('uuid-199');
        await goTo('nextInterview', 'uuid-200');
        expect(screen.queryByText('nextInterview')).toBeNull();

        // Previous turns back, then next turns again to the same position as before, then previous
        // turns back again, without opening any interview from the list in between
        await goTo('previousInterview', 'uuid-199');
        await goTo('nextInterview', 'uuid-200');
        await goTo('previousInterview', 'uuid-199');
        await goTo('previousInterview', 'uuid-198');
    });

    test('Follows the filtered list, once filtered with the open interview on the page shown', async () => {
        const { listButtonOf, openFromList, goTo } = await renderReviewPage();
        await openFromList('uuid-98');

        fireEvent.click(screen.getByText('keepCompleted'));
        // The first page of the filtered list holds the interviews 0, 2, ... 198
        await waitFor(() => expect(listButtonOf('uuid-198')).not.toBeNull());

        await goTo('nextInterview', 'uuid-100');
        await goTo('nextInterview', 'uuid-102');
        await goTo('previousInterview', 'uuid-100');
        await goTo('previousInterview', 'uuid-98');
        await goTo('previousInterview', 'uuid-96');
    });

    test('Drops the neighbours, once sorted anew with the open interview out of the page shown', async () => {
        const { listButtonOf, openFromList } = await renderReviewPage();
        await openFromList('uuid-99');
        expect(screen.getByText('nextInterview')).not.toBeNull();

        // Sorts by descending date: the first page now holds the interviews 200 to 101
        const dateSortButtons = screen.getByText('admin:interviewByDateFilter:title').parentElement!.querySelectorAll('a');
        fireEvent.click(dateSortButtons[1]);
        await waitFor(() => expect(listButtonOf('uuid-200')).not.toBeNull());

        // Interview 99 is somewhere else in the new order, which the page shown does not tell
        await waitFor(() => expect(screen.queryByText('nextInterview')).toBeNull());
        expect(screen.queryByText('previousInterview')).toBeNull();
    });

    test('Opens nothing at the edge of a page, once the list changed on the server', async () => {
        const { leftUuids, store, listButtonOf, openFromList } = await renderReviewPage();
        await openFromList('uuid-99');

        // An interview of the first page leaves the list, so that position 100 now holds interview 101
        leftUuids.add('uuid-50');
        fireEvent.click(screen.getByText('nextInterview'));
        await waitFor(() => expect(listButtonOf('uuid-101')).not.toBeNull());

        // The list shows the next page, where the reviewer chooses, and interview 99 stays open
        await waitFor(() => expect(screen.queryByText('nextInterview')).toBeNull());
        expect(screen.queryByText('previousInterview')).toBeNull();
        expect(store.getState().survey.interview?.uuid).toEqual('uuid-99');
    });
});
