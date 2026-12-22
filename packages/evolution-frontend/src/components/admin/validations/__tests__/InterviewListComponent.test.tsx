/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { act, render } from '@testing-library/react';
import InterviewListComponent from '../InterviewListComponent';
import InterviewList from '../InterviewList';
import { getNeighbourAtPosition } from '../../../../services/admin/interviewListNavigation';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key
    }),
    withTranslation: () => (component: unknown) => component
}));

jest.mock('react-redux', () => ({
    connect: () => (component: unknown) => component
}));

jest.mock('../InterviewList', () => ({
    __esModule: true,
    default: jest.fn(() => null)
}));

jest.mock('../../../../services/admin/useObjectReview', () => ({
    useReviewDecisionStatusByObject: () => undefined
}));

const mockedInterviewList = InterviewList as unknown as jest.Mock;

/** Neighbour at a position of the list of six interviews the tests use */
const atPosition = (position: number) => getNeighbourAtPosition({ position, listCount: 6 });

/** Answer of the server with the second of three pages of two interviews */
const secondPageResponse = {
    status: 200,
    json: async () => ({ interviews: [{ uuid: 'uuid-2' }, { uuid: 'uuid-3' }], totalCount: 6 })
};

describe('InterviewListComponent position to open', () => {
    // fetch, answered when the test says so
    let answerFetch: (response: unknown) => void;
    let failFetch: (error: Error) => void;
    beforeEach(() => {
        global.fetch = jest.fn(
            () =>
                new Promise((resolve, reject) => {
                    answerFetch = resolve;
                    failFetch = reject;
                })
        ) as jest.Mock;
    });

    const props = {
        initialSortBy: [],
        interviewListChange: jest.fn(),
        showInterviewList: true,
        validationInterview: { uuid: 'uuid-1' }
    };

    /** Fetches the second page of the list, as the list does when it turns to it */
    const fetchSecondPage = () => {
        const { fetchData } = mockedInterviewList.mock.calls.at(-1)[0];
        let fetching: Promise<void> = Promise.resolve();
        act(() => {
            fetching = fetchData({ pageIndex: 1, pageSize: 2, filters: [], sortBy: [] });
        });
        return fetching;
    };

    test.each([
        {
            description: 'opens the first interview of the next page',
            position: 2,
            closedWhileLoading: false,
            expectedOpened: ['uuid-2', atPosition(1), 'uuid-3']
        },
        {
            description: 'opens the last interview of the previous page',
            position: 3,
            closedWhileLoading: false,
            expectedOpened: ['uuid-3', 'uuid-2', atPosition(4)]
        },
        {
            description: 'opens nothing when the interview is closed while the page loads',
            position: 2,
            closedWhileLoading: true,
            expectedOpened: undefined
        }
    ])('$description', async ({ position, closedWhileLoading, expectedOpened }) => {
        const onInterviewSummaryChanged = jest.fn();
        const { rerender } = render(
            <InterviewListComponent
                {...props}
                onInterviewSummaryChanged={onInterviewSummaryChanged}
                positionToOpen={{ position, listCount: 6 }}
            />
        );

        const fetching = fetchSecondPage();
        if (closedWhileLoading) {
            rerender(
                <InterviewListComponent
                    {...props}
                    onInterviewSummaryChanged={onInterviewSummaryChanged}
                    validationInterview={undefined}
                    positionToOpen={undefined}
                />
            );
        }
        await act(async () => {
            answerFetch(secondPageResponse);
            await fetching;
        });

        if (expectedOpened === undefined) {
            expect(onInterviewSummaryChanged).not.toHaveBeenCalled();
        } else {
            expect(onInterviewSummaryChanged).toHaveBeenCalledTimes(1);
            expect(onInterviewSummaryChanged).toHaveBeenCalledWith(...expectedOpened);
        }
    });

    test.each([
        {
            description: 'drops the neighbours of the open interview, out of the page received',
            page: [{ uuid: 'uuid-2' }, { uuid: 'uuid-4' }],
            expectedNeighbours: [undefined, undefined]
        },
        {
            description: 'finds the neighbours of the open interview again, on the page received',
            page: [{ uuid: 'uuid-1' }, { uuid: 'uuid-4' }],
            expectedNeighbours: [getNeighbourAtPosition({ position: 1, listCount: 5 }), 'uuid-4']
        }
    ])('Opens nothing once the list changed on the server, and $description', async ({ page, expectedNeighbours }) => {
        const onInterviewSummaryChanged = jest.fn();
        const onOpenInterviewNeighboursChanged = jest.fn();
        // The next interview of the list of six was at position 2, before an interview left the list
        render(
            <InterviewListComponent
                {...props}
                onInterviewSummaryChanged={onInterviewSummaryChanged}
                onOpenInterviewNeighboursChanged={onOpenInterviewNeighboursChanged}
                positionToOpen={{ position: 2, listCount: 6 }}
            />
        );

        const fetching = fetchSecondPage();
        await act(async () => {
            answerFetch({ status: 200, json: async () => ({ interviews: page, totalCount: 5 }) });
            await fetching;
        });

        expect(onInterviewSummaryChanged).not.toHaveBeenCalled();
        expect(onOpenInterviewNeighboursChanged).toHaveBeenCalledTimes(1);
        expect(onOpenInterviewNeighboursChanged).toHaveBeenCalledWith(...expectedNeighbours);
    });

    test.each([
        { description: 'an error of the server', answer: () => answerFetch({ status: 500 }) },
        { description: 'a failed fetch', answer: () => failFetch(new Error('network')) },
        {
            description: 'a page without the interview',
            answer: () => answerFetch({ status: 200, json: async () => ({ interviews: [], totalCount: 0 }) })
        }
    ])('Opens nothing on a later fetch of the list, after $description', async ({ answer }) => {
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
        const onInterviewSummaryChanged = jest.fn();
        render(
            <InterviewListComponent
                {...props}
                onInterviewSummaryChanged={onInterviewSummaryChanged}
                positionToOpen={{ position: 2, listCount: 6 }}
            />
        );

        const turning = fetchSecondPage();
        await act(async () => {
            answer();
            await turning;
        });
        // The reviewer then refreshes the list, which shows the page of the position
        const refreshing = fetchSecondPage();
        await act(async () => {
            answerFetch(secondPageResponse);
            await refreshing;
        });

        expect(onInterviewSummaryChanged).not.toHaveBeenCalled();
    });
});

