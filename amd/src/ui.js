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
 * Modal UI handlers for tiny_pinyin.
 *
 * @module     tiny_pinyin/ui
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Ajax from 'core/ajax';
import Modal from 'core/modal';
import Notification from 'core/notification';
import {getString} from 'core/str';
import Templates from 'core/templates';

import {component} from './common';
import {getContextId, hasDictionary} from './options';
import {
    buildPreviewRuby,
    convertReadingToToneMarks,
    extractWordlist,
    parseInlineSelection,
} from './pinyin_utils';

const SELECTORS = {
    FORM: '[data-region="tiny-pinyin-form"]',
    HANZI: '[data-field="hanzi"]',
    PINYIN: '[data-field="pinyin"]',
    WORDLIST: '[data-field="wordlist"]',
    PREVIEW: '[data-region="preview"]',
    SUGGEST_FEEDBACK: '[data-region="suggest-feedback"]',
    COPY_FEEDBACK: '[data-region="copy-feedback"]',
    CONVERT_BTN: '[data-action="convert"]',
    SUGGEST_BTN: '[data-action="suggest"]',
    SAVE_BTN: '[data-action="save"]',
    REMOVE_BTN: '[data-action="remove"]',
    CANCEL_BTN: '[data-action="cancel"]',
    COPY_BTN: '[data-action="copy"]',
};

/**
 * Escape text safely for HTML insertion into TinyMCE.
 *
 * @param {string} text Raw text.
 * @returns {string}
 */
const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

/**
 * Query the server-side filter_pinyin dictionary for a suggested Pinyin reading.
 *
 * @param {string} text Chinese characters.
 * @param {number} contextid Moodle context ID.
 * @returns {Promise<{found: boolean, pinyin: string}>}
 */
const lookupDictionary = (text, contextid) => {
    return Ajax.call([{
        methodname: 'tiny_pinyin_lookup',
        args: {text, contextid},
    }])[0];
};

/**
 * Render the live ruby preview inside the modal.
 *
 * @param {HTMLElement} previewEl Preview container element.
 * @param {string} hanzi Chinese characters.
 * @param {string} reading Pinyin reading.
 * @param {string} emptyText Fallback placeholder text.
 */
const updatePreview = (previewEl, hanzi, reading, emptyText) => {
    previewEl.textContent = '';
    const ruby = buildPreviewRuby(hanzi, reading);
    if (ruby) {
        previewEl.appendChild(ruby);
    } else {
        const placeholder = document.createElement('span');
        placeholder.className = 'text-muted small';
        placeholder.textContent = emptyText;
        previewEl.appendChild(placeholder);
    }
};

/**
 * Build modal footer buttons for the insert/edit modal.
 *
 * @param {boolean} isEdit Whether editing an existing inline annotation.
 * @returns {Promise<string>}
 */
const buildInsertFooter = async(isEdit) => {
    const [saveLabel, removeLabel, cancelLabel] = await Promise.all([
        getString(isEdit ? 'update' : 'insert', component),
        getString('remove', component),
        getString('cancel', component),
    ]);

    const removeBtn = isEdit
        ? `<button type="button" class="btn btn-outline-danger me-auto" data-action="remove">${escapeHtml(removeLabel)}</button>`
        : '';

    return `${removeBtn}`
        + `<button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelLabel)}</button>`
        + `<button type="button" class="btn btn-primary" data-action="save">${escapeHtml(saveLabel)}</button>`;
};

/**
 * Open the Insert / Edit Chinese Pinyin modal dialog.
 *
 * @param {TinyMCE} editor The TinyMCE editor instance.
 */
