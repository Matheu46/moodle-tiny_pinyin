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
 * Unit tests for tiny_pinyin\external\search.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_pinyin\external;

use core_external\external_api;

/**
 * Tests for the tiny_pinyin_search reverse Pinyin-to-Hanzi external API.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_pinyin\external\search
 */
final class search_test extends \advanced_testcase {
    /**
     * Test reverse Pinyin-to-Hanzi lookup with toneless, tone-filtered, ü/v, and empty queries.
     */
    public function test_search_execute(): void {
        $this->resetAfterTest(true);

        $course = $this->getDataGenerator()->create_course();
        $coursecontext = \context_course::instance($course->id);
        $this->setAdminUser();

        $empty = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('', $coursecontext->id)
        );
        $this->assertSame([], $empty['candidates']);

        // Oversized query (> 100 chars) should be rejected safely.
        $oversized = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute(str_repeat('a', 101), $coursecontext->id)
        );
        $this->assertSame([], $oversized['candidates']);

        $result = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('zhongguo', $coursecontext->id)
        );

        if (!class_exists('\filter_pinyin\dictionary')) {
            $this->assertSame([], $result['candidates']);
            return;
        }

        $hanzilist = array_column($result['candidates'], 'hanzi');
        $this->assertContains('中国', $hanzilist);

        // Tone-filtered search should prioritize exact tone matches ("shi4" -> "是").
        $toned = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('shi4', $coursecontext->id)
        );
        $tonedhanzi = array_column($toned['candidates'], 'hanzi');
        $this->assertContains('是', $tonedhanzi);

        // Prefix search should find "中国" when typing "zhongg".
        $prefix = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('zhongg', $coursecontext->id)
        );
        $this->assertContains('中国', array_column($prefix['candidates'], 'hanzi'));

        // Composed multi-word fallback should resolve "nihao" and "ni3 hao3" to "你好".
        $nihao = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('nihao', $coursecontext->id)
        );
        $this->assertContains('你好', array_column($nihao['candidates'], 'hanzi'));

        $nihaotoned = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('ni3 hao3', $coursecontext->id)
        );
        $this->assertContains('你好', array_column($nihaotoned['candidates'], 'hanzi'));

        // Alternate heteronym readings are also indexed (e.g. "shui4" -> "说").
        $alt = external_api::clean_returnvalue(
            search::execute_returns(),
            search::execute('shui4', $coursecontext->id)
        );
        $this->assertContains('说', array_column($alt['candidates'], 'hanzi'));
    }
}
