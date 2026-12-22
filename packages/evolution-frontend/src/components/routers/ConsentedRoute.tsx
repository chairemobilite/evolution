/*
 * Copyright 2022, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { Navigate, RouteProps, useLocation } from 'react-router';

import { useSelector } from 'react-redux';
import { RootState } from '../../store/configureStore';
import ParticipantHeader from '../pageParts/ParticipantHeader';

type ConsentedRouteProps = RouteProps & {
    componentProps?: { [prop: string]: unknown };
    component: any;
};

export const ConsentedRoute = ({ component: Component, componentProps }: ConsentedRouteProps) => {
    const location = useLocation();
    const hasConsented = useSelector((state: RootState) => !!state.survey.hasConsent);
    const isAuthenticated = useSelector((state: RootState) => !!state.auth.isAuthenticated);

    return isAuthenticated || hasConsented ? (
        <React.Fragment>
            <ParticipantHeader />
            <Component location={location} {...componentProps} />
        </React.Fragment>
    ) : (
        <Navigate
            to={{
                pathname: '/',
                search: location.search
            }}
            state={{ referrer: location }}
        />
    );
};

export default ConsentedRoute;
