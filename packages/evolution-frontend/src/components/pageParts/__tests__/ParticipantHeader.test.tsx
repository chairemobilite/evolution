/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';

import config from 'chaire-lib-common/lib/config/shared/project.config';
import { startLogout } from 'chaire-lib-frontend/lib/actions/Auth';
import ParticipantHeader from '../ParticipantHeader';
import { configureStore } from '../../../store/configureStore';

jest.mock('chaire-lib-frontend/lib/actions/Auth', () => ({
    startLogout: jest.fn(() => ({ type: 'MOCK_LOGOUT' }))
}));
const mockStartLogout = startLogout as jest.MockedFunction<typeof startLogout>;

const originalShowLogout = config.showLogout;
const participant = { id: 1, username: 'participant', email: 'participant@example.org' } as any;

beforeAll(() => {
    // The header reads its title and languages from the project configuration
    config.title = { en: 'Survey title' };
    config.languages = ['en', 'fr'];
    config.languageNames = { en: 'English', fr: 'Français' };
});

afterEach(() => {
    config.showLogout = originalShowLogout;
    jest.clearAllMocks();
});

const renderHeader = ({ loggedIn, hasConsent }: { loggedIn: boolean; hasConsent?: boolean }) => {
    const store = configureStore({
        auth: loggedIn ? { isAuthenticated: true, user: participant } : { isAuthenticated: false },
        survey: { hasConsent }
    } as any);
    render(
        <Provider store={store}>
            <MemoryRouter>
                <ParticipantHeader />
            </MemoryRouter>
        </Provider>
    );
};

describe('ParticipantHeader login link', () => {
    test.each([
        { description: 'without consent', hasConsent: undefined },
        { description: 'once consented', hasConsent: true }
    ])('never shown, $description', ({ hasConsent }) => {
        renderHeader({ loggedIn: false, hasConsent });
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });
});

describe('ParticipantHeader logout button', () => {
    test.each([
        { description: 'hidden when the participant is not logged in', loggedIn: false, showLogout: undefined, expectedVisible: false },
        { description: 'shown when the participant is logged in', loggedIn: true, showLogout: undefined, expectedVisible: true },
        { description: 'hidden when the configuration hides it', loggedIn: true, showLogout: false, expectedVisible: false }
    ])('$description', ({ loggedIn, showLogout, expectedVisible }) => {
        config.showLogout = showLogout;
        renderHeader({ loggedIn });
        const logoutButton = screen.queryByRole('button', { name: /logout/ });
        if (expectedVisible) {
            expect(logoutButton).toBeInTheDocument();
        } else {
            expect(logoutButton).not.toBeInTheDocument();
        }
    });

    test('logs the participant out when clicked', async () => {
        renderHeader({ loggedIn: true });
        await userEvent.click(screen.getByRole('button', { name: /logout/ }));
        expect(mockStartLogout).toHaveBeenCalledTimes(1);
    });
});

describe('ParticipantHeader content', () => {
    test('shows the title and the other language buttons', () => {
        renderHeader({ loggedIn: false });
        expect(screen.getByRole('heading', { name: 'Survey title' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Français' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument();
    });

    test('has a single, named navigation landmark', () => {
        renderHeader({ loggedIn: false });
        const navigations = screen.getAllByRole('navigation');
        expect(navigations).toHaveLength(1);
        expect(navigations[0]).toHaveAccessibleName(/HeaderNavigation/);
    });
});
