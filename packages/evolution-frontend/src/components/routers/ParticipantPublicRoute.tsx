/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { RouteProps } from 'react-router';

import ParticipantHeader from '../pageParts/ParticipantHeader';

type ParticipantPublicRouteProps = RouteProps & {
    component: React.ElementType;
    componentProps?: { [prop: string]: unknown };
};

/** Public route of the participant app, with the participant header */
export const ParticipantPublicRoute = ({ component: Component, componentProps }: ParticipantPublicRouteProps) => (
    <React.Fragment>
        <ParticipantHeader />
        <Component {...componentProps} />
    </React.Fragment>
);

export default ParticipantPublicRoute;
