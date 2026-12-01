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
import type { InterviewPageTurn } from '../../../../services/admin/interviewListNavigation';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key
    }),
    withTranslation: () => (component: unknown) => component
}));

/** Rows of a page of the list, as the server would return them. */
const pageRows = (pageIndex: number) =>
    [0, 1].map((rowIndex) => ({ uuid: `uuid-${pageIndex}-${rowIndex}` })) as InterviewStatusAttributesBase[];

describe('InterviewList page turn', () => {
    test.each([
        {
            description: 'next page from the page showing the open interview',
            openPageIndex: 0,
            browsedPageIndex: 0,
            direction: 'next' as InterviewPageTurn,
            expectedPageIndex: 1
        },
        {
            description: 'previous page from the page showing the open interview',
            openPageIndex: 2,
            browsedPageIndex: 2,
            direction: 'previous' as InterviewPageTurn,
            expectedPageIndex: 1
        },
        {
            description: 'next page of the open interview, after browsing further',
            openPageIndex: 0,
            browsedPageIndex: 3,
            direction: 'next' as InterviewPageTurn,
            expectedPageIndex: 1
        },
        {
            description: 'previous page of the open interview, after browsing back',
            openPageIndex: 3,
            browsedPageIndex: 1,
            direction: 'previous' as InterviewPageTurn,
            expectedPageIndex: 2
        },
        {
            description: 'page already shown, after browsing to it, which is fetched again',
            openPageIndex: 0,
            browsedPageIndex: 1,
            direction: 'next' as InterviewPageTurn,
            expectedPageIndex: 1
        }
    ])('Turns to the $description', ({ openPageIndex, browsedPageIndex, direction, expectedPageIndex }) => {
        const fetchData = jest.fn();
        let props: React.ComponentProps<typeof InterviewList> = {
            columns: [{ accessor: 'uuid' }],
            data: pageRows(0),
            fetchData,
            loading: false,
            pageCount: 5,
            itemCount: 10,
            initialSortBy: [],
            interviewListChange: jest.fn(),
            showInterviewList: true,
            validationInterview: null,
            runBatchAudits: jest.fn(),
            batchAuditLoading: false,
            batchAuditResult: null
        };
        const { rerender } = render(<InterviewList {...props} />);
        const rerenderWith = (changes: Partial<typeof props>) => {
            props = { ...props, ...changes };
            rerender(<InterviewList {...props} />);
        };
        // Moves the list one page at a time, giving it the rows of each page as if fetched
        let pageIndex = 0;
        const browseTo = (targetPageIndex: number) => {
            while (pageIndex !== targetPageIndex) {
                const isForward = targetPageIndex > pageIndex;
                fireEvent.click(screen.getByText(isForward ? '>' : '<'));
                pageIndex += isForward ? 1 : -1;
                rerenderWith({ data: pageRows(pageIndex) });
            }
        };

        browseTo(openPageIndex);
        rerenderWith({ validationInterview: pageRows(openPageIndex)[0] });
        browseTo(browsedPageIndex);
        fetchData.mockClear();
        rerenderWith({ pageTurnRequest: { direction } });

        expect(fetchData).toHaveBeenCalledTimes(1);
        expect(fetchData).toHaveBeenCalledWith(expect.objectContaining({ pageIndex: expectedPageIndex }));
    });

    test.each([
        {
            description: 'twice to the next page',
            openPageIndex: 0,
            directions: ['next', 'next'] as InterviewPageTurn[],
            expectedPageIndexes: [1, 2]
        },
        {
            description: 'twice to the previous page',
            openPageIndex: 4,
            directions: ['previous', 'previous'] as InterviewPageTurn[],
            expectedPageIndexes: [3, 2]
        },
        {
            description: 'forth and back',
            openPageIndex: 1,
            directions: ['next', 'next', 'previous', 'previous', 'previous'] as InterviewPageTurn[],
            expectedPageIndexes: [2, 3, 2, 1, 0]
        }
    ])('Turns the page $description', ({ openPageIndex, directions, expectedPageIndexes }) => {
        const fetchData = jest.fn();
        let props: React.ComponentProps<typeof InterviewList> = {
            columns: [{ accessor: 'uuid' }],
            data: pageRows(0),
            fetchData,
            loading: false,
            pageCount: 5,
            itemCount: 10,
            initialSortBy: [],
            interviewListChange: jest.fn(),
            showInterviewList: true,
            validationInterview: null,
            runBatchAudits: jest.fn(),
            batchAuditLoading: false,
            batchAuditResult: null
        };
        const { rerender } = render(<InterviewList {...props} />);
        const rerenderWith = (changes: Partial<typeof props>) => {
            props = { ...props, ...changes };
            rerender(<InterviewList {...props} />);
        };
        for (let pageIndex = 0; pageIndex < openPageIndex; pageIndex++) {
            fireEvent.click(screen.getByText('>'));
            rerenderWith({ data: pageRows(pageIndex + 1) });
        }
        rerenderWith({ validationInterview: pageRows(openPageIndex)[0] });

        directions.forEach((direction, turnIndex) => {
            fetchData.mockClear();
            // Each request is a new object, as the review page asks for it
            rerenderWith({ pageTurnRequest: { direction } });

            const expectedPageIndex = expectedPageIndexes[turnIndex];
            expect(fetchData).toHaveBeenCalledTimes(1);
            expect(fetchData).toHaveBeenCalledWith(expect.objectContaining({ pageIndex: expectedPageIndex }));
            // The page fetched opens its first interview, or its last one when going back
            const rows = pageRows(expectedPageIndex);
            rerenderWith({ data: rows });
            rerenderWith({ validationInterview: direction === 'next' ? rows[0] : rows[rows.length - 1] });
        });
    });

    test.each([
        {
            description: 'next page of the open interview, under the new page size',
            openPosition: 399,
            newPageSize: 200,
            direction: 'next' as InterviewPageTurn,
            expectedPageIndex: 2
        },
        {
            description: 'previous page of the open interview, under the new page size',
            openPosition: 300,
            newPageSize: 200,
            direction: 'previous' as InterviewPageTurn,
            expectedPageIndex: 0
        }
    ])(
        'Turns to the $description, after changing the page size',
        ({ openPosition, newPageSize, direction, expectedPageIndex }) => {
            const initialPageSize = 100;
            // Rows of a page, named after their position in the whole list
            const rowsOfPage = (pageIndex: number, pageSize: number) =>
                Array.from({ length: pageSize }, (_, rowIndex) => ({
                    uuid: `uuid-${pageIndex * pageSize + rowIndex}`
                })) as InterviewStatusAttributesBase[];
            const fetchData = jest.fn();
            let props: React.ComponentProps<typeof InterviewList> = {
                columns: [{ accessor: 'uuid' }],
                data: rowsOfPage(0, initialPageSize),
                fetchData,
                loading: false,
                pageCount: 10,
                itemCount: 1000,
                initialSortBy: [],
                interviewListChange: jest.fn(),
                showInterviewList: true,
                validationInterview: null,
                runBatchAudits: jest.fn(),
                batchAuditLoading: false,
                batchAuditResult: null
            };
            const { rerender } = render(<InterviewList {...props} />);
            const rerenderWith = (changes: Partial<typeof props>) => {
                props = { ...props, ...changes };
                rerender(<InterviewList {...props} />);
            };
            const openPageIndex = Math.floor(openPosition / initialPageSize);
            for (let pageIndex = 0; pageIndex < openPageIndex; pageIndex++) {
                fireEvent.click(screen.getByText('>'));
                rerenderWith({ data: rowsOfPage(pageIndex + 1, initialPageSize) });
            }
            rerenderWith({ validationInterview: { uuid: `uuid-${openPosition}` } as InterviewStatusAttributesBase });
            // Browse back to the first page, then show more interviews per page
            fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } });
            rerenderWith({ data: rowsOfPage(0, initialPageSize) });
            const pageSizeSelect = screen
                .getAllByRole('combobox')
                .find((select) => (select as HTMLSelectElement).value === String(initialPageSize))!;
            fireEvent.change(pageSizeSelect, { target: { value: String(newPageSize) } });
            rerenderWith({ data: rowsOfPage(0, newPageSize), pageCount: 1000 / newPageSize });
            fetchData.mockClear();
            rerenderWith({ pageTurnRequest: { direction } });

            expect(fetchData).toHaveBeenCalledTimes(1);
            expect(fetchData).toHaveBeenCalledWith(
                expect.objectContaining({ pageIndex: expectedPageIndex, pageSize: newPageSize })
            );
        }
    );
});
