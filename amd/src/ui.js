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
import {debounce} from 'core/utils';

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
    PINYIN_SUGGESTIONS: '[data-region="pinyin-suggestions"]',
    PINYIN_SUGGESTIONS_LIST: '[data-region="pinyin-suggestions-list"]',
    HANZI_SUGGESTIONS: '[data-region="hanzi-suggestions"]',
    HANZI_SUGGESTIONS_LIST: '[data-region="hanzi-suggestions-list"]',
    COPY_FEEDBACK: '[data-region="copy-feedback"]',
    CONVERT_BTN: '[data-action="convert"]',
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
 * Search the server-side filter_pinyin dictionary for Hanzi matching a Pinyin query.
 *
 * @param {string} query Pinyin input (toneless, numbered, or diacritic).
 * @param {number} contextid Moodle context ID.
 * @returns {Promise<{candidates: Array<{hanzi: string, pinyin: string, hsk: number}>}>}
 */
const searchHanziByPinyin = (query, contextid) => {
    return Ajax.call([{
        methodname: 'tiny_pinyin_search',
        args: {query, contextid, limit: 10},
    }])[0];
};

/**
 * Render clickable Hanzi suggestion chips inside the modal.
 *
 * @param {HTMLElement|null} wrapper Suggestions wrapper element.
 * @param {HTMLElement|null} listEl Chip list container.
 * @param {Array<{hanzi: string, pinyin: string, hsk: number}>} candidates Matching entries.
 * @param {Function} onSelect Callback receiving the selected candidate.
 */
const renderHanziSuggestions = (wrapper, listEl, candidates, onSelect = null) => {
    if (!wrapper || !listEl) {
        return;
    }
    listEl.textContent = '';
    if (!candidates || candidates.length === 0) {
        wrapper.classList.add('d-none');
        return;
    }

    candidates.forEach((candidate) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'btn btn-sm btn-outline-secondary tiny-pinyin-chip';
        chip.setAttribute('role', 'option');
        chip.setAttribute('aria-label', `${candidate.hanzi} (${candidate.pinyin})`);

        const hanziSpan = document.createElement('span');
        hanziSpan.className = 'tiny-pinyin-chip-hanzi';
        hanziSpan.textContent = candidate.hanzi;

        const pinyinSpan = document.createElement('span');
        pinyinSpan.className = 'tiny-pinyin-chip-pinyin';
        pinyinSpan.textContent = candidate.pinyin;

        chip.appendChild(hanziSpan);
        chip.appendChild(document.createTextNode(' '));
        chip.appendChild(pinyinSpan);

        chip.addEventListener('click', () => {
            if (onSelect) {
                onSelect(candidate);
            }
        });
        listEl.appendChild(chip);
    });

    wrapper.classList.remove('d-none');
};

/**
 * Render clickable Pinyin suggestion chips below the Hanzi input.
 *
 * @param {HTMLElement|null} wrapper Suggestions wrapper element.
 * @param {HTMLElement|null} listEl Chip list container.
 * @param {string[]} readings Suggested Pinyin readings (empty array hides the container).
 * @param {Function|null} onSelect Callback receiving the selected Pinyin.
 */
