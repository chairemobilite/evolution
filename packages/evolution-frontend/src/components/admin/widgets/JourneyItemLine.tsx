/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';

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
    /** Secondary information, shown pale under the title. */
    details?: React.ReactNode;
};

/**
 * One visited place or trip of a journey in the interview summary, in aligned columns:
 * label, times, icons, then the title with its details under it.
 * @returns The line of the item
 */
export const JourneyItemLine = ({ label, times, icons, title, details }: JourneyItemLineProps) => (
    <span className={`admin__journey-item${times === undefined ? ' admin__journey-item--without-times' : ''}`}>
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
            {details && <span className="_pale">{details}</span>}
        </span>
    </span>
);
