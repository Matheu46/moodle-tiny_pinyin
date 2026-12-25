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
 * Options helper for tiny_pinyin.
 *
 * @module     tiny_pinyin/options
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getPluginOptionName} from 'editor_tiny/options';
import {pluginName} from './common';

const contextIdName = getPluginOptionName(pluginName, 'contextid');
const hasDictionaryName = getPluginOptionName(pluginName, 'hasdictionary');

/**
 * Register TinyMCE options for tiny_pinyin.
 *
 * @param {TinyMCE} editor The TinyMCE editor instance.
 */
export const register = (editor) => {
    const registerOption = editor.options.register;

    registerOption(contextIdName, {
        processor: 'number',
        "default": 0,
    });

    registerOption(hasDictionaryName, {
        processor: 'boolean',
        "default": false,
    });
};

/**
 * Get the Moodle context ID for this editor.
 *
 * @param {TinyMCE} editor The TinyMCE editor instance.
 * @returns {number}
 */
export const getContextId = (editor) => editor.options.get(contextIdName);

/**
 * Check whether the filter_pinyin offline dictionary is available on the server.
 *
 * @param {TinyMCE} editor The TinyMCE editor instance.
 * @returns {boolean}
 */
export const hasDictionary = (editor) => editor.options.get(hasDictionaryName);
