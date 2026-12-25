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
 * TinyMCE command, button, and menu item registration for tiny_pinyin.
 *
 * @module     tiny_pinyin/commands
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getButtonImage} from 'editor_tiny/utils';
import {getString} from 'core/str';
import {
    component,
    icon,
    insertButtonName,
    wordlistMenuItemName,
} from './common';
import {openPinyinModal, openWordlistModal} from './ui';

/**
 * Prepare setup callback for registering tiny_pinyin UI controls.
 *
 * @returns {Promise<Function>}
 */
export const getSetup = async() => {
    const [
        buttonTitle,
        wordlistMenuItem,
        buttonImage,
    ] = await Promise.all([
        getString('buttontitle', component),
        getString('wordlistmenuitem', component),
        getButtonImage('icon', component),
    ]);

    return (editor) => {
        editor.ui.registry.addIcon(icon, buttonImage.html);

        editor.ui.registry.addButton(insertButtonName, {
            icon,
            tooltip: buttonTitle,
            onAction: () => openPinyinModal(editor),
        });

        editor.ui.registry.addMenuItem(insertButtonName, {
            icon,
            text: buttonTitle,
            onAction: () => openPinyinModal(editor),
        });

        editor.ui.registry.addMenuItem(wordlistMenuItemName, {
            icon,
            text: wordlistMenuItem,
            onAction: () => openWordlistModal(editor),
        });
    };
};
