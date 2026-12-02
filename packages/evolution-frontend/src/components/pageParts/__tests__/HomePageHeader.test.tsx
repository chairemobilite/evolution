/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';

import config from 'chaire-lib-common/lib/config/shared/project.config';
import HomePageHeader from '../HomePageHeader';
import { configureStore } from '../../../store/configureStore';

const originalShowLogin = config.showLogin;

beforeAll(() => {
    // The header reads its title and languages from the project configuration
    config.title = { en: 'Survey title' };
    config.languages = ['en', 'fr'];
    config.languageNames = { en: 'English', fr: 'Français' };
});

afterEach(() => {
    config.showLogin = originalShowLogin;
});

const renderHeader = (hasConsent: boolean | undefined) => {
    const store = configureStore({ survey: { hasConsent } } as any);
    render(
        <Provider store={store}>
            <MemoryRouter>
                <HomePageHeader />
            </MemoryRouter>
        </Provider>
    );
};

describe('HomePageHeader login link', () => {
    test.each([
        { description: 'hidden without consent', hasConsent: undefined, showLogin: undefined, expectedVisible: false },
        { description: 'hidden when consent is removed', hasConsent: false, showLogin: undefined, expectedVisible: false },
        { description: 'shown once consented', hasConsent: true, showLogin: undefined, expectedVisible: true },
        { description: 'hidden when the configuration hides it', hasConsent: true, showLogin: false, expectedVisible: false }
    ])('$description', ({ hasConsent, showLogin, expectedVisible }) => {
        config.showLogin = showLogin;
        renderHeader(hasConsent);
        const loginLink = screen.queryByRole('link');
        if (expectedVisible) {
            expect(loginLink).toHaveAttribute('href', '/login');
        } else {
            expect(loginLink).not.toBeInTheDocument();
        }
    });
});

describe('HomePageHeader content', () => {
    test('shows the title and the other language buttons', () => {
        renderHeader(undefined);
        expect(screen.getByRole('heading', { name: 'Survey title' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Français' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument();
    });
});
