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
 * Client-side Pinyin conversion, tone detection, preview rendering, and word list extraction.
 *
 * @module     tiny_pinyin/pinyin_utils
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const VOWEL_TONES = {
    a: {'1': 'ā', '2': 'á', '3': 'ǎ', '4': 'à'},
    e: {'1': 'ē', '2': 'é', '3': 'ě', '4': 'è'},
    i: {'1': 'ī', '2': 'í', '3': 'ǐ', '4': 'ì'},
    o: {'1': 'ō', '2': 'ó', '3': 'ǒ', '4': 'ò'},
    u: {'1': 'ū', '2': 'ú', '3': 'ǔ', '4': 'ù'},
    'ü': {'1': 'ǖ', '2': 'ǘ', '3': 'ǚ', '4': 'ǜ'},
    A: {'1': 'Ā', '2': 'Á', '3': 'Ǎ', '4': 'À'},
    E: {'1': 'Ē', '2': 'É', '3': 'Ě', '4': 'È'},
    I: {'1': 'Ī', '2': 'Í', '3': 'Ǐ', '4': 'Ì'},
    O: {'1': 'Ō', '2': 'Ó', '3': 'Ǒ', '4': 'Ò'},
    U: {'1': 'Ū', '2': 'Ú', '3': 'Ǔ', '4': 'Ù'},
    'Ü': {'1': 'Ǖ', '2': 'Ǘ', '3': 'Ǚ', '4': 'Ǜ'},
};

const TONE_REGEX = {
    '1': /[āēīōūǖĀĒĪŌŪǕ]/u,
    '2': /[áéíóúǘÁÉÍÓÚǗ]/u,
    '3': /[ǎěǐǒǔǚǍĚǏǑǓǙ]/u,
    '4': /[àèìòùǜÀÈÌÒÙǛ]/u,
};

/**
 * Apply a tone diacritic (1-4) to the proper vowel in a plain Pinyin syllable.
 *
 * @param {string} base Plain syllable without tone digit.
 * @param {number} tone Tone number (1-4).
 * @returns {string}
 */
const applyToneMark = (base, tone) => {
    const chars = Array.from(base);
    let targetIndex = -1;

    // Rule 1: 'a' or 'e' always takes the tone mark.
    for (let i = 0; i < chars.length; i++) {
        const lower = chars[i].toLowerCase();
        if (lower === 'a' || lower === 'e') {
            targetIndex = i;
            break;
        }
    }

    // Rule 2: In 'ou', 'o' takes the tone mark.
    if (targetIndex === -1) {
        for (let i = 0; i < chars.length - 1; i++) {
            if (chars[i].toLowerCase() === 'o' && chars[i + 1].toLowerCase() === 'u') {
                targetIndex = i;
                break;
            }
        }
    }

    // Rule 3: Otherwise, the last vowel takes the tone mark (handles 'iu' and 'ui').
    if (targetIndex === -1) {
        for (let i = chars.length - 1; i >= 0; i--) {
            if (Object.prototype.hasOwnProperty.call(VOWEL_TONES, chars[i])) {
                targetIndex = i;
                break;
            }
        }
    }

    if (targetIndex !== -1 && VOWEL_TONES[chars[targetIndex]]?.[tone]) {
        chars[targetIndex] = VOWEL_TONES[chars[targetIndex]][tone];
    }

    return chars.join('');
};

/**
 * Detect tone number (1-5) from a diacritic Pinyin syllable.
 *
 * @param {string} syllable Pinyin syllable.
 * @returns {number}
 */
export const detectTone = (syllable) => {
    for (let tone = 1; tone <= 4; tone++) {
        if (TONE_REGEX[tone].test(syllable)) {
            return tone;
        }
    }
    return 5;
};

/**
 * Convert a single syllable (numbered or diacritic) to tone-marked form with tone number.
 *
 * @param {string} syllable Raw syllable.
 * @returns {{text: string, tone: number}}
 */
export const convertSyllable = (syllable) => {
    const normalized = syllable
        .trim()
        .replace(/u:/g, 'ü')
        .replace(/U:/g, 'Ü')
        .replace(/v/g, 'ü')
        .replace(/V/g, 'Ü');

    if (!normalized) {
        return {text: '', tone: 5};
    }

    const match = normalized.match(/^(.+?)([0-5])$/u);
    if (match) {
        const base = match[1];
        const tone = parseInt(match[2], 10);
        if (tone === 0 || tone === 5) {
            return {text: base, tone: 5};
        }
        return {text: applyToneMark(base, tone), tone};
    }

    return {text: normalized, tone: detectTone(normalized)};
};

