/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { NavLink } from 'react-router';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import moment from 'moment';

import config from 'chaire-lib-common/lib/config/shared/project.config';
import { RootState } from '../../store/configureStore';

/**
 * Header of the participant home page. The participant is not logged in on
 * this page, so it only shows the title, the login link and the language
 * buttons. The login link is hidden until the participant consents, as the
 * login page redirects to the home page before that (see ConsentedRoute).
 */
const HomePageHeader: React.FunctionComponent = () => {
    const { t, i18n } = useTranslation('menu');
    const hasConsented = useSelector((state: RootState) => !!state.survey.hasConsent);

    const title = config.title[i18n.language];

    return (
        <header className="header">
            <div className="header__content">
                <nav className="header__nav-left" id="item-nav-title">
                    {config.appTitle !== undefined ? (
                        <h1>
                            {config.appTitle} • <strong>{title}</strong>
                        </h1>
                    ) : (
                        <h1>{title}</h1>
                    )}
                </nav>
                <nav className="header__nav-right">
                    <ul>
                        {hasConsented && config.showLogin !== false && (
                            <li className="tr__top-menu-element">
                                <NavLink className="menu-button" to="/login">
                                    {t('menu:login')}
                                </NavLink>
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

export default HomePageHeader;
