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
 * page is not known yet. It is then given as the adjacent page itself: going there turns the page
 * of the list and opens its first interview, or its last one when going back.
 */

/** Direction in which the list turns its page to reach the neighbour of an interview. */
export type InterviewPageTurn = 'next' | 'previous';

/** Neighbour of an interview that is on the next page of the list. */
export const INTERVIEW_ON_NEXT_PAGE = 'interviewOnNextPage';
/** Neighbour of an interview that is on the previous page of the list. */
export const INTERVIEW_ON_PREVIOUS_PAGE = 'interviewOnPreviousPage';

/**
 * Tells whether a neighbour stands for the adjacent page rather than an interview uuid.
 * @param neighbour - Previous or next neighbour of an interview
 * @returns The direction to turn the page to reach that neighbour, or undefined for an interview uuid
 */
export const getInterviewPageTurn = (neighbour: string): InterviewPageTurn | undefined =>
    neighbour === INTERVIEW_ON_NEXT_PAGE ? 'next' : neighbour === INTERVIEW_ON_PREVIOUS_PAGE ? 'previous' : undefined;

/**
 * Finds the neighbours of a row of the current page of the list.
 * @param params.rowIndex - Index of the row in the current page
 * @param params.rowUuids - Uuids of the interviews of the current page, in their order
 * @param params.hasPreviousPage - Whether the list has a page before the current one
 * @param params.hasNextPage - Whether the list has a page after the current one
 * @returns The uuid of the previous and next interviews, the adjacent page when the neighbour is
 * there, or undefined when the row is the first or last of the whole list
 */
export const getInterviewNeighbours = ({
    rowIndex,
    rowUuids,
    hasPreviousPage,
    hasNextPage
}: {
    rowIndex: number;
    rowUuids: string[];
    hasPreviousPage: boolean;
    hasNextPage: boolean;
}): { prevUuid?: string; nextUuid?: string } => ({
    prevUuid: rowIndex > 0 ? rowUuids[rowIndex - 1] : hasPreviousPage ? INTERVIEW_ON_PREVIOUS_PAGE : undefined,
    nextUuid: rowIndex < rowUuids.length - 1 ? rowUuids[rowIndex + 1] : hasNextPage ? INTERVIEW_ON_NEXT_PAGE : undefined
});