/**
 * Parse a reading string into converted syllables with tone numbers.
 *
 * @param {string} reading Raw Pinyin reading.
 * @returns {Array<{text: string, tone: number}>}
 */
export const parseReading = (reading) => {
    const trimmed = reading.trim();
    if (!trimmed) {
        return [];
    }

    const syllables = [];
    const tokens = trimmed.split(/\s+/u).filter(Boolean);
    for (const token of tokens) {
        const parts = token.split(/(?<=[0-5])(?=[A-Za-züÜ])|'/u).filter(Boolean);
        for (const part of parts) {
            const converted = convertSyllable(part);
            if (converted.text) {
                syllables.push(converted);
            }
        }
    }

    return syllables;
};

/**
 * Convert a full reading string from numbered Pinyin to tone-marked Pinyin.
 *
 * @param {string} reading Raw Pinyin string.
 * @returns {string}
 */
export const convertReadingToToneMarks = (reading) => {
    const syllables = parseReading(reading);
    return syllables.map((s) => s.text).join(' ');
};

/**
 * Parse an inline annotation string "{hanzi|pinyin}" if matched.
 *
 * @param {string} selection Selected text from the editor.
 * @returns {{hanzi: string, pinyin: string, isEdit: boolean}}
 */
export const parseInlineSelection = (selection) => {
    const trimmed = selection.trim();
    const match = trimmed.match(/^\{([^{}|]+)\|([^{}|]+)\}$/u);
    if (match) {
        return {
            hanzi: match[1].trim(),
            pinyin: match[2].trim(),
            isEdit: true,
        };
    }
    return {
        hanzi: trimmed,
        pinyin: '',
        isEdit: false,
    };
};

/**
 * Build a safe DOM <ruby> element for live tone-colored preview.
 *
 * @param {string} hanzi Chinese characters.
 * @param {string} reading Pinyin reading.
 * @returns {HTMLElement|null}
 */
export const buildPreviewRuby = (hanzi, reading) => {
    const trimmedHanzi = hanzi.trim();
    const syllables = parseReading(reading);
    if (!trimmedHanzi || syllables.length === 0) {
        return null;
    }

    const chars = Array.from(trimmedHanzi);
    const ruby = document.createElement('ruby');
    ruby.setAttribute('lang', 'zh');

    if (chars.length === syllables.length) {
        chars.forEach((char, idx) => {
            const syllable = syllables[idx];
            const toneClass = `tiny-pinyin-tone-${syllable.tone}`;

            const rb = document.createElement('span');
            rb.className = toneClass;
            rb.textContent = char;

            const rt = document.createElement('rt');
            rt.className = toneClass;
            rt.textContent = syllable.text;

            ruby.appendChild(rb);
            ruby.appendChild(rt);
        });
    } else if (syllables.length === 1) {
        const toneClass = `tiny-pinyin-tone-${syllables[0].tone}`;

        const rb = document.createElement('span');
        rb.className = toneClass;
        rb.textContent = trimmedHanzi;

        const rt = document.createElement('rt');
        rt.className = toneClass;
        rt.textContent = syllables[0].text;

        ruby.appendChild(rb);
        ruby.appendChild(rt);
    } else {
        const rb = document.createElement('span');
        rb.textContent = trimmedHanzi;
        ruby.appendChild(rb);

        const rt = document.createElement('rt');
        syllables.forEach((syllable, idx) => {
            if (idx > 0) {
                rt.appendChild(document.createTextNode(' '));
            }
            const span = document.createElement('span');
            span.className = `tiny-pinyin-tone-${syllable.tone}`;
            span.textContent = syllable.text;
            rt.appendChild(span);
        });
        ruby.appendChild(rt);
    }

    return ruby;
};

/**
 * Extract deduplicated "hanzi|pinyin" entries from plain editor text.
 *
 * @param {string} plainText Plain text extracted from the editor.
 * @returns {string[]}
 */
export const extractWordlist = (plainText) => {
    const seen = new Map();
    const regex = /\{([^{}|]+)\|([^{}|]+)\}/gu;
    let match = regex.exec(plainText);

    while (match !== null) {
        const hanzi = match[1].trim();
        const reading = convertReadingToToneMarks(match[2].trim());
        if (hanzi && reading && !seen.has(hanzi)) {
            seen.set(hanzi, reading);
        }
        match = regex.exec(plainText);
    }

    const lines = [];
    seen.forEach((reading, hanzi) => {
        lines.push(`${hanzi}|${reading}`);
    });
    return lines;
};
