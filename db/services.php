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
 * External service definitions for tiny_pinyin.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$functions = [
    'tiny_pinyin_lookup' => [
        'classname' => 'tiny_pinyin\external\lookup',
        'methodname' => 'execute',
        'description' => 'Look up suggested Pinyin for Chinese characters using the local filter_pinyin dictionary.',
        'type' => 'read',
        'ajax' => true,
        'loginrequired' => true,
    ],
    'tiny_pinyin_search' => [
        'classname' => 'tiny_pinyin\external\search',
        'methodname' => 'execute',
        'description' => 'Search for Chinese characters matching a Pinyin query using the local filter_pinyin dictionary.',
        'type' => 'read',
        'ajax' => true,
        'loginrequired' => true,
    ],
];