export const openPinyinModal = async(editor) => {
    try {
        const selection = editor.selection.getContent({format: 'text'}) || '';
        const parsed = parseInlineSelection(selection);
        const dictAvailable = hasDictionary(editor);
        const contextId = getContextId(editor);

        const [title, body, footer, previewEmpty, suggestNotFound] = await Promise.all([
            getString('modaltitle', component),
            Templates.render(`${component}/modal`, {
                hanzi: parsed.hanzi,
                pinyin: parsed.pinyin,
                hasdictionary: dictAvailable,
                isedit: parsed.isEdit,
            }),
            buildInsertFooter(parsed.isEdit),
            getString('previewempty', component),
            getString('suggestnotfound', component),
        ]);

        const modal = await Modal.create({
            title,
            body,
            footer,
            removeOnClose: true,
        });

        modal.show();

        const root = modal.getRoot()[0];
        const hanziInput = root.querySelector(SELECTORS.HANZI);
        const pinyinInput = root.querySelector(SELECTORS.PINYIN);
        const previewEl = root.querySelector(SELECTORS.PREVIEW);
        const feedbackEl = root.querySelector(SELECTORS.SUGGEST_FEEDBACK);

        const refreshPreview = () => {
            updatePreview(previewEl, hanziInput.value, pinyinInput.value, previewEmpty);
        };

        const runSuggest = async(silent = false) => {
            const text = hanziInput.value.trim();
            if (!text || !dictAvailable || !contextId) {
                return;
            }
            feedbackEl.classList.add('d-none');
            try {
                const res = await lookupDictionary(text, contextId);
                if (res.found && res.pinyin) {
                    pinyinInput.value = res.pinyin;
                    refreshPreview();
                } else if (!silent) {
                    feedbackEl.textContent = suggestNotFound;
                    feedbackEl.classList.remove('d-none');
                }
            } catch (err) {
                if (!silent) {
                    Notification.exception(err);
                }
            }
        };

        const handleSave = () => {
            const hanzi = hanziInput.value.trim();
            const rawReading = pinyinInput.value.trim();
            if (!hanzi || !rawReading) {
                const form = root.querySelector(SELECTORS.FORM);
                form?.reportValidity();
                return;
            }
            const reading = convertReadingToToneMarks(rawReading) || rawReading;
            editor.insertContent(escapeHtml(`{${hanzi}|${reading}}`));
            modal.destroy();
        };

        hanziInput.addEventListener('input', refreshPreview);
        pinyinInput.addEventListener('input', refreshPreview);

        root.querySelector(SELECTORS.CONVERT_BTN)?.addEventListener('click', () => {
            pinyinInput.value = convertReadingToToneMarks(pinyinInput.value);
            refreshPreview();
        });

        root.querySelector(SELECTORS.SUGGEST_BTN)?.addEventListener('click', () => {
            runSuggest(false);
        });

        root.querySelector(SELECTORS.SAVE_BTN)?.addEventListener('click', handleSave);

        root.querySelector(SELECTORS.REMOVE_BTN)?.addEventListener('click', () => {
            const hanzi = hanziInput.value.trim() || parsed.hanzi;
            editor.insertContent(escapeHtml(hanzi));
            modal.destroy();
        });

        root.querySelector(SELECTORS.CANCEL_BTN)?.addEventListener('click', () => {
            modal.destroy();
        });

        root.querySelector(SELECTORS.FORM)?.addEventListener('submit', (event) => {
            event.preventDefault();
            handleSave();
        });

        refreshPreview();

        // Auto-suggest Pinyin if the user selected Chinese characters without an existing reading.
        if (!parsed.isEdit && parsed.hanzi && !parsed.pinyin && dictAvailable) {
            runSuggest(true);
        }
    } catch (error) {
        Notification.exception(error);
    }
};

/**
 * Open the Extract Pinyin Word List modal dialog.
 *
 * @param {TinyMCE} editor The TinyMCE editor instance.
 */
export const openWordlistModal = async(editor) => {
    try {
        const plainText = editor.getContent({format: 'text'}) || '';
        const lines = extractWordlist(plainText);
        const hasItems = lines.length > 0;
        const wordlist = lines.join('\n');

        const [title, body, copyLabel, cancelLabel] = await Promise.all([
            getString('wordlisttitle', component),
            Templates.render(`${component}/wordlist_modal`, {
                hasitems: hasItems,
                wordlist,
            }),
            getString('copy', component),
            getString('cancel', component),
        ]);

        const copyBtn = hasItems
            ? `<button type="button" class="btn btn-primary" data-action="copy">${escapeHtml(copyLabel)}</button>`
            : '';
        const footer = `<button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelLabel)}</button>`
            + copyBtn;

        const modal = await Modal.create({
            title,
            body,
            footer,
            removeOnClose: true,
        });

        modal.show();

        const root = modal.getRoot()[0];
        root.querySelector(SELECTORS.CANCEL_BTN)?.addEventListener('click', () => {
            modal.destroy();
        });

        root.querySelector(SELECTORS.COPY_BTN)?.addEventListener('click', async() => {
            const textarea = root.querySelector(SELECTORS.WORDLIST);
            const feedback = root.querySelector(SELECTORS.COPY_FEEDBACK);
            if (!textarea) {
                return;
            }
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(textarea.value);
                } else {
                    textarea.select();
                    document.execCommand('copy');
                }
                feedback?.classList.remove('d-none');
            } catch (err) {
                textarea.select();
            }
        });
    } catch (error) {
        Notification.exception(error);
    }
};
