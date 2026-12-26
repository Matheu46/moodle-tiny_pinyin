<?php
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
 * External API for looking up suggested Pinyin readings from the local dictionary.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_pinyin\external;

use context;
use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

/**
 * Looks up suggested Pinyin for Chinese characters using filter_pinyin's local dictionary when installed.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class lookup extends external_api {
    /** @var int Maximum allowed input length (in UTF-8 characters) to prevent excessive CPU usage. */
    private const MAX_INPUT_LENGTH = 100;

    /**
     * Describe the parameters for execute().
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'text' => new external_value(PARAM_TEXT, 'Chinese characters to look up'),
            'contextid' => new external_value(PARAM_INT, 'Context ID where the editor is used'),
        ]);
    }

    /**
     * Look up suggested Pinyin for the given Chinese text.
     *
     * @param string $text Chinese text to look up.
     * @param int $contextid Context ID for permission verification.
     * @return array
     */
    public static function execute(string $text, int $contextid): array {
        $params = self::validate_parameters(self::execute_parameters(), [
            'text' => $text,
            'contextid' => $contextid,
        ]);

        $context = context::instance_by_id($params['contextid']);
        self::validate_context($context);
        require_capability('tiny/pinyin:use', $context);

        $hanzi = trim($params['text']);
        if (
            $hanzi === '' ||
            mb_strlen($hanzi, 'UTF-8') > self::MAX_INPUT_LENGTH ||
            !class_exists('\filter_pinyin\dictionary')
        ) {
            return [
                'found' => false,
                'pinyin' => '',
                'readings' => [],
            ];
        }

        $dict = \filter_pinyin\dictionary::load();
        $entries = $dict['entries'];
        $maxlen = $dict['maxlen'];

        if (empty($entries)) {
            return [
                'found' => false,
                'pinyin' => '',
                'readings' => [],
            ];
        }

        // Exact match fast path (returns primary reading plus any alternate heteronym readings).
        if (isset($entries[$hanzi])) {
            $primary = $entries[$hanzi][0];
            $alts = $entries[$hanzi][2] ?? [];
            $readings = array_values(array_merge([$primary], is_array($alts) ? $alts : []));
            return [
                'found' => true,
                'pinyin' => $primary,
                'readings' => $readings,
            ];
        }

        // Forward maximum-matching fallback for multi-word selections.
        $chars = preg_split('//u', $hanzi, -1, PREG_SPLIT_NO_EMPTY);
        if ($chars === false || empty($chars)) {
            return [
                'found' => false,
                'pinyin' => '',
                'readings' => [],
            ];
        }

        $len = count($chars);
        $parts = [];
        $foundany = false;
        $i = 0;

        while ($i < $len) {
            $matched = false;
            $maxtry = min($maxlen, $len - $i);

            for ($try = $maxtry; $try >= 1; $try--) {
                $slice = implode('', array_slice($chars, $i, $try));
                if (isset($entries[$slice])) {
                    $parts[] = $entries[$slice][0];
                    $foundany = true;
                    $i += $try;
                    $matched = true;
                    break;
                }
            }

            if (!$matched) {
                $i++;
            }
        }

        $joined = implode(' ', $parts);
        return [
            'found' => $foundany,
            'pinyin' => $joined,
            'readings' => $foundany ? [$joined] : [],
        ];
    }

    /**
     * Describe the return value of execute().
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'found' => new external_value(PARAM_BOOL, 'Whether a Pinyin reading was found'),
            'pinyin' => new external_value(PARAM_TEXT, 'Primary suggested Pinyin reading'),
            'readings' => new external_multiple_structure(
                new external_value(PARAM_TEXT, 'Pinyin reading candidate'),
                'All suggested Pinyin readings (primary first, followed by heteronym alternates)'
            ),
        ]);
    }
}
