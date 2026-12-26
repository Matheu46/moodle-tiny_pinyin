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
 * External API for reverse Pinyin-to-Hanzi lookup using the local filter_pinyin dictionary.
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
 * Searches the offline HSK dictionary by Pinyin (toneless or toned) and returns matching Hanzi candidates.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class search extends external_api {
    /** @var int Maximum allowed query length (in UTF-8 characters) to prevent excessive CPU usage. */
    private const MAX_QUERY_LENGTH = 100;

    /** @var array<string, string> Map of tone-marked vowels to plain ASCII letters (ü -> v). */
    private const DIACRITIC_MAP = [
        'ā' => 'a', 'á' => 'a', 'ǎ' => 'a', 'à' => 'a',
        'ē' => 'e', 'é' => 'e', 'ě' => 'e', 'è' => 'e',
        'ī' => 'i', 'í' => 'i', 'ǐ' => 'i', 'ì' => 'i',
        'ō' => 'o', 'ó' => 'o', 'ǒ' => 'o', 'ò' => 'o',
        'ū' => 'u', 'ú' => 'u', 'ǔ' => 'u', 'ù' => 'u',
        'ǖ' => 'v', 'ǘ' => 'v', 'ǚ' => 'v', 'ǜ' => 'v', 'ü' => 'v',
        'Ā' => 'a', 'Á' => 'a', 'Ǎ' => 'a', 'À' => 'a',
        'Ē' => 'e', 'É' => 'e', 'Ě' => 'e', 'È' => 'e',
        'Ī' => 'i', 'Í' => 'i', 'Ǐ' => 'i', 'Ì' => 'i',
        'Ō' => 'o', 'Ó' => 'o', 'Ǒ' => 'o', 'Ò' => 'o',
        'Ū' => 'u', 'Ú' => 'u', 'Ǔ' => 'u', 'Ù' => 'u',
        'Ǖ' => 'v', 'Ǘ' => 'v', 'Ǚ' => 'v', 'Ǜ' => 'v', 'Ü' => 'v',
    ];

    /**
     * Describe the parameters for execute().
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'query' => new external_value(PARAM_TEXT, 'Pinyin query (toneless, numbered, or diacritic)'),
            'contextid' => new external_value(PARAM_INT, 'Context ID where the editor is used'),
            'limit' => new external_value(PARAM_INT, 'Maximum number of candidates to return', VALUE_DEFAULT, 10),
        ]);
    }

    /**
     * Search for Hanzi candidates matching the given Pinyin query.
     *
     * @param string $query Pinyin input (e.g. "nihao", "ni3 hao3", "shi4", "nǐ hǎo").
     * @param int $contextid Context ID for permission checks.
     * @param int $limit Maximum number of results (clamped to 1..20).
     * @return array
     */
    public static function execute(string $query, int $contextid, int $limit = 10): array {
        $params = self::validate_parameters(self::execute_parameters(), [
            'query' => $query,
            'contextid' => $contextid,
            'limit' => $limit,
        ]);

        $context = context::instance_by_id($params['contextid']);
        self::validate_context($context);
        require_capability('tiny/pinyin:use', $context);

        $limit = max(1, min(20, (int) $params['limit']));
        $rawquery = trim($params['query']);

        if (
            $rawquery === '' ||
            mb_strlen($rawquery, 'UTF-8') > self::MAX_QUERY_LENGTH ||
            !class_exists('\filter_pinyin\dictionary') ||
            !class_exists('\filter_pinyin\pinyin_converter')
        ) {
            return ['candidates' => []];
        }

        $toneless = self::normalize_toneless($rawquery);
        if ($toneless === '') {
            return ['candidates' => []];
        }

        $requestedtones = self::extract_requested_tones($rawquery);
        $index = self::get_inverted_index();
        $matches = [];
        $seen = [];

        // Exact toneless bucket first.
        if (isset($index[$toneless])) {
            $bucket = $index[$toneless];
            $matches = self::collect_candidates($bucket, $requestedtones, $limit, $seen);
        }

        // Prefix fallback when typing longer words (e.g. "zhongg" -> "中国") if we still have room.
        if (count($matches) < $limit && strlen($toneless) >= 2 && empty($requestedtones)) {
            foreach ($index as $key => $bucket) {
                if ($key === $toneless || !str_starts_with($key, $toneless)) {
                    continue;
                }
                foreach ($bucket as $entry) {
                    if (isset($seen[$entry[0]])) {
                        continue;
                    }
                    $seen[$entry[0]] = true;
                    $matches[] = [
                        'hanzi' => $entry[0],
                        'pinyin' => $entry[1],
                        'hsk' => $entry[2],
                    ];
                    if (count($matches) >= $limit) {
                        break 2;
                    }
                }
            }
        }

        // Composed multi-word fallback (e.g. "nihao", "ni3 hao3", "woaini") when no direct entry exists.
        if (empty($matches)) {
            $matches = self::compose_phrase_candidates($rawquery, $toneless, $index, $limit);
        }

        return ['candidates' => $matches];
    }

    /**
     * Describe the return structure of execute().
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'candidates' => new external_multiple_structure(
                new external_single_structure([
                    'hanzi' => new external_value(PARAM_TEXT, 'Chinese characters'),
                    'pinyin' => new external_value(PARAM_TEXT, 'Tone-marked Pinyin reading'),
                    'hsk' => new external_value(PARAM_INT, 'HSK level (1-7)'),
                ])
            ),
        ]);
    }

    /**
     * Normalize a Pinyin string to a lowercase toneless ASCII lookup key (ü/u: -> v).
     *
     * @param string $pinyin Raw Pinyin string.
     * @return string Normalized lookup key.
     */
    private static function normalize_toneless(string $pinyin): string {
        $text = str_replace(['u:', 'U:'], 'v', $pinyin);
        $text = strtr($text, self::DIACRITIC_MAP);
        $text = strtolower($text);
        return preg_replace('/[^a-z]/', '', $text) ?? '';
    }

    /**
     * Extract an explicit tone sequence if the user included tone digits or diacritics.
     *
     * @param string $query Raw user query.
     * @return int[] Tone numbers (1-5), or empty array when the query is toneless.
     */
    private static function extract_requested_tones(string $query): array {
        $hasdigits = (preg_match('/[0-5]/', $query) === 1);
        $hasdiacritics = (preg_match('/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙǕǗǙǛ]/u', $query) === 1);

        if (!$hasdigits && !$hasdiacritics) {
            return [];
        }

        $syllables = \filter_pinyin\pinyin_converter::parse_reading($query);
        return array_map(static fn(array $s): int => $s['tone'], $syllables);
    }

    /**
     * Filter and collect candidates from an exact toneless bucket, prioritizing tone matches.
     *
     * @param array $bucket List of [hanzi, pinyin, hsk] entries.
     * @param array $requestedtones Requested tone numbers (empty if toneless query).
     * @param int $limit Maximum results.
     * @param array $seen Map of already-added Hanzi keys.
     * @return array Candidate records.
     */
    private static function collect_candidates(array $bucket, array $requestedtones, int $limit, array &$seen): array {
        $exacttone = [];
        $fallback = [];

        foreach ($bucket as $entry) {
            if (isset($seen[$entry[0]])) {
                continue;
            }
            if (!empty($requestedtones)) {
                $syllables = \filter_pinyin\pinyin_converter::parse_reading($entry[1]);
                $entrytones = array_map(static fn(array $s): int => $s['tone'], $syllables);
                if ($entrytones === $requestedtones) {
                    $exacttone[] = $entry;
                } else {
                    $fallback[] = $entry;
                }
            } else {
                $fallback[] = $entry;
            }
        }

        $ordered = !empty($exacttone) ? $exacttone : $fallback;
        $results = [];

        foreach ($ordered as $entry) {
            if (isset($seen[$entry[0]])) {
                continue;
            }
            $seen[$entry[0]] = true;
            $results[] = [
                'hanzi' => $entry[0],
                'pinyin' => $entry[1],
                'hsk' => $entry[2],
            ];
            if (count($results) >= $limit) {
                break;
            }
        }

        return $results;
    }

    /**
     * Compose multi-word Hanzi candidates by segmenting Pinyin tokens or concatenated syllables.
     *
     * Handles phrases whose parts exist in the dictionary even when the full phrase does not
     * (for example, "nihao" / "ni3 hao3" -> "你" + "好" = "你好").
     *
     * @param string $rawquery Original user query.
     * @param string $toneless Normalized toneless ASCII query.
     * @param array $index Inverted dictionary index.
     * @param int $limit Maximum number of candidates to return.
     * @return array List of composed candidates ['hanzi', 'pinyin', 'hsk'].
     */
    private static function compose_phrase_candidates(string $rawquery, string $toneless, array $index, int $limit): array {
        $segments = self::split_query_segments($rawquery);

        // Try explicit space/tone-delimited segments first when there are multiple tokens.
        if (count($segments) > 1) {
            $composed = self::resolve_segments($segments, $index, $limit);
            if (!empty($composed)) {
                return $composed;
            }
        }

        // Fallback: greedy longest-match segmentation on the concatenated toneless string.
        $len = strlen($toneless);
        if ($len < 2) {
            return [];
        }

        $parts = [];
        $pos = 0;
        while ($pos < $len) {
            $matched = false;
            $maxtry = min(16, $len - $pos);
            for ($try = $maxtry; $try >= 1; $try--) {
                $slice = substr($toneless, $pos, $try);
                if (isset($index[$slice])) {
                    $parts[] = ['toneless' => $slice, 'tones' => []];
                    $pos += $try;
                    $matched = true;
                    break;
                }
            }
            if (!$matched) {
                return [];
            }
        }

        if (count($parts) < 2) {
            return [];
        }

        return self::resolve_segments($parts, $index, $limit);
    }

    /**
     * Split a raw Pinyin query into individual syllable/word segments with optional tone info.
     *
     * @param string $rawquery Raw Pinyin input.
     * @return array List of ['toneless' => string, 'tones' => int[]].
     */
    private static function split_query_segments(string $rawquery): array {
        $tokens = preg_split('/\s+/u', trim($rawquery), -1, PREG_SPLIT_NO_EMPTY);
        if ($tokens === false) {
            return [];
        }

        $segments = [];
        foreach ($tokens as $token) {
            $subparts = preg_split("/(?<=[0-5])(?=[A-Za-züÜ])|'/u", $token, -1, PREG_SPLIT_NO_EMPTY);
            if ($subparts === false) {
                continue;
            }
            foreach ($subparts as $sub) {
                $toneless = self::normalize_toneless($sub);
                if ($toneless !== '') {
                    $segments[] = [
                        'toneless' => $toneless,
                        'tones' => self::extract_requested_tones($sub),
                    ];
                }
            }
        }

        return $segments;
    }

    /**
     * Resolve segmented Pinyin parts into top composed Hanzi + Pinyin candidates.
     *
     * @param array $segments List of ['toneless' => string, 'tones' => int[]].
     * @param array $index Inverted dictionary index.
     * @param int $limit Maximum number of candidates to return.
     * @return array List of candidate records.
     */
    private static function resolve_segments(array $segments, array $index, int $limit): array {
        $persegment = (count($segments) <= 3) ? 3 : 1;
        $choices = [];

        foreach ($segments as $seg) {
            $key = $seg['toneless'];
            if (!isset($index[$key])) {
                return [];
            }
            $seen = [];
            $picked = self::collect_candidates($index[$key], $seg['tones'], $persegment, $seen);
            if (empty($picked)) {
                return [];
            }
            $choices[] = $picked;
        }

        // Combine segment choices, capped to $limit.
        $combos = [['hanzi' => '', 'pinyin' => '', 'hsk' => 1, 'score' => 0]];
        foreach ($choices as $segchoices) {
            $next = [];
            foreach ($combos as $prefix) {
                foreach ($segchoices as $item) {
                    $next[] = [
                        'hanzi' => $prefix['hanzi'] . $item['hanzi'],
                        'pinyin' => ($prefix['pinyin'] === '') ? $item['pinyin'] : ($prefix['pinyin'] . ' ' . $item['pinyin']),
                        'hsk' => max($prefix['hsk'], $item['hsk']),
                        'score' => $prefix['score'] + $item['hsk'],
                    ];
                }
            }
            usort($next, static fn(array $a, array $b): int => $a['score'] <=> $b['score']);
            $combos = array_slice($next, 0, $limit);
        }

        return array_map(static fn(array $c): array => [
            'hanzi' => $c['hanzi'],
            'pinyin' => $c['pinyin'],
            'hsk' => $c['hsk'],
        ], $combos);
    }

    /**
     * Build or fetch the cached inverted index mapping toneless Pinyin -> sorted [hanzi, pinyin, hsk] entries.
     *
     * @return array
     */
    private static function get_inverted_index(): array {
        $cache = \cache::make('tiny_pinyin', 'pinyinindex');
        $cached = $cache->get('index_v2');
        if (is_array($cached)) {
            return $cached;
        }

        $dict = \filter_pinyin\dictionary::load();
        $index = [];

        foreach ($dict['entries'] as $hanzi => $meta) {
            $reading = $meta[0];
            $level = (int) $meta[1];
            $key = self::normalize_toneless($reading);
            if ($key !== '') {
                $index[$key][] = [$hanzi, $reading, $level];
            }

            // Also index alternate heteronym readings so reverse search finds them (e.g. "shui4" -> "说").
            if (!empty($meta[2]) && is_array($meta[2])) {
                foreach ($meta[2] as $altreading) {
                    $altkey = self::normalize_toneless($altreading);
                    if ($altkey !== '') {
                        $index[$altkey][] = [$hanzi, $altreading, $level + 1];
                    }
                }
            }
        }

        // Sort each bucket by HSK level ascending (most common learner words first).
        foreach ($index as &$bucket) {
            usort($bucket, static function (array $a, array $b): int {
                if ($a[2] !== $b[2]) {
                    return $a[2] <=> $b[2];
                }
                return strcmp($a[0], $b[0]);
            });
        }
        unset($bucket);

        $cache->set('index_v2', $index);
        return $index;
    }
}
