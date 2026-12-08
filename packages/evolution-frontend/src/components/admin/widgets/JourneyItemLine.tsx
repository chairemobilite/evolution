/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { stopActivationKeyPropagation } from '../../../services/admin/selectableKeyboard';

export type JourneyItemLineProps = {
    /** Short label of the item in the journey, like L1 for the first visited place. */
    label: string;
    /**
     * Times shown one under the other, like the arrival and departure times of a visited place.
     * Without times, the line has no times column.
     */
    times?: string[];
    /** Icons of the item, like the icon of the activity of a visited place. */
    icons: React.ReactNode;
    /** Main line of the item, shown beside the icons. */
    title: React.ReactNode;
    /** Secondary information, shown pale under the title. Hidden when the item is collapsed. */
    details?: React.ReactNode;
    /**
     * When set, a chevron before the label collapses or expands the item. The details are
     * hidden by this line, any other content of the item is hidden by the caller.
     */
    collapse?: {
        isCollapsed: boolean;
        onToggle: () => void;
    };
};

/**
 * One visited place or trip of a journey in the interview summary, in aligned columns:
 * collapse chevron, label, times, icons, then the title with its details under it.
 * @returns The line of the item
 */
export const JourneyItemLine = ({ label, times, icons, title, details, collapse }: JourneyItemLineProps) => {
    const { t } = useTranslation(['admin']);
    return (
        <span className={`admin__journey-item${times === undefined ? ' admin__journey-item--without-times' : ''}`}>
            {/* Always present, so the labels of collapsible and other items stay aligned */}
            <span className="admin__journey-item__toggle">
                {collapse && (
                    <button
                        type="button"
                        aria-expanded={!collapse.isCollapsed}
                        title={t(
                            collapse.isCollapsed
                                ? 'interviewStats.labels.expandDetails'
                                : 'interviewStats.labels.collapseDetails'
                        )}
                        // The line is inside the selectable header of its box: toggling must not select the item
                        onClick={(event) => {
                            event.stopPropagation();
                            collapse.onToggle();
                        }}
                        onKeyDown={stopActivationKeyPropagation}
                    >
                        <FontAwesomeIcon icon={collapse.isCollapsed ? faChevronRight : faChevronDown} />
                    </button>
                )}
            </span>
            <span className="admin__journey-item__label">{label}</span>
            {times !== undefined && (
                <span className="admin__journey-item__times">
                    {times.map((time, index) => (
                        <span key={index}>{time}</span>
                    ))}
                </span>
            )}
            <span className="admin__journey-item__icons">{icons}</span>
            <span className="admin__journey-item__text">
                <span>{title}</span>
                {details && !collapse?.isCollapsed && <span className="_pale">{details}</span>}
            </span>
        </span>
    );
};
