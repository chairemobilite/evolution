/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import { getInterviewNeighbours, getNeighbourAtPosition, getNeighbourPosition } from '../interviewListNavigation';

const rowUuids = ['uuid-a', 'uuid-b', 'uuid-c'];
// A list of seven interviews, in pages of three
const listCount = 7;
const atPosition = (position: number) => getNeighbourAtPosition({ position, listCount });

describe('getInterviewNeighbours', () => {
    test.each([
        {
            description: 'row in the middle of the page',
            rowIndex: 1,
            rowUuids,
            pageIndex: 1,
            expected: { prevUuid: 'uuid-a', nextUuid: 'uuid-c' }
        },
        {
            description: 'first row of the first page',
            rowIndex: 0,
            rowUuids,
            pageIndex: 0,
            expected: { prevUuid: undefined, nextUuid: 'uuid-b' }
        },
        {
            description: 'first row of a later page',
            rowIndex: 0,
            rowUuids,
            pageIndex: 1,
            expected: { prevUuid: atPosition(2), nextUuid: 'uuid-b' }
        },
        {
            description: 'last row of a page followed by another',
            rowIndex: 2,
            rowUuids,
            pageIndex: 0,
            expected: { prevUuid: 'uuid-b', nextUuid: atPosition(3) }
        },
        {
            description: 'last row of the last page',
            rowIndex: 0,
            rowUuids: ['uuid-a'],
            pageIndex: 2,
            expected: { prevUuid: atPosition(5), nextUuid: undefined }
        },
        {
            description: 'only row of a page between two others',
            rowIndex: 0,
            rowUuids: ['uuid-a'],
            pageIndex: 1,
            expected: { prevUuid: atPosition(2), nextUuid: atPosition(4) }
        }
    ])('$description', ({ expected, ...params }) => {
        expect(getInterviewNeighbours({ ...params, pageSize: 3, listCount })).toEqual(expected);
    });
});

describe('getNeighbourPosition', () => {
    test.each([
        {
            description: 'neighbour given by its position',
            neighbour: getNeighbourAtPosition({ position: 400, listCount: 1000 }),
            expected: { position: 400, listCount: 1000 }
        },
        {
            description: 'first position of the list',
            neighbour: getNeighbourAtPosition({ position: 0, listCount: 1 }),
            expected: { position: 0, listCount: 1 }
        },
        { description: 'interview uuid', neighbour: 'uuid-a', expected: undefined },
        { description: 'position without the number of interviews', neighbour: 'interviewAtListPosition:400', expected: undefined },
        { description: 'empty neighbour', neighbour: '', expected: undefined }
    ])('$description', ({ neighbour, expected }) => {
        expect(getNeighbourPosition(neighbour)).toEqual(expected);
    });
});
