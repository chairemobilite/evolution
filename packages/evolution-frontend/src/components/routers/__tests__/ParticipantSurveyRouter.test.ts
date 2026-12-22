/*
 * Copyright 2026, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { RouteObject } from 'react-router';
import { render } from '@testing-library/react';
import getParticipantSurveyRoutes from '../ParticipantSurveyRouter';

// Mock the components since we're testing route configuration, not component rendering
jest.mock('../ParticipantRootLayout', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'ParticipantRootLayout')
}));

jest.mock('chaire-lib-frontend/lib/components/routers/PrivateRoute', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'PrivateRoute')
}));

jest.mock('../ConsentedRoute', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'ConsentedRoute')
}));

jest.mock('../ParticipantPublicRoute', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'ParticipantPublicRoute')
}));

// Mock page components
jest.mock('../../pages/HomePage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'HomePage')
}));

jest.mock('../../pages/UnauthorizedPage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'UnauthorizedPage')
}));

jest.mock('../../pages/SurveyErrorPage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'SurveyErrorPage')
}));

jest.mock('../../pages/auth/AuthPage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'AuthPage')
}));

jest.mock('../../pages/SurveyUnavailablePage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'SurveyUnavailablePage')
}));

jest.mock('../../pages/NotFoundPage', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'NotFoundPage')
}));

jest.mock('chaire-lib-frontend/lib/components/forms/auth/passwordless/MagicLinkVerify', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'MagicLinkVerifyPage')
}));

jest.mock('chaire-lib-frontend/lib/components/forms/auth/passwordless/CheckMagicEmail', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'CheckMagicEmailPage')
}));

jest.mock('../../hoc/SurveyWithErrorBoundary', () => ({
    __esModule: true,
    default: () => React.createElement('div', null, 'Survey')
}));

// Mock the setShowUserInfoPerm action
jest.mock('chaire-lib-frontend/lib/actions/Auth', () => ({
    setShowUserInfoPerm: jest.fn()
}));

describe('getParticipantSurveyRoutes', () => {
    let routes: RouteObject[];

    beforeEach(() => {
        routes = getParticipantSurveyRoutes();
    });

    it('Should return a valid route configuration with root layout and children', () => {
        expect(Array.isArray(routes)).toBe(true);
        expect(routes.length).toBe(1);

        const rootRoute = routes[0];
        expect(rootRoute.element).toBeDefined();
        expect(rootRoute.children).toBeDefined();
        expect(Array.isArray(rootRoute.children)).toBe(true);
        expect(React.isValidElement(rootRoute.element)).toBe(true);
    });

    it('Should have valid RouteObject structure for all routes', () => {
        const rootRoute = routes[0];
        const children = rootRoute.children || [];

        children.forEach((child) => {
            expect(child).toHaveProperty('path');
            expect(child).toHaveProperty('element');
            expect(typeof child.path).toBe('string');
            expect(React.isValidElement(child.element)).toBe(true);
        });
    });

    const expectedRoutes: Array<{ path: string; wrapperType: 'ParticipantPublicRoute' | 'PrivateRoute' | 'ConsentedRoute' }> = [
        { path: '/login', wrapperType: 'ConsentedRoute' },
        { path: '/magic/verify', wrapperType: 'ParticipantPublicRoute' },
        { path: '/checkMagicEmail', wrapperType: 'ParticipantPublicRoute' },
        { path: '/unauthorized', wrapperType: 'ParticipantPublicRoute' },
        { path: '/error', wrapperType: 'ParticipantPublicRoute' },
        { path: '/', wrapperType: 'ParticipantPublicRoute' },
        { path: '/home', wrapperType: 'ParticipantPublicRoute' },
        { path: '/*', wrapperType: 'ParticipantPublicRoute' },
        { path: '/unavailable', wrapperType: 'PrivateRoute' },
        { path: '/survey/:sectionShortname', wrapperType: 'PrivateRoute' },
        { path: '/survey', wrapperType: 'PrivateRoute' },
    ];

    it('Should include all expected routes with correct total count', () => {
        const rootRoute = routes[0];
        const children = rootRoute.children || [];
        expect(children.length).toBe(expectedRoutes.length);
    });

    it.each(expectedRoutes)(
        'Should have route $path with correct path and $wrapperType wrapper',
        ({ path, wrapperType }) => {
            const rootRoute = routes[0];
            const children = rootRoute.children || [];

            const getWrapperType = (pathToCheck: string): string => {
                const route = children.find((child) => child.path === pathToCheck);
                if (!route || !route.element) return 'Unknown';

                // Render the element and check the output
                const { container, unmount } = render(route.element as React.ReactElement);
                const textContent = container.textContent || '';

                // Clean up the render before returning to avoid memory leaks
                unmount();

                if (textContent.includes('ConsentedRoute')) return 'ConsentedRoute';
                if (textContent.includes('ParticipantPublicRoute')) return 'ParticipantPublicRoute';
                if (textContent.includes('PrivateRoute')) return 'PrivateRoute';
                return 'Unknown';
            };

            const paths = children.map((child) => child.path);
            expect(paths).toContain(path);
            expect(getWrapperType(path)).toBe(wrapperType);
        }
    );
});
