/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

import { walkSurveyObjects } from 'evolution-common/lib/services/baseObjects/walkSurveyObjects';
import { ParentSurveyObjects } from 'evolution-common/lib/services/baseObjects/types';
import type { ReviewDecision } from 'evolution-common/lib/services/reviews/types';
import reviewDecisionsDbQueries from '../../../../models/reviewDecisions.db.queries';
import { ExportedReview, ReviewStatusVisitor } from '../ReviewStatusVisitor';

jest.mock('../../../../models/reviewDecisions.db.queries', () => ({
    getReviewDecisionsForInterview: jest.fn().mockResolvedValue([])
}));
const mockGetReviewDecisionsForInterview =
    reviewDecisionsDbQueries.getReviewDecisionsForInterview as jest.MockedFunction<
        typeof reviewDecisionsDbQueries.getReviewDecisionsForInterview
    >;

const interviewId = 12;

// The walker only reads the child collections and the visitor the uuid, and
// the database id of the interview. The home and household have the uuid of
// the interview, as in the survey objects.
const segment = { uuid: 'segment1' };
const trip = { uuid: 'trip1', segments: [segment] };
const visitedPlace = { uuid: 'visitedPlace1' };
const journey = { uuid: 'journey1', visitedPlaces: [visitedPlace], trips: [trip] };
const person1 = { uuid: 'person1', journeys: [journey] };
const person2 = { uuid: 'person2', journeys: [] };
const household = { uuid: 'interview1', members: [person1, person2] };
const home = { uuid: 'interview1' };
const interview = { uuid: 'interview1', id: interviewId };
const surveyObjects = { interview, home, household } as unknown as ParentSurveyObjects;

const approve = (objectType: ReviewDecision['objectType'], objectUuid: string, userId = 1): ReviewDecision => ({
    objectType,
    objectUuid,
    userId,
    decision: 'approve'
});
const reject = (objectType: ReviewDecision['objectType'], objectUuid: string, userId = 1): ReviewDecision => ({
    objectType,
    objectUuid,
    userId,
    decision: 'reject'
});

const notReviewed: ExportedReview = { reviewStatus: 'notReviewed', hasRejectedDescendant: false };
const approved: ExportedReview = { reviewStatus: 'approved', hasRejectedDescendant: false };
const rejected: ExportedReview = { reviewStatus: 'rejected', hasRejectedDescendant: false };
const forceApproved: ExportedReview = { reviewStatus: 'forceApproved', hasRejectedDescendant: false };
const withRejectedDescendant = (review: ExportedReview): ExportedReview => ({ ...review, hasRejectedDescendant: true });

beforeEach(() => {
    jest.clearAllMocks();
});

