/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

import { v4 as uuidV4 } from 'uuid';
import type { Trip } from 'evolution-common/lib/services/baseObjects/Trip';
import type { Driver, Mode } from 'evolution-common/lib/services/baseObjects/attributeTypes/SegmentAttributes';
import { segmentAuditChecks } from '../../SegmentAuditChecks';
import { createContextWithSegment } from './testHelper';

describe('S_M_DriverType audit check', () => {
    const validUuid = uuidV4();

    test.each([
        {
            description: 'car passenger with a household member driver',
            mode: 'carPassenger' as Mode,
            driverType: 'householdMember' as Driver,
            shouldError: false
        },
        {
            description: 'car passenger who does not know the driver',
            mode: 'carPassenger' as Mode,
            driverType: 'dontKnow' as Driver,
            shouldError: false
        },
        {
            description: 'car passenger without driver',
            mode: 'carPassenger' as Mode,
            driverType: undefined,
            shouldError: true
        },
        {
            description: 'car passenger with an empty driver',
            mode: 'carPassenger' as Mode,
            driverType: '' as Driver,
            shouldError: true
        },
        {
            description: 'car passenger without driver on a trip to a work on the road place',
            mode: 'carPassenger' as Mode,
            driverType: undefined,
            destinationActivity: 'workOnTheRoad',
            shouldError: false
        },
        {
            description: 'car passenger without driver on a trip to another activity',
            mode: 'carPassenger' as Mode,
            driverType: undefined,
            destinationActivity: 'workUsual',
            shouldError: true
        },
        {
            description: 'car driver without driver',
            mode: 'carDriver' as Mode,
            driverType: undefined,
            shouldError: false
        },
        {
            description: 'missing mode, reported by S_M_Mode',
            mode: undefined,
            driverType: undefined,
            shouldError: false
        }
    ])('$description', ({ mode, driverType, destinationActivity, shouldError }) => {
        const context = createContextWithSegment({ mode, driverType }, validUuid);
        if (destinationActivity !== undefined) {
            context.trip = { _uuid: uuidV4(), endPlace: { activity: destinationActivity } } as unknown as Trip;
        }

        const result = segmentAuditChecks.S_M_DriverType(context);

        if (!shouldError) {
            expect(result).toBeUndefined();
            return;
        }
        expect(result).toEqual({
            objectType: 'segment',
            objectUuid: validUuid,
            errorCode: 'S_M_DriverType',
            version: 1,
            level: 'error',
            message: 'Segment driver type is missing',
            ignore: false
        });
    });
});
