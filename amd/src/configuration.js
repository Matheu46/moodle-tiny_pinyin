// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * TinyMCE toolbar and menu configuration for tiny_pinyin.
 *
 * @module     tiny_pinyin/configuration
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {
    insertButtonName,
    wordlistMenuItemName,
} from './common';
import {
    addMenubarItem,
    addQuickbarsToolbarItem,
    addToolbarButton,
} from 'editor_tiny/utils';

/**
 * Configure TinyMCE menus and toolbars for tiny_pinyin.
 *
 * @param {object} instanceConfig The TinyMCE instance configuration.
 * @returns {object}
 */
export const configure = (instanceConfig) => {
    let menu = addMenubarItem(instanceConfig.menu, 'insert', insertButtonName);
    menu = addMenubarItem(menu, 'insert', wordlistMenuItemName);

    return {
        // eslint-disable-next-line camelcase
        quickbars_selection_toolbar: addQuickbarsToolbarItem(
            instanceConfig.quickbars_selection_toolbar,
            '|',
            insertButtonName
        ),
        toolbar: addToolbarButton(instanceConfig.toolbar, 'content', insertButtonName),
        menu,
    };
};
