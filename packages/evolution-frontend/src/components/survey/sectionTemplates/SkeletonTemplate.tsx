/*
 * Copyright 2024, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
// This is a skeleton template for a questionnaire section template. It is used
// to generate the code for a new section. It can be updated as desired.
import React from 'react';

import LoadingPage from 'chaire-lib-frontend/lib/components/pages/LoadingPage';
// Surveys need to update the path to the hook to evolution-frontend/lib/components/hooks/useSectionTemplate
import { SectionProps, useSectionTemplate } from '../../hooks/useSectionTemplate';

export const SegmentsSection: React.FC<SectionProps> = (props: SectionProps) => {
    const { preloaded } = useSectionTemplate(props);

    if (!preloaded) {
        return <LoadingPage />;
    }

    return (
        <section className={`survey-section survey-section-shortname-${props.shortname}`}>
            <div className="survey-section__content">Empty content</div>
        </section>
    );
};

export default SegmentsSection;
