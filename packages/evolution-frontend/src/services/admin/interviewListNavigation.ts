/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

/*
 * Navigation between the interviews of the paginated review list, from the interview open beside it.
 *
 * The list only holds the rows of its current page, so the neighbour of a row at the edge of the
 * page is not known yet. It is then given by its position in the whole list: going there turns the
 * list to the page holding that position and opens the interview found there. Like the uuid of a
 * neighbour on the same page, the position is the one of the list when the interview opened, so it
 * still holds after browsing other pages or changing the number of interviews per page.
 */

const NEIGHBOUR_POSITION_PREFIX = 'interviewAtListPosition:';
const NEIGHBOUR_POSITION_PATTERN = new RegExp(`^${NEIGHBOUR_POSITION_PREFIX}(\\d+):(\\d+)$`);

/**
 * Position of an interview in the whole list, with the number of interviews in the list then. The list
 * may change on the server since, as when the interviews reviewed leave a filter on their review
 * status, and a position in a list of another count may hold another interview.
 */
export type InterviewListPosition = { position: number; listCount: number };

/**
 * Gives the neighbour of an interview by its position in the whole list.
 * @param listPosition - Position of the neighbour in the whole list, from 0, and number of interviews in the list
 * @returns The neighbour, to give in place of an interview uuid
 */
export const getNeighbourAtPosition = ({ position, listCount }: InterviewListPosition): string =>
    `${NEIGHBOUR_POSITION_PREFIX}${position}:${listCount}`;

/**
 * Tells whether a neighbour is given by its position in the list rather than by its uuid.
 * @param neighbour - Previous or next neighbour of an interview
 * @returns The position of the neighbour in the whole list, or undefined for an interview uuid
 */
export const getNeighbourPosition = (neighbour: string): InterviewListPosition | undefined => {
    const match = neighbour.match(NEIGHBOUR_POSITION_PATTERN);
    return match === null ? undefined : { position: Number(match[1]), listCount: Number(match[2]) };
};

/**
 * Finds the neighbours of a row of the current page of the list.
 * @param params.rowIndex - Index of the row in the current page
 * @param params.rowUuids - Uuids of the interviews of the current page, in their order
 * @param params.pageIndex - Index of the current page
 * @param params.pageSize - Number of interviews per page
 * @param params.listCount - Number of interviews in the whole list
 * @returns The uuid of the previous and next interviews, their position in the list when they are on
 * the adjacent page, or undefined when the row is the first or last of the whole list
 */
export const getInterviewNeighbours = ({
    rowIndex,
    rowUuids,
    pageIndex,
    pageSize,
    listCount
}: {
    rowIndex: number;
    rowUuids: string[];
    pageIndex: number;
    pageSize: number;
    listCount: number;
}): { prevUuid?: string; nextUuid?: string } => {
    const position = pageIndex * pageSize + rowIndex;
    return {
        prevUuid:
            rowIndex > 0
                ? rowUuids[rowIndex - 1]
                : position > 0
                    ? getNeighbourAtPosition({ position: position - 1, listCount })
                    : undefined,
        nextUuid:
            rowIndex < rowUuids.length - 1
                ? rowUuids[rowIndex + 1]
                : position + 1 < listCount
                    ? getNeighbourAtPosition({ position: position + 1, listCount })
                    : undefined
    };
};