const renderPinyinSuggestions = (wrapper, listEl, readings, onSelect = null) => {
    if (!wrapper || !listEl) {
        return;
    }
    listEl.textContent = '';
    if (!readings || readings.length === 0) {
        wrapper.classList.add('d-none');
        return;
    }

    readings.forEach((reading) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'btn btn-sm btn-outline-secondary tiny-pinyin-chip';
        chip.setAttribute('role', 'option');
        chip.setAttribute('aria-label', reading);
        chip.textContent = reading;
        chip.addEventListener('click', () => {
            if (onSelect) {
                onSelect(reading);
            }
        });
        listEl.appendChild(chip);
    });

    wrapper.classList.remove('d-none');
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

        const [title, body, footer, previewEmpty] = await Promise.all([
            getString('modaltitle', component),
            Templates.render(`${component}/modal`, {
                hanzi: parsed.hanzi,
                pinyin: parsed.pinyin,
                hasdictionary: dictAvailable,
                isedit: parsed.isEdit,
            }),
            buildInsertFooter(parsed.isEdit),
            getString('previewempty', component),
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
        const pinyinSuggestionsWrapper = root.querySelector(SELECTORS.PINYIN_SUGGESTIONS);
        const pinyinSuggestionsList = root.querySelector(SELECTORS.PINYIN_SUGGESTIONS_LIST);
        const suggestionsWrapper = root.querySelector(SELECTORS.HANZI_SUGGESTIONS);
        const suggestionsList = root.querySelector(SELECTORS.HANZI_SUGGESTIONS_LIST);
        let lookupSeq = 0;
        let searchSeq = 0;

        const refreshPreview = () => {
            updatePreview(previewEl, hanziInput.value, pinyinInput.value, previewEmpty);
        };

        const applyPinyinSelection = (selectedPinyin) => {
            pinyinInput.value = selectedPinyin;
            refreshPreview();
        };

        const runPinyinLookup = debounce(async() => {
            const text = hanziInput.value.trim();
            if (!text || !dictAvailable || !contextId) {
                renderPinyinSuggestions(pinyinSuggestionsWrapper, pinyinSuggestionsList, []);
                return;
            }
            const currentSeq = ++lookupSeq;
            try {
                const res = await lookupDictionary(text, contextId);
                if (currentSeq !== lookupSeq) {
                    return;
                }
                let readings = [];
                if (res.readings && res.readings.length > 0) {
                    readings = res.readings;
                } else if (res.found && res.pinyin) {
                    readings = [res.pinyin];
                }
                if (readings.length > 0) {
                    renderPinyinSuggestions(
                        pinyinSuggestionsWrapper,
                        pinyinSuggestionsList,
                        readings,
                        applyPinyinSelection
                    );
                } else {
                    renderPinyinSuggestions(pinyinSuggestionsWrapper, pinyinSuggestionsList, []);
                }
            } catch (err) {
                renderPinyinSuggestions(pinyinSuggestionsWrapper, pinyinSuggestionsList, []);
            }
        }, 250);

        const runReverseSearch = debounce(async() => {
            const query = pinyinInput.value.trim();
            if (!query || !dictAvailable || !contextId) {
                renderHanziSuggestions(suggestionsWrapper, suggestionsList, []);
                return;
            }
            const currentSeq = ++searchSeq;
            try {
                const res = await searchHanziByPinyin(query, contextId);
                if (currentSeq !== searchSeq) {
                    return;
                }
                renderHanziSuggestions(
                    suggestionsWrapper,
                    suggestionsList,
                    res.candidates || [],
                    (candidate) => {
                        hanziInput.value = candidate.hanzi;
                        pinyinInput.value = candidate.pinyin;
                        refreshPreview();
                        renderHanziSuggestions(suggestionsWrapper, suggestionsList, []);
                    }
                );
            } catch (err) {
                // Keep typing smooth even if a transient search error occurs.
                renderHanziSuggestions(suggestionsWrapper, suggestionsList, []);
            }
        }, 250);

        const handleSave = () => {
            const hanzi = hanziInput.value.replace(/[{}|]/g, '').trim();
            const rawReading = pinyinInput.value.replace(/[{}|]/g, '').trim();
            if (!hanzi || !rawReading) {
                const form = root.querySelector(SELECTORS.FORM);
                form?.reportValidity();
                return;
            }
            const reading = convertReadingToToneMarks(rawReading) || rawReading;
            editor.insertContent(escapeHtml(`{${hanzi}|${reading}}`));
            modal.destroy();
        };

        hanziInput.addEventListener('input', () => {
            refreshPreview();
            if (dictAvailable) {
                runPinyinLookup();
            }
        });
        pinyinInput.addEventListener('input', () => {
            refreshPreview();
            if (dictAvailable) {
                runReverseSearch();
            }
        });

        root.querySelector(SELECTORS.CONVERT_BTN)?.addEventListener('click', () => {
            pinyinInput.value = convertReadingToToneMarks(pinyinInput.value);
            refreshPreview();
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

        // Auto-fill Pinyin when opening the modal with selected Chinese text and show alternate readings if any.
        if (!parsed.isEdit && parsed.hanzi && !parsed.pinyin && dictAvailable && contextId) {
            lookupDictionary(parsed.hanzi, contextId)
                .then((res) => {
                    if (res.found && res.pinyin && !pinyinInput.value.trim()) {
                        pinyinInput.value = res.pinyin;
                        refreshPreview();
                    }
                    if (res.readings && res.readings.length > 1) {
                        renderPinyinSuggestions(
                            pinyinSuggestionsWrapper,
                            pinyinSuggestionsList,
                            res.readings,
                            applyPinyinSelection
                        );
                    }
                    return res;
                })
                .catch(() => {
                    // Ignore initial auto-fill errors silently.
                });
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
