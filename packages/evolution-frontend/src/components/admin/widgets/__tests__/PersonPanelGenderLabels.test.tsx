/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import intervalPlural from 'i18next-intervalplural-postprocessor';
import type { Person } from 'evolution-common/lib/services/baseObjects/Person';
import enAdmin from '../../../../../../../locales/en/admin.json';
import frAdmin from '../../../../../../../locales/fr/admin.json';
import { PersonPanel } from '../PersonPanel';

// The gender labels are tested with the admin locales of Evolution and the
// interval plural post processor, as configured in the application, so that
// the age ranges of the `_interval` labels and their fallback are checked.

jest.mock('../../../../assets/images/admin/steering-wheel-solid.svg', () => 'steering-wheel.svg');

jest.mock('../../../../services/surveyObjectDecorators/VisitedPlaceDecorator', () => ({
    VisitedPlaceDecorator: jest.fn()
}));

jest.mock('../SurveyObjectBox', () => ({
    SurveyObjectBox: ({ summary, children }: { summary?: React.ReactNode; children: React.ReactNode }) => (
        <div>
            {summary}
            {children}
        </div>
    )
}));

jest.mock('../../../../services/admin/useObjectReview', () => ({
    useReviewDecisionStatusByObject: jest.fn(() => ({}))
}));

jest.mock('../../../../services/admin/reviewDecisionStatusHelper');

const personUuid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const i18n = i18next.createInstance();

beforeAll(async () => {
    await i18n.use(intervalPlural).init({
        lng: 'fr',
        resources: { en: { admin: enAdmin }, fr: { admin: frAdmin } },
        interpolation: { escapeValue: false }
    });
});

/**
 * Render the panel of a person and return its summary line.
 * @param personAttributes Attributes of the person, added to its id
 */
const renderPersonSummary = (personAttributes: Partial<Person>) =>
    render(
        <I18nextProvider i18n={i18n}>
            <PersonPanel
                person={{ _uuid: personUuid, ...personAttributes } as Person}
                personId={personUuid}
                selectPlace={jest.fn()}
                selectTrip={jest.fn()}
            />
        </I18nextProvider>
    ).container.querySelector('summary');

describe('PersonPanel gender labels', () => {
    test.each<{ description: string; language: string; personAttributes: Partial<Person>; expected: string }>([
        {
            description: 'female gender under 16 years old is a girl',
            language: 'fr',
            personAttributes: { gender: 'female', age: 15 },
            expected: 'Fille'
        },
        {
            description: 'male gender of a newborn is a boy',
            language: 'fr',
            personAttributes: { gender: 'male', age: 0 },
            expected: 'Garçon'
        },
        {
            description: 'female gender at 16 years old falls back to the label of the value',
            language: 'fr',
            personAttributes: { gender: 'female', age: 16 },
            expected: 'Femme'
        },
        {
            description: 'female gender without age uses the label of the value',
            language: 'fr',
            personAttributes: { gender: 'female' },
            expected: 'Femme'
        },
        {
            description: 'gender without an interval label uses the label of the value',
            language: 'fr',
            personAttributes: { gender: 'custom', age: 10 },
            expected: 'Autre'
        },
        {
            description: 'sex assigned at birth without gender uses the interval label',
            language: 'fr',
            personAttributes: { sexAssignedAtBirth: 'male', age: 10 },
            expected: 'Garçon'
        },
        {
            description: 'sex assigned at birth without gender and age uses the label of the value',
            language: 'fr',
            personAttributes: { sexAssignedAtBirth: 'male' },
            expected: 'Homme'
        },
        {
            description: 'unknown without gender and sex, with an age',
            language: 'fr',
            personAttributes: { age: 10 },
            expected: '?'
        },
        {
            description: 'unknown without gender, sex and age',
            language: 'fr',
            personAttributes: {},
            expected: '?'
        },
        {
            description: 'female gender under 16 years old is a girl in English',
            language: 'en',
            personAttributes: { gender: 'female', age: 15 },
            expected: 'Girl'
        },
        {
            description: 'male gender at 16 years old falls back to the label of the value in English',
            language: 'en',
            personAttributes: { gender: 'male', age: 16 },
            expected: 'Male'
        }
    ])('$description', async ({ language, personAttributes, expected }) => {
        await i18n.changeLanguage(language);
        expect(renderPersonSummary(personAttributes)).toHaveTextContent(`${expected} •`);
    });
});
