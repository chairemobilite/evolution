/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { useNavigate } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import type { ThunkDispatch } from 'redux-thunk';
import type { Action } from 'redux';

import config from 'chaire-lib-common/lib/config/shared/project.config';
import { startLogout } from 'chaire-lib-frontend/lib/actions/Auth';
import { RootState } from '../../store/configureStore';

/**
 * Header of the participant pages that are not part of the survey (home,
 * login, errors, magic link, not found). It shows the title, the logout button
 * when the participant is logged in and the language buttons. There is no
 * login link: the participant reaches the login page from the home page's
 * start button.
 */
const ParticipantHeader: React.FunctionComponent = () => {
    const { t, i18n } = useTranslation('menu');
    const navigate = useNavigate();
    const dispatch = useDispatch<ThunkDispatch<RootState, unknown, Action>>();
    const isLoggedIn = useSelector((state: RootState) => !!state.auth.user);

    const title = config.title[i18n.language];

    return (
        <header className="header">
            <div className="header__content">
                <div className="header__nav-left" id="item-nav-title">
                    {config.appTitle !== undefined ? (
                        <h1>
                            {config.appTitle} • <strong>{title}</strong>
                        </h1>
                    ) : (
                        <h1>{title}</h1>
                    )}
                </div>
                <nav className="header__nav-right" aria-label={t('menu:HeaderNavigation')}>
                    <ul>
                        {isLoggedIn && config.showLogout !== false && (
                            <li className="tr__top-menu-element">
                                <button
                                    type="button"
                                    className="menu-button"
                                    onClick={() => dispatch(startLogout(navigate))}
                                >
                                    {t('menu:logout')}
                                </button>
                            </li>
                        )}
                        {config.languages.map((language) =>
                            i18n.language !== language ? (
                                <li className="tr__top-menu-element" key={`lang-${language}`}>
                                    <button
                                        type="button"
                                        className="menu-button em"
                                        lang={language}
                                        onClick={() => {
                                            i18n.changeLanguage(language);
                                            moment.locale(i18n.language);
                                        }}
                                    >
                                        {config.languageNames[language]}
                                    </button>
                                </li>
                            ) : null
                        )}
                    </ul>
                </nav>
            </div>
        </header>
    );
};

export default ParticipantHeader;
