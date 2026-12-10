/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import {
    getInterviewNeighbours,
    getInterviewPageTurn,
    INTERVIEW_ON_NEXT_PAGE,
    INTERVIEW_ON_PREVIOUS_PAGE
} from '../interviewListNavigation';

const rowUuids = ['uuid-a', 'uuid-b', 'uuid-c'];

describe('getInterviewNeighbours', () => {
    test.each([
        {
            description: 'row in the middle of the page',
            rowIndex: 1,
            rowUuids,
            hasPreviousPage: true,
            hasNextPage: true,
            expected: { prevUuid: 'uuid-a', nextUuid: 'uuid-c' }
        },
        {
            description: 'first row of the first page',
            rowIndex: 0,
            rowUuids,
            hasPreviousPage: false,
            hasNextPage: true,
            expected: { prevUuid: undefined, nextUuid: 'uuid-b' }
        },
        {
            description: 'first row of a later page',
            rowIndex: 0,
            rowUuids,
            hasPreviousPage: true,
            hasNextPage: false,
            expected: { prevUuid: INTERVIEW_ON_PREVIOUS_PAGE, nextUuid: 'uuid-b' }
        },
        {
            description: 'last row of a page followed by another',
            rowIndex: 2,
            rowUuids,
            hasPreviousPage: false,
            hasNextPage: true,
            expected: { prevUuid: 'uuid-b', nextUuid: INTERVIEW_ON_NEXT_PAGE }
        },
        {
            description: 'last row of the last page',
            rowIndex: 2,
            rowUuids,
            hasPreviousPage: true,
            hasNextPage: false,
            expected: { prevUuid: 'uuid-b', nextUuid: undefined }
        },
        {
            description: 'only row of a page between two others',
            rowIndex: 0,
            rowUuids: ['uuid-a'],
            hasPreviousPage: true,
            hasNextPage: true,
            expected: { prevUuid: INTERVIEW_ON_PREVIOUS_PAGE, nextUuid: INTERVIEW_ON_NEXT_PAGE }
        }
    ])('$description', ({ expected, ...params }) => {
        expect(getInterviewNeighbours(params)).toEqual(expected);
    });
});

describe('getInterviewPageTurn', () => {
    test.each([
        { description: 'next page', neighbour: INTERVIEW_ON_NEXT_PAGE, expected: 'next' },
        { description: 'previous page', neighbour: INTERVIEW_ON_PREVIOUS_PAGE, expected: 'previous' },
        { description: 'interview uuid', neighbour: 'uuid-a', expected: undefined }
    ])('$description', ({ neighbour, expected }) => {
        expect(getInterviewPageTurn(neighbour)).toEqual(expected);
    });
});