describe('ReviewStatusVisitor', () => {
    test.each([
        {
            description: 'no review decisions',
            reviewDecisions: [],
            expected: {
                interview: notReviewed,
                home: notReviewed,
                household: notReviewed,
                person1: notReviewed,
                person2: notReviewed,
                journey: notReviewed,
                visitedPlace: notReviewed,
                trip: notReviewed,
                segment: notReviewed
            }
        },
        {
            description: 'approved household: its objects inherit, not the home with the same uuid',
            reviewDecisions: [approve('household', 'interview1')],
            expected: {
                interview: notReviewed,
                home: notReviewed,
                household: approved,
                person1: approved,
                person2: approved,
                journey: approved,
                visitedPlace: approved,
                trip: approved,
                segment: approved
            }
        },
        {
            description: 'approved interview: all objects inherit',
            reviewDecisions: [approve('interview', 'interview1')],
            expected: {
                interview: approved,
                home: approved,
                household: approved,
                person1: approved,
                person2: approved,
                journey: approved,
                visitedPlace: approved,
                trip: approved,
                segment: approved
            }
        },
        {
            description: 'rejected person in an approved household: its ancestors have a rejected descendant',
            reviewDecisions: [approve('household', 'interview1'), reject('person', 'person1')],
            expected: {
                interview: withRejectedDescendant(notReviewed),
                home: notReviewed,
                household: withRejectedDescendant(approved),
                person1: rejected,
                person2: approved,
                journey: rejected,
                visitedPlace: rejected,
                trip: rejected,
                segment: rejected
            }
        },
        {
            description: 'rejected segment: all its ancestors have a rejected descendant',
            reviewDecisions: [reject('segment', 'segment1')],
            expected: {
                interview: withRejectedDescendant(notReviewed),
                home: notReviewed,
                household: withRejectedDescendant(notReviewed),
                person1: withRejectedDescendant(notReviewed),
                person2: notReviewed,
                journey: withRejectedDescendant(notReviewed),
                visitedPlace: notReviewed,
                trip: withRejectedDescendant(notReviewed),
                segment: rejected
            }
        },
        {
            description: 'force-approved trip in a rejected household: the rejection of the household wins',
            reviewDecisions: [
                reject('household', 'interview1'),
                { objectType: 'trip' as const, objectUuid: 'trip1', userId: 2, forceApproved: true }
            ],
            expected: {
                interview: withRejectedDescendant(notReviewed),
                home: notReviewed,
                household: rejected,
                person1: rejected,
                person2: rejected,
                journey: rejected,
                visitedPlace: rejected,
                trip: rejected,
                segment: rejected
            }
        },
        {
            description: 'rejected interview: all objects are rejected, whatever their own decisions',
            reviewDecisions: [
                reject('interview', 'interview1'),
                approve('household', 'interview1'),
                approve('person', 'person1', 1),
                reject('person', 'person1', 2)
            ],
            expected: {
                interview: rejected,
                home: rejected,
                household: rejected,
                person1: rejected,
                person2: rejected,
                journey: rejected,
                visitedPlace: rejected,
                trip: rejected,
                segment: rejected
            }
        },
        {
            description: 'person in conflict in an approved household: the person keeps its status',
            reviewDecisions: [
                approve('household', 'interview1'),
                approve('person', 'person1', 1),
                reject('person', 'person1', 2)
            ],
            expected: {
                interview: notReviewed,
                home: notReviewed,
                household: approved,
                person1: { reviewStatus: 'conflict', hasRejectedDescendant: false },
                person2: approved,
                journey: notReviewed,
                visitedPlace: notReviewed,
                trip: notReviewed,
                segment: notReviewed
            }
        },
        {
            description: 'household in conflict: its status is not inherited',
            reviewDecisions: [approve('household', 'interview1', 1), reject('household', 'interview1', 2)],
            expected: {
                interview: notReviewed,
                home: notReviewed,
                household: { reviewStatus: 'conflict', hasRejectedDescendant: false },
                person1: notReviewed,
                person2: notReviewed,
                journey: notReviewed,
                visitedPlace: notReviewed,
                trip: notReviewed,
                segment: notReviewed
            }
        }
    ])('$description', async ({ reviewDecisions, expected }) => {
        mockGetReviewDecisionsForInterview.mockResolvedValueOnce(reviewDecisions);
        const visitor = new ReviewStatusVisitor();
        await walkSurveyObjects(surveyObjects, visitor);
        expect(mockGetReviewDecisionsForInterview).toHaveBeenCalledTimes(1);
        expect(mockGetReviewDecisionsForInterview).toHaveBeenCalledWith(interviewId);
        expect({
            interview: visitor.getReview(interview),
            home: visitor.getReview(home),
            household: visitor.getReview(household),
            person1: visitor.getReview(person1),
            person2: visitor.getReview(person2),
            journey: visitor.getReview(journey),
            visitedPlace: visitor.getReview(visitedPlace),
            trip: visitor.getReview(trip),
            segment: visitor.getReview(segment)
        }).toEqual(expected);
    });

    test('visiting another interview replaces the reviews and the decisions of the previous one', async () => {
        const otherInterview = { uuid: 'interview2', id: 34 };
        const otherHousehold = { uuid: 'interview2', members: [] };
        const visitor = new ReviewStatusVisitor();
        mockGetReviewDecisionsForInterview.mockResolvedValueOnce([reject('interview', 'interview1')]);
        await walkSurveyObjects(surveyObjects, visitor);
        mockGetReviewDecisionsForInterview.mockResolvedValueOnce([approve('interview', 'interview2')]);

        await walkSurveyObjects(
            { interview: otherInterview, household: otherHousehold } as unknown as ParentSurveyObjects,
            visitor
        );

        expect(mockGetReviewDecisionsForInterview).toHaveBeenLastCalledWith(34);
        expect(visitor.getReview(otherInterview)).toEqual(approved);
        expect(visitor.getReview(otherHousehold)).toEqual(approved);
        expect(() => visitor.getReview(interview)).toThrow(
            'The review of the survey object interview1 is requested before the object is visited'
        );
    });

    test('visitInterview throws for an interview without a database id', async () => {
        const visitor = new ReviewStatusVisitor();
        await expect(visitor.visitInterview({ uuid: 'interview1' })).rejects.toThrow(
            'The interview interview1 has no id to get its review decisions'
        );
        expect(mockGetReviewDecisionsForInterview).not.toHaveBeenCalled();
    });

    test('getReview throws for an object that was not visited', () => {
        const visitor = new ReviewStatusVisitor();
        expect(() => visitor.getReview({ uuid: 'notVisited' })).toThrow(
            'The review of the survey object notVisited is requested before the object is visited'
        );
    });
});
