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
import {
    INTERVIEW_ON_NEXT_PAGE,
    INTERVIEW_ON_PREVIOUS_PAGE,
    type InterviewPageTurn
} from '../../../../services/admin/interviewListNavigation';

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

describe('InterviewListComponent page turn', () => {
    test.each([
        {
            description: 'opens the first interview of the next page',
            direction: 'next' as InterviewPageTurn,
            closedWhileLoading: false,
            expectedOpened: ['uuid-1-0', INTERVIEW_ON_PREVIOUS_PAGE, 'uuid-1-1']
        },
        {
            description: 'opens the last interview of the previous page',
            direction: 'previous' as InterviewPageTurn,
            closedWhileLoading: false,
            expectedOpened: ['uuid-1-1', 'uuid-1-0', INTERVIEW_ON_NEXT_PAGE]
        },
        {
            description: 'opens nothing when the interview is closed while the page loads',
            direction: 'next' as InterviewPageTurn,
            closedWhileLoading: true,
            expectedOpened: undefined
        }
    ])('$description', async ({ direction, closedWhileLoading, expectedOpened }) => {
        // The second of three pages of two interviews, answered when the test says so
        let answerFetch: (response: unknown) => void = () => undefined;
        global.fetch = jest.fn(() => new Promise((resolve) => (answerFetch = resolve))) as jest.Mock;
        const onInterviewSummaryChanged = jest.fn();
        const props = {
            onInterviewSummaryChanged,
            initialSortBy: [],
            interviewListChange: jest.fn(),
            showInterviewList: true,
            validationInterview: { uuid: 'uuid-0-1' }
        };
        const { rerender } = render(<InterviewListComponent {...props} pageTurnRequest={{ direction }} />);

        // The list turns its page, then fetches it
        const { fetchData } = mockedInterviewList.mock.calls.at(-1)[0];
        let fetching: Promise<void> = Promise.resolve();
        act(() => {
            fetching = fetchData({ pageIndex: 1, pageSize: 2, filters: [], sortBy: [] });
        });
        if (closedWhileLoading) {
            rerender(<InterviewListComponent {...props} validationInterview={undefined} pageTurnRequest={undefined} />);
        }
        await act(async () => {
            answerFetch({
                status: 200,
                json: async () => ({ interviews: [{ uuid: 'uuid-1-0' }, { uuid: 'uuid-1-1' }], totalCount: 6 })
            });
            await fetching;
        });

        if (expectedOpened === undefined) {
            expect(onInterviewSummaryChanged).not.toHaveBeenCalled();
        } else {
            expect(onInterviewSummaryChanged).toHaveBeenCalledTimes(1);
            expect(onInterviewSummaryChanged).toHaveBeenCalledWith(...expectedOpened);
        }
    });
});
