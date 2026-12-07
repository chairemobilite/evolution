/*
 * Copyright 2025, Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import moment from 'moment';
import { useTranslation } from 'react-i18next';
import config from 'evolution-common/lib/config/project.config';
import { dateToIsoWithTimezone, epochToDate } from 'evolution-common/lib/utils/DateTimeUtils';
import { Interview } from 'evolution-common/lib/services/baseObjects/interview/Interview';
import { AuditForObject } from 'evolution-common/lib/services/audits/types';
import AuditDisplay from '../AuditDisplay';
import { getReviewDecisionStatusBoxClass } from '../../../services/admin/reviewDecisionStatusHelper';
import { useReviewDecisionStatusByObject } from '../../../services/admin/useObjectReview';

export interface InterviewPanelProps {
    interview: Interview;
    audits?: AuditForObject[];
    showAuditErrorCode?: boolean;
}

/**
 * Color class of the number of days from the interview start to the travel
 * date. The longer the respondent has to remember back, the more trips may be
 * forgotten: green for the day before, then dark yellow, orange and red from 4
 * days before. Colors chosen by the review team. Zero or positive values,
 * where the date was assigned again later, have no color.
 */
const getDaysToTripsDateColorClass = (days: number): string | undefined => {
    if (days >= 0) {
        return undefined;
    }
    if (days === -1) {
        return '_green';
    }
    if (days === -2) {
        return '_yellow';
    }
    if (days === -3) {
        return '_orange';
    }
    return '_red';
};

export const InterviewPanel = ({ interview, audits, showAuditErrorCode }: InterviewPanelProps) => {
    const { t } = useTranslation(['admin']);

    const formattedTripsDate = interview.assignedDate ? moment(interview.assignedDate).format('dddd LL') : '-';
    // Calendar days from the interview start, in the survey's timezone, to the
    // travel date: negative when the trips are before the interview start.
    // FIXME A survey may assign a new travel date later in the interview, then
    // the difference can be zero or positive. The time of the last assignment
    // should be stored in the interview object, not only in the paradata, to
    // compute the delay from it.
    // NaN when the travel date or the interview start is missing or invalid.
    const startedAt = interview.paradata?.startedAt;
    const daysFromInterviewStartToTripsDate =
        interview.assignedDate && startedAt !== undefined && Number.isFinite(startedAt)
            ? moment
                .utc(interview.assignedDate)
                .diff(moment.utc(dateToIsoWithTimezone(epochToDate(startedAt), config.timezone)), 'days')
            : NaN;

    const reviewStatus = useReviewDecisionStatusByObject('interview', interview.uuid);
    const statusClassName = getReviewDecisionStatusBoxClass(reviewStatus);

    const languages = interview.paradata?.languages || [];
    const formattedLanguages = languages.map((language) => language.language || '?').join('|') || '?';

    return (
        <div className="admin__interview-stats" key="interview">
            {/* Plain disclosure rather than a SurveyObjectBox: the interview is the parent of
                every other survey object, so framing it adds noise, and its review controls
                live in the top menu next to the completion buttons. Only the status class is
                borrowed, which tints the panel the way the boxes below it are tinted. */}
            <details open className={statusClassName || undefined}>
                <summary>
                    <h4 style={{ display: 'inline', margin: 0 }}>{t('Interview')}</h4>
                </summary>
                <span className="_widget">
                    {t('interviewStats.labels.uuid')}: <span className="_strong">{interview.uuid}</span>
                </span>
                <span className="_widget">
                    {t('interviewStats.labels.accessCode')}:{' '}
                    <span className="_strong">{interview.accessCode || t('survey:None')}</span>
                </span>
                <span className="_widget">
                    {t(`interviewStats.labels.interviewLanguage${languages.length > 1 ? 's' : ''}`)}:{' '}
                    <span className="_strong">{formattedLanguages}</span>
                </span>
                <span className="_widget">
                    {t('interviewStats.labels.travelDate')}: <span className="_strong">{formattedTripsDate}</span>
                </span>
                {!Number.isNaN(daysFromInterviewStartToTripsDate) && (
                    <span className="_widget">
                        {t('interviewStats.labels.daysFromInterviewStartToTravelDate')}:{' '}
                        <span
                            className={['_strong', getDaysToTripsDateColorClass(daysFromInterviewStartToTripsDate)]
                                .filter(Boolean)
                                .join(' ')}
                            title={
                                daysFromInterviewStartToTripsDate >= 0
                                    ? t('interviewStats.labels.travelDateAssignedLater')
                                    : undefined
                            }
                        >
                            {daysFromInterviewStartToTripsDate > 0
                                ? `+${daysFromInterviewStartToTripsDate}`
                                : daysFromInterviewStartToTripsDate}
                        </span>
                    </span>
                )}
                {/* Shown before the audits: the respondent's comments often explain them. */}
                <p className="_scrollable _small">
                    {t('respondentComments')}:{' '}
                    <span className="_oblique">
                        {interview.respondentComments || t('interviewStats.labels.noComments')}
                    </span>
                </p>
                {audits && audits.length > 0 && (
                    <AuditDisplay audits={audits} showAuditErrorCode={showAuditErrorCode} />
                )}
            </details>
        </div>
    );
};
