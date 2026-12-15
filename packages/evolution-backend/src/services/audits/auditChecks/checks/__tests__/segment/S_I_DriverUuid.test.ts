/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */

import { v4 as uuidV4 } from 'uuid';
import type { Household } from 'evolution-common/lib/services/baseObjects/Household';
import type { Person } from 'evolution-common/lib/services/baseObjects/Person';
import type { Driver } from 'evolution-common/lib/services/baseObjects/attributeTypes/SegmentAttributes';
import { segmentAuditChecks } from '../../SegmentAuditChecks';
import { createContextWithSegment } from './testHelper';

describe('S_I_DriverUuid audit check', () => {
    const validUuid = uuidV4();
    const passengerUuid = uuidV4();
    const otherMemberUuid = uuidV4();
    const household = {
        _uuid: uuidV4(),
        members: [{ _uuid: passengerUuid }, { _uuid: otherMemberUuid }]
    } as unknown as Household;

    test.each([
        {
            description: 'household member driver who is another member',
            driverType: 'householdMember' as Driver,
            driverUuid: otherMemberUuid,
            household,
            shouldError: false
        },
        {
            description: 'household member driver without driver uuid',
            driverType: 'householdMember' as Driver,
            driverUuid: undefined,
            household,
            shouldError: true
        },
        {
            description: 'household member driver who is not in the household',
            driverType: 'householdMember' as Driver,
            driverUuid: uuidV4(),
            household,
            shouldError: true
        },
        {
            description: 'household member driver who is the passenger',
            driverType: 'householdMember' as Driver,
            driverUuid: passengerUuid,
            household,
            shouldError: true
        },
        {
            description: 'household member driver without household to compare with',
            driverType: 'householdMember' as Driver,
            driverUuid: otherMemberUuid,
            household: undefined,
            shouldError: false
        },
        {
            description: 'household member driver without driver uuid nor household',
            driverType: 'householdMember' as Driver,
            driverUuid: undefined,
            household: undefined,
            shouldError: true
        },
        {
            description: 'driver who is not a household member',
            driverType: 'colleague' as Driver,
            driverUuid: undefined,
            household,
            shouldError: false
        },
        {
            description: 'missing driver type, reported by S_M_DriverType',
            driverType: undefined,
            driverUuid: undefined,
            household,
            shouldError: false
        }
    ])('$description', ({ driverType, driverUuid, household, shouldError }) => {
        const context = {
            ...createContextWithSegment({ mode: 'carPassenger', driverType, driverUuid }, validUuid),
            person: { _uuid: passengerUuid } as unknown as Person,
            household
        };

        const result = segmentAuditChecks.S_I_DriverUuid(context);

        if (!shouldError) {
            expect(result).toBeUndefined();
            return;
        }
        expect(result).toEqual({
            objectType: 'segment',
            objectUuid: validUuid,
            errorCode: 'S_I_DriverUuid',
            version: 1,
            level: 'error',
            message: 'Segment driver is not another member of the household',
            ignore: false
        });
    });
});