describe('InterviewListComponent neighbours of the open interview', () => {
    const ascending = [{ id: 'response.accessCode' }];
    const descending = [{ id: 'response.accessCode', desc: true }];
    const notReviewed = [{ id: 'review_status', value: 'notReviewed' }];
    // The list first shows the interviews 0 and 1, with interview 1 open
    const firstPage = { query: { pageIndex: 0, sortBy: ascending, filters: [] }, page: ['uuid-0', 'uuid-1'] };

    test.each([
        {
            description: 'finds them again in the new order, with the interview on the page received',
            fetches: [firstPage, { query: { pageIndex: 0, sortBy: descending, filters: [] }, page: ['uuid-5', 'uuid-1'] }],
            expectedNeighbours: [
                ['uuid-0', atPosition(2)],
                ['uuid-5', atPosition(2)]
            ]
        },
        {
            description: 'drops them in the new order, without the interview on the page received',
            fetches: [firstPage, { query: { pageIndex: 0, sortBy: descending, filters: [] }, page: ['uuid-5', 'uuid-4'] }],
            expectedNeighbours: [
                ['uuid-0', atPosition(2)],
                [undefined, undefined]
            ]
        },
        {
            description: 'finds them again once the page of the new order showing the interview is received',
            fetches: [
                firstPage,
                { query: { pageIndex: 0, sortBy: descending, filters: [] }, page: ['uuid-5', 'uuid-4'] },
                { query: { pageIndex: 1, sortBy: descending, filters: [] }, page: ['uuid-3', 'uuid-2'] },
                { query: { pageIndex: 2, sortBy: descending, filters: [] }, page: ['uuid-1', 'uuid-0'] }
            ],
            expectedNeighbours: [
                ['uuid-0', atPosition(2)],
                [undefined, undefined],
                [atPosition(3), 'uuid-0']
            ]
        },
        {
            description: 'finds them again once filtered, with the interview on the page received',
            fetches: [firstPage, { query: { pageIndex: 0, sortBy: ascending, filters: notReviewed }, page: ['uuid-1', 'uuid-3'] }],
            expectedNeighbours: [
                ['uuid-0', atPosition(2)],
                [undefined, 'uuid-3']
            ]
        },
        {
            description: 'drops them once filtered, without the interview on the page received',
            fetches: [firstPage, { query: { pageIndex: 0, sortBy: ascending, filters: notReviewed }, page: ['uuid-0', 'uuid-3'] }],
            expectedNeighbours: [
                ['uuid-0', atPosition(2)],
                [undefined, undefined]
            ]
        },
        {
            description: 'keeps them when browsing another page in the same order',
            fetches: [firstPage, { query: { pageIndex: 1, sortBy: ascending, filters: [] }, page: ['uuid-2', 'uuid-3'] }],
            expectedNeighbours: [['uuid-0', atPosition(2)]]
        }
    ])('$description', async ({ fetches, expectedNeighbours }) => {
        const pages = fetches.map(({ page }) => page);
        global.fetch = jest.fn(async () => ({
            status: 200,
            json: async () => ({ interviews: pages.shift()!.map((uuid) => ({ uuid })), totalCount: 6 })
        })) as jest.Mock;
        const onOpenInterviewNeighboursChanged = jest.fn();
        render(
            <InterviewListComponent
                onInterviewSummaryChanged={jest.fn()}
                onOpenInterviewNeighboursChanged={onOpenInterviewNeighboursChanged}
                initialSortBy={ascending}
                interviewListChange={jest.fn()}
                showInterviewList={true}
                validationInterview={{ uuid: 'uuid-1' }}
            />
        );
        const { fetchData } = mockedInterviewList.mock.calls.at(-1)[0];

        for (const { query } of fetches) {
            await act(async () => {
                await fetchData({ pageSize: 2, ...query });
            });
        }

        expect(onOpenInterviewNeighboursChanged.mock.calls).toEqual(expectedNeighbours);
    });

    test('Leaves them to the interview opened, when the page received answers a position to open', async () => {
        global.fetch = jest.fn(async () => ({
            status: 200,
            json: async () => ({ interviews: [{ uuid: 'uuid-1' }, { uuid: 'uuid-2' }], totalCount: 6 })
        })) as jest.Mock;
        const onInterviewSummaryChanged = jest.fn();
        const onOpenInterviewNeighboursChanged = jest.fn();
        render(
            <InterviewListComponent
                onInterviewSummaryChanged={onInterviewSummaryChanged}
                onOpenInterviewNeighboursChanged={onOpenInterviewNeighboursChanged}
                initialSortBy={ascending}
                interviewListChange={jest.fn()}
                showInterviewList={true}
                validationInterview={{ uuid: 'uuid-1' }}
                positionToOpen={{ position: 3, listCount: 6 }}
            />
        );
        const { fetchData } = mockedInterviewList.mock.calls.at(-1)[0];

        await act(async () => {
            await fetchData({ pageIndex: 1, pageSize: 2, sortBy: ascending, filters: [] });
        });

        expect(onInterviewSummaryChanged).toHaveBeenCalledWith('uuid-2', 'uuid-1', atPosition(4));
        expect(onOpenInterviewNeighboursChanged).not.toHaveBeenCalled();
    });
});
