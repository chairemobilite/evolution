/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { InterviewStatusAttributesBase } from 'evolution-common/lib/services/questionnaire/types';
import InterviewList from '../InterviewList';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key
    }),
    withTranslation: () => (component: unknown) => component
}));

const interviewCount = 1000;

/** Rows of a page of the list, named after their position in the whole list, as the server returns them */
const rowsOfPage = (pageIndex: number, pageSize: number) =>
    Array.from({ length: pageSize }, (_, rowIndex) => ({
        uuid: `uuid-${pageIndex * pageSize + rowIndex}`
    })) as InterviewStatusAttributesBase[];

/** Renders the list, which the test moves to a page and gives the rows of that page, as if fetched */
const renderList = () => {
    const fetchData = jest.fn();
    let props: React.ComponentProps<typeof InterviewList> = {
        columns: [{ accessor: 'uuid' }],
        data: rowsOfPage(0, 100),
        fetchData,
        loading: false,
        pageCount: interviewCount / 100,
        itemCount: interviewCount,
        initialSortBy: [],
        interviewListChange: jest.fn(),
        showInterviewList: true,
        validationInterview: { uuid: 'uuid-0' } as InterviewStatusAttributesBase,
        runBatchAudits: jest.fn(),
        batchAuditLoading: false,
        batchAuditResult: null
    };
    const { rerender } = render(<InterviewList {...props} />);
    const rerenderWith = (changes: Partial<typeof props>) => {
        props = { ...props, ...changes };
        rerender(<InterviewList {...props} />);
    };
    let pageSize = 100;
    return {
        fetchData,
        rerenderWith,
        showPageSize: (newPageSize: number) => {
            const pageSizeSelect = screen
                .getAllByRole('combobox')
                .find((select) => (select as HTMLSelectElement).value === String(pageSize))!;
            fireEvent.change(pageSizeSelect, { target: { value: String(newPageSize) } });
            pageSize = newPageSize;
            rerenderWith({ data: rowsOfPage(0, pageSize), pageCount: Math.ceil(interviewCount / pageSize) });
        },
        showPage: (pageIndex: number) => {
            fireEvent.blur(screen.getByRole('spinbutton'), { target: { value: String(pageIndex + 1) } });
            rerenderWith({ data: rowsOfPage(pageIndex, pageSize) });
        }
    };
};

describe('InterviewList position to open', () => {
    test.each([
        {
            description: 'next page, from the page shown',
            pageSize: 100,
            shownPageIndex: 0,
            position: 100,
            expectedPageIndex: 1
        },
        {
            description: 'previous page, from the page shown',
            pageSize: 100,
            shownPageIndex: 3,
            position: 299,
            expectedPageIndex: 2
        },
        {
            description: 'page of the position, after browsing away from it',
            pageSize: 100,
            shownPageIndex: 5,
            position: 100,
            expectedPageIndex: 1
        },
        {
            description: 'page already shown, after browsing to it, which is fetched again',
            pageSize: 100,
            shownPageIndex: 1,
            position: 100,
            expectedPageIndex: 1
        },
        {
            // Next from interview 399, the last of page 3 with 100 interviews per page
            description: 'next page under a larger page size, when the pages align',
            pageSize: 200,
            shownPageIndex: 0,
            position: 400,
            expectedPageIndex: 2
        },
        {
            // Previous from interview 300, the first of page 3 with 100 interviews per page
            description: 'page in the middle of which the position falls under a larger page size',
            pageSize: 200,
            shownPageIndex: 0,
            position: 299,
            expectedPageIndex: 1
        },
        {
            // Next from interview 399, now in the middle of the page of 300 interviews
            description: 'page already shown under a larger page size, which is fetched again',
            pageSize: 300,
            shownPageIndex: 1,
            position: 400,
            expectedPageIndex: 1
        }
    ])('Turns to the $description', ({ pageSize, shownPageIndex, position, expectedPageIndex }) => {
        const { fetchData, rerenderWith, showPageSize, showPage } = renderList();
        if (pageSize !== 100) {
            showPageSize(pageSize);
        }
        showPage(shownPageIndex);
        fetchData.mockClear();

        rerenderWith({ positionToOpen: { position, listCount: interviewCount } });

        expect(fetchData).toHaveBeenCalledTimes(1);
        expect(fetchData).toHaveBeenCalledWith(expect.objectContaining({ pageIndex: expectedPageIndex, pageSize }));
    });

    test('Turns again for each request, even to the same position', () => {
        const { fetchData, rerenderWith } = renderList();
        // Next from interview 99, then previous from interview 100, then next from interview 99 again
        [100, 99, 100].forEach((position) => {
            fetchData.mockClear();
            // A new object for each request, as the review page gives it
            rerenderWith({ positionToOpen: { position, listCount: interviewCount } });

            const pageIndex = Math.floor(position / 100);
            expect(fetchData).toHaveBeenCalledTimes(1);
            expect(fetchData).toHaveBeenCalledWith(expect.objectContaining({ pageIndex }));
            // The fetched page opens the interview, which clears the request
            rerenderWith({ data: rowsOfPage(pageIndex, 100), positionToOpen: undefined });
        });
    });
});
