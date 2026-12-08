/*
 * Copyright 2025, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

import { _isBlank } from 'chaire-lib-common/lib/utils/LodashExtensions';
import type { AuditForObject } from 'evolution-common/lib/services/audits/types';
import type { SegmentAuditCheckContext, SegmentAuditCheckFunction } from '../AuditCheckContexts';

export const segmentAuditChecks: { [errorCode: string]: SegmentAuditCheckFunction } = {
    /**
     * Check if segment mode is missing
     * @param context - SegmentAuditCheckContext
     * @returns AuditForObject
     */
    S_M_Mode: (context: SegmentAuditCheckContext): AuditForObject | undefined => {
        const { segment } = context;
        const hasMode = !!segment.mode;

        if (!hasMode) {
            return {
                objectType: 'segment',
                objectUuid: segment._uuid!,
                errorCode: 'S_M_Mode',
                version: 1,
                level: 'error',
                message: 'Segment mode is missing',
                ignore: false
            };
        }

        return undefined;
    },

    /**
     * Check if the questionnaire `hasNextMode` answer is missing on this segment.
     * @param context - SegmentAuditCheckContext
     * @returns AuditForObject
     */
    S_M_HasNextMode: (context: SegmentAuditCheckContext): AuditForObject | undefined => {
        const { segment } = context;

        if (typeof segment.hasNextMode === 'boolean') {
            return undefined;
        }

        return {
            objectType: 'segment',
            objectUuid: segment._uuid!,
            errorCode: 'S_M_HasNextMode',
            version: 1,
            level: 'error',
            message: 'Segment hasNextMode is missing',
            ignore: false
        };
    },

    /**
     * Check if the driver of a car passenger segment is missing. The questionnaire
     * requires this answer for every car passenger segment, except when the trip
     * ends at a work on the road place, where the question is not asked (see the
     * conditional of the segmentDriver widget in evolution-common).
     * @param context - SegmentAuditCheckContext
     * @returns AuditForObject
     */
    S_M_DriverType: (context: SegmentAuditCheckContext): AuditForObject | undefined => {
        const { segment, trip } = context;

        if (segment.mode !== 'carPassenger' || trip.endPlace?.activity === 'workOnTheRoad') {
            return undefined;
        }
        if (!_isBlank(segment.driverType)) {
            return undefined;
        }

        return {
            objectType: 'segment',
            objectUuid: segment._uuid!,
            errorCode: 'S_M_DriverType',
            version: 1,
            level: 'error',
            message: 'Segment driver type is missing',
            ignore: false
        };
    },

    /**
     * Check if a car passenger segment driven by a household member points to
     * another member of the household. The segmentDriver widget offers the other
     * potential drivers of the household, so the driver uuid must be set, must not
     * be the passenger and must be one of the household members.
     * Without a household, only a missing driver uuid is reported.
     * @param context - SegmentAuditCheckContext
     * @returns AuditForObject
     */
    S_I_DriverUuid: (context: SegmentAuditCheckContext): AuditForObject | undefined => {
        const { segment, person, household } = context;

        if (segment.driverType !== 'householdMember') {
            return undefined;
        }
        const driverUuid = segment.driverUuid;
        const isOtherHouseholdMember =
            !_isBlank(driverUuid) &&
            driverUuid !== person._uuid &&
            (household === undefined || (household.members ?? []).some((member) => member._uuid === driverUuid));
        if (isOtherHouseholdMember) {
            return undefined;
        }

        return {
            objectType: 'segment',
            objectUuid: segment._uuid!,
            errorCode: 'S_I_DriverUuid',
            version: 1,
            level: 'error',
            message: 'Segment driver is not another member of the household',
            ignore: false
        };
    }
};
