/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

import type {
    InterviewVisitContext,
    JourneyVisitContext,
    PersonVisitContext,
    SegmentVisitContext,
    SurveyObjectVisitor,
    TripVisitContext
} from 'evolution-common/lib/services/baseObjects/walkSurveyObjects';
import type { SurveyObjectName } from 'evolution-common/lib/services/baseObjects/types';
import type { ReviewDecision, ReviewDecisionEffectiveStatus } from 'evolution-common/lib/services/reviews/types';
import reviewDecisionsDbQueries from '../../../models/reviewDecisions.db.queries';
import { computeReviewDecisionStatusForObject } from '../../reviews/ReviewDecisionUtils';

/** Review of a survey object, as exported */
export type ExportedReview = {
    /**
     * Status of the object. An object in a rejected parent is rejected, and
     * an object that no reviewer approved or rejected takes the status of its
     * approved parent.
     */
    reviewStatus: ReviewDecisionEffectiveStatus;
    /**
     * Whether a reviewer decision rejects at least one object contained in
     * this one, at any depth. The status that the contained objects take
     * from their parent does not count.
     */
    hasRejectedDescendant: boolean;
};

type VisitedObject = { uuid?: string };

/** Approved statuses of a parent, that its non-reviewed children inherit */
const inheritedApprovedStatuses: ReviewDecisionEffectiveStatus[] = ['approved', 'forceApproved'];

/**
 * Get the review status to export for a survey object, as a decision on an
 * object also applies to the objects it contains:
 *
 * - an object in a rejected parent is rejected, whatever the decisions taken
 *   on the object itself, like in the admin review page;
 * - an object that no reviewer approved or rejected takes the status of its
 *   parent when the parent is approved;
 * - otherwise, the object keeps its own status. A parent in conflict is not
 *   inherited, as its status is not settled.
 *
 * The status of the parent is its exported one, so a rejection applies to
 * all the descendants of the rejected object.
 *
 * @param {ReviewDecisionEffectiveStatus} status - Effective review status of the object
 * @param {ReviewDecisionEffectiveStatus} [parentStatus] - Exported review status of the
 * parent, undefined for objects without a parent
 * @returns {ReviewDecisionEffectiveStatus} The review status to export
 */
const getExportedReviewStatus = (
    status: ReviewDecisionEffectiveStatus,
    parentStatus?: ReviewDecisionEffectiveStatus
): ReviewDecisionEffectiveStatus => {
    if (parentStatus === 'rejected') {
        return 'rejected';
    }
    return status === 'notReviewed' && parentStatus !== undefined && inheritedApprovedStatuses.includes(parentStatus)
        ? parentStatus
        : status;
};

/**
 * Visitor computing the exported review of each survey object of an
 * interview, from the review decisions of this interview, which it reads from
 * the database when it visits the interview. It keeps the reviews of one
 * interview at a time: visiting an interview replaces those of the previous
 * one, so the same visitor can visit all the interviews.
 *
 * This visitor is not safe for concurrent use: an instance must serve one
 * interview at a time. The walks of an interview, and the reading of its
 * reviews, must be finished before the instance visits another interview.
 * Otherwise the reviews of an interview are computed with the decisions of
 * another one, or are cleared before they are read.
 * TODO: Make it safe for concurrent walks, see
 * https://github.com/chairemobilite/evolution/issues/2274
 *
 * A rejection applies to the objects contained in the rejected object, not
 * to the objects that contain it. An object can thus be approved while it
 * contains a rejected object, for example a household with a rejected
 * person: the export tells which objects contain a rejected one.
 *
 * The review of an object depends on its ancestors (inherited status) and on
 * its descendants (rejected descendant), so the interview must be fully
 * visited before calling {@link ReviewStatusVisitor.getReview}.
 */
export class ReviewStatusVisitor implements SurveyObjectVisitor {
    /** All the review decisions of the interview being visited */
    private reviewDecisions: ReviewDecision[] = [];
    /**
     * Review of the visited objects. The objects themselves are the keys, as
     * the home and household have the uuid of the interview.
     */
    private readonly reviewByObject = new Map<VisitedObject, ExportedReview>();

    /**
     * Read the review decisions of the interview, then compute its review.
     *
     * @param {VisitedObject & { id?: number }} interview - The interview, with its database id
     * @throws If the interview has no database id, or if its review decisions cannot be read
     */
    visitInterview = async (interview: VisitedObject & { id?: number }): Promise<void> => {
        if (interview.id === undefined) {
            throw new Error(`The interview ${interview.uuid} has no id to get its review decisions`);
        }
        this.reviewDecisions = await reviewDecisionsDbQueries.getReviewDecisionsForInterview(interview.id);
        this.reviewByObject.clear();
        this.visit('interview', interview, []);
    };

    visitHome = (home: VisitedObject, { interview }: InterviewVisitContext) => this.visit('home', home, [interview]);

    visitHousehold = (household: VisitedObject, { interview }: InterviewVisitContext) =>
        this.visit('household', household, [interview]);

    visitPerson = (person: VisitedObject, { household, interview }: PersonVisitContext) =>
        this.visit('person', person, [household, interview]);

    visitJourney = (journey: VisitedObject, { person, household, interview }: JourneyVisitContext) =>
        this.visit('journey', journey, [person, household, interview]);

    visitVisitedPlace = (visitedPlace: VisitedObject, { journey, person, household, interview }: TripVisitContext) =>
        this.visit('visitedPlace', visitedPlace, [journey, person, household, interview]);

    visitTrip = (trip: VisitedObject, { journey, person, household, interview }: TripVisitContext) =>
        this.visit('trip', trip, [journey, person, household, interview]);

    visitSegment = (segment: VisitedObject, { trip, journey, person, household, interview }: SegmentVisitContext) =>
        this.visit('segment', segment, [trip, journey, person, household, interview]);

    /**
     * Get the exported review of a visited object
     *
     * @param {VisitedObject} object - A survey object of the visited interview
     * @returns {ExportedReview} The review of the object
     * @throws If the object was not visited
     */
    getReview(object: VisitedObject): ExportedReview {
        const review = this.reviewByObject.get(object);
        if (review === undefined) {
            throw new Error(`The review of the survey object ${object.uuid} is requested before the object is visited`);
        }
        return review;
    }

    /**
     * Compute the review of an object. Its ancestors are already visited, as
     * parents are visited before their children.
     *
     * @param {SurveyObjectName} objectType - Type of the object
     * @param {VisitedObject} object - The visited object
     * @param {VisitedObject[]} ancestors - Ancestors of the object, from its parent to the interview
     */
    private visit(objectType: SurveyObjectName, object: VisitedObject, ancestors: VisitedObject[]): void {
        const status =
            object.uuid === undefined
                ? 'notReviewed'
                : computeReviewDecisionStatusForObject(this.reviewDecisions, objectType, object.uuid).effectiveStatus;
        if (status === 'rejected') {
            ancestors.forEach((ancestor) => {
                this.getReview(ancestor).hasRejectedDescendant = true;
            });
        }
        const parentStatus = ancestors.length === 0 ? undefined : this.getReview(ancestors[0]).reviewStatus;
        this.reviewByObject.set(object, {
            reviewStatus: getExportedReviewStatus(status, parentStatus),
            hasRejectedDescendant: false
        });
    }
}
