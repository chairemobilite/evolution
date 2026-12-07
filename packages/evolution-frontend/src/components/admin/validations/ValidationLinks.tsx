/*
 * Copyright 2024, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWindowClose } from '@fortawesome/free-solid-svg-icons/faWindowClose';
import { faPencilAlt } from '@fortawesome/free-solid-svg-icons/faPencilAlt';
import { faHandPaper } from '@fortawesome/free-solid-svg-icons/faHandPaper';
import { faChevronCircleRight } from '@fortawesome/free-solid-svg-icons/faChevronCircleRight';
import { faChevronCircleLeft } from '@fortawesome/free-solid-svg-icons/faChevronCircleLeft';
import { faClipboardList } from '@fortawesome/free-solid-svg-icons/faClipboardList';
import { faArrowsRotate } from '@fortawesome/free-solid-svg-icons/faArrowsRotate';
import { faBackwardFast } from '@fortawesome/free-solid-svg-icons/faBackwardFast';

import ConfirmModal from 'chaire-lib-frontend/lib/components/modal/ConfirmModal';
import { UserRuntimeInterviewAttributes } from 'evolution-common/lib/services/questionnaire/types';
import InterviewReviewLinks from './InterviewReviewLinks';
import TopMenuSeparator from './TopMenuSeparator';

type ValidationLinksProps = {
    handleInterviewSummaryChange: (uuid: string | null) => void;
    updateValuesByPath: (values: any) => void;
    interviewIsQuestionable: boolean;
    interviewUuid: string;
    nextInterviewUuid?: string;
    prevInterviewUuid?: string;
    refreshInterview: () => void;
    refreshInterviewWithExtended: () => void;
    resetInterview: () => void;
    interview: UserRuntimeInterviewAttributes;
};

const ValidationLinks: React.FunctionComponent<ValidationLinksProps> = ({
    handleInterviewSummaryChange,
    updateValuesByPath,
    interviewIsQuestionable,
    interviewUuid,
    nextInterviewUuid,
    prevInterviewUuid,
    refreshInterview,
    refreshInterviewWithExtended,
    resetInterview,
    interview
}: ValidationLinksProps) => {
    const { t } = useTranslation('admin');

    // State for confirmation modals
    const [showResetConfirmation, setShowResetConfirmation] = useState(false);
    const [showEditFrozenConfirmation, setShowEditFrozenConfirmation] = useState(false);

    // Check if interview is frozen
    const interviewIsFrozen = interview.is_frozen === true;

    const handleResetClick = (e: React.MouseEvent) => {
        e.preventDefault();
        setShowResetConfirmation(true);
    };

    // FIXME Add an option to not show this dialog again for the session when https://github.com/chairemobilite/transition/pull/1510 is merged
    const handleEditClick = (e: React.MouseEvent) => {
        e.preventDefault();
        if (interviewIsFrozen) {
            setShowEditFrozenConfirmation(true);
        } else {
            window.open(`/admin/survey/interview/${interviewUuid}`, '_blank');
        }
    };

    const handleResetConfirm = () => {
        resetInterview();
        setShowResetConfirmation(false);
    };

    const handleEditFrozenConfirm = () => {
        window.open(`/admin/survey/interview/${interviewUuid}`, '_blank');
        setShowEditFrozenConfirmation(false);
    };

    return (
        <p className="center _large">
            <TopMenuSeparator />
            <a
                href="#"
                onClick={(e) => {
                    e.preventDefault();
                    handleInterviewSummaryChange(null);
                }}
                title={t('admin:closeInterviewSummary')}
            >
                <FontAwesomeIcon icon={faWindowClose} />
            </a>
            {prevInterviewUuid && <TopMenuSeparator />}
            {prevInterviewUuid && (
                <a
                    href="#"
                    onClick={(e) => {
                        e.preventDefault();
                        handleInterviewSummaryChange(prevInterviewUuid);
                    }}
                    title={t('admin:prevInterview')}
                >
                    <FontAwesomeIcon icon={faChevronCircleLeft} />
                </a>
            )}
            {nextInterviewUuid && <TopMenuSeparator />}
            {nextInterviewUuid && (
                <a
                    href="#"
                    onClick={(e) => {
                        e.preventDefault();
                        handleInterviewSummaryChange(nextInterviewUuid);
                    }}
                    title={t('admin:nextInterview')}
                >
                    <FontAwesomeIcon icon={faChevronCircleRight} />
                </a>
            )}
            <TopMenuSeparator />
            <a href="#" onClick={handleEditClick} title={t('admin:editValidationInterview')}>
                <FontAwesomeIcon icon={faPencilAlt} />
            </a>
            <TopMenuSeparator />
            <a
                href="#"
                onClick={(e) => {
                    e.preventDefault();
                    refreshInterview();
                }}
                title={t('admin:refreshInterviewAndAudit')}
            >
                <FontAwesomeIcon icon={faArrowsRotate} />
            </a>
            <TopMenuSeparator />
            <a
                href="#"
                onClick={(e) => {
                    e.preventDefault();
                    refreshInterviewWithExtended();
                }}
                title={t('admin:refreshInterviewAndAuditWithExtended')}
            >
                <FontAwesomeIcon icon={faClipboardList} />
            </a>
            <TopMenuSeparator />
            <InterviewReviewLinks interviewUuid={interviewUuid} />
            <TopMenuSeparator />
            <a
                href="#"
                className={`_yellow${interviewIsQuestionable ? ' _active-background' : ''}`}
                title={t(interviewIsQuestionable ? 'admin:UnsetQuestionable' : 'admin:SetQuestionable')}
                onClick={(e) => {
                    e.preventDefault();
                    updateValuesByPath({ is_questionable: !interviewIsQuestionable });
                }}
            >
                <FontAwesomeIcon icon={faHandPaper} />
            </a>
            <TopMenuSeparator />
            <a href="#" className="_red" onClick={handleResetClick} title={t('admin:resetInterview')}>
                <FontAwesomeIcon icon={faBackwardFast} />
            </a>
            <TopMenuSeparator />
            {/* Confirmation modals */}
            <ConfirmModal
                isOpen={showResetConfirmation}
                closeModal={() => setShowResetConfirmation(false)}
                title={t('admin:resetInterviewConfirmTitle')}
                text={t('admin:resetInterviewConfirmMessage')}
                confirmAction={handleResetConfirm}
                confirmButtonLabel={t('admin:confirmButton')}
                cancelButtonLabel={t('admin:cancelButton')}
            />
            <ConfirmModal
                isOpen={showEditFrozenConfirmation}
                closeModal={() => setShowEditFrozenConfirmation(false)}
                title={t('admin:editReviewedInterviewConfirmTitle')}
                text={t('admin:editReviewedInterviewConfirmMessage')}
                confirmAction={handleEditFrozenConfirm}
                confirmButtonLabel={t('admin:confirmButton')}
                cancelButtonLabel={t('admin:cancelButton')}
            />
        </p>
    );
};

export default ValidationLinks;
