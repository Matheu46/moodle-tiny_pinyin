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
 * Unit tests for tiny_pinyin\external\lookup.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_pinyin\external;

use core_external\external_api;

/**
 * Tests for the tiny_pinyin_lookup external API.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_pinyin\external\lookup
 */
final class lookup_test extends \advanced_testcase {
    /**
     * Test dictionary lookup returns expected Pinyin when filter_pinyin is installed,
     * and handles empty/unknown input gracefully.
     */
    public function test_lookup_execute(): void {
        $this->resetAfterTest(true);

        $course = $this->getDataGenerator()->create_course();
        $coursecontext = \context_course::instance($course->id);
        $this->setAdminUser();

        $empty = external_api::clean_returnvalue(
            lookup::execute_returns(),
            lookup::execute('', $coursecontext->id)
        );
        $this->assertFalse($empty['found']);
        $this->assertSame('', $empty['pinyin']);

        // Oversized input (> 100 chars) should be rejected safely.
        $oversized = external_api::clean_returnvalue(
            lookup::execute_returns(),
            lookup::execute(str_repeat('中', 101), $coursecontext->id)
        );
        $this->assertFalse($oversized['found']);
        $this->assertSame('', $oversized['pinyin']);

        $result = external_api::clean_returnvalue(
            lookup::execute_returns(),
            lookup::execute('学习中文', $coursecontext->id)
        );

        if (class_exists('\filter_pinyin\dictionary')) {
            $this->assertTrue($result['found']);
            $this->assertStringContainsString('xué', $result['pinyin']);

            // Heteronym lookup returns primary reading first followed by alternate readings.
            $heteronym = external_api::clean_returnvalue(
                lookup::execute_returns(),
                lookup::execute('说', $coursecontext->id)
            );
            $this->assertTrue($heteronym['found']);
            $this->assertSame('shuō', $heteronym['pinyin']);
            $this->assertSame(['shuō', 'shuì'], $heteronym['readings']);
        } else {
            $this->assertFalse($result['found']);
        }
    }
}
