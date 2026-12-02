/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { RouteProps } from 'react-router';

import HomePageHeader from '../pageParts/HomePageHeader';

type HomeRouteProps = RouteProps & {
    component: React.ComponentType;
};

/** Public route for the participant home page, with its own header */
export const HomeRoute = ({ component: Component }: HomeRouteProps) => (
    <React.Fragment>
        <HomePageHeader />
        <Component />
    </React.Fragment>
);

export default HomeRoute;
