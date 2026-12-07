/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import React from 'react';

/**
 * Vertical line between two links of the interview summary top menu, so that
 * icons that look alike read as separate links.
 * @returns A decorative separator, hidden from screen readers
 */
const TopMenuSeparator: React.FC = () => <span className="admin__menu-separator" aria-hidden="true" />;

export default TopMenuSeparator;
