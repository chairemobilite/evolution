/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { render } from '@testing-library/react';
import type { UserRuntimeInterviewAttributes } from 'evolution-common/lib/services/questionnaire/types';
import ValidationLinks from '../ValidationLinks';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key })
}));

// The review links have their own tests: here, only their place in the menu matters
jest.mock('../InterviewReviewLinks', () => ({
    __esModule: true,
    default: () => <a title="reviewLinks" />
}));

jest.mock('chaire-lib-frontend/lib/components/modal/ConfirmModal', () => ({
    __esModule: true,
    default: () => null
}));

const defaultProps = {
    handleInterviewSummaryChange: jest.fn(),
    updateValuesByPath: jest.fn(),
    interviewIsQuestionable: false,
    interviewUuid: '11111111-1111-4111-8111-111111111111',
    refreshInterview: jest.fn(),
    refreshInterviewWithExtended: jest.fn(),
    resetInterview: jest.fn(),
    interview: {} as UserRuntimeInterviewAttributes
};

const getLinkTitles = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('a')).map((link) => link.getAttribute('title'));

describe('ValidationLinks', () => {
    test('shows the links in the review order, with the previous and next interviews', () => {
        const { container } = render(
            <ValidationLinks
                {...defaultProps}
                prevInterviewUuid="22222222-2222-4222-8222-222222222222"
                nextInterviewUuid="33333333-3333-4333-8333-333333333333"
            />
        );

        expect(getLinkTitles(container)).toEqual([
            'admin:closeInterviewSummary',
            'admin:prevInterview',
            'admin:nextInterview',
            'admin:editValidationInterview',
            'admin:refreshInterviewAndAudit',
            'admin:refreshInterviewAndAuditWithExtended',
            'reviewLinks',
            'admin:SetQuestionable',
            'admin:resetInterview'
        ]);
        expect(container.querySelectorAll('.admin__menu-separator').length).toEqual(10);
    });

    test('has no navigation group without previous and next interviews', () => {
        const { container } = render(<ValidationLinks {...defaultProps} />);

        expect(getLinkTitles(container)).toEqual([
            'admin:closeInterviewSummary',
            'admin:editValidationInterview',
            'admin:refreshInterviewAndAudit',
            'admin:refreshInterviewAndAuditWithExtended',
            'reviewLinks',
            'admin:SetQuestionable',
            'admin:resetInterview'
        ]);
        expect(container.querySelectorAll('.admin__menu-separator').length).toEqual(8);
    });
});
