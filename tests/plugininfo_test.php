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
 * Unit tests for tiny_pinyin\plugininfo.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_pinyin;

/**
 * Tests for the TinyMCE Chinese Pinyin plugininfo class.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \tiny_pinyin\plugininfo
 */
final class plugininfo_test extends \advanced_testcase {
    /**
     * Test available buttons and menu items registration.
     */
    public function test_buttons_and_menuitems(): void {
        $this->assertSame(['tiny_pinyin/tiny_pinyin_insert'], plugininfo::get_available_buttons());
        $this->assertSame([
            'tiny_pinyin/tiny_pinyin_insert',
            'tiny_pinyin/tiny_pinyin_wordlist',
        ], plugininfo::get_available_menuitems());
    }

    /**
     * Test is_enabled() respects login state and tiny/pinyin:use capability.
     */
    public function test_is_enabled_capability(): void {
        $this->resetAfterTest(true);

        $course = $this->getDataGenerator()->create_course();
        $coursecontext = \context_course::instance($course->id);

        // Guest / not logged in cannot use the plugin.
        $this->setGuestUser();
        $this->assertFalse(plugininfo::is_enabled($coursecontext, [], []));

        // Enrolled student has tiny/pinyin:use by default.
        $student = $this->getDataGenerator()->create_and_enrol($course, 'student');
        $this->setUser($student);
        $this->assertTrue(plugininfo::is_enabled($coursecontext, [], []));

        // Admin always has access and receives valid plugin configuration.
        $this->setAdminUser();
        $this->assertTrue(plugininfo::is_enabled($coursecontext, [], []));

        $config = plugininfo::get_plugin_configuration_for_context($coursecontext, [], []);
        $this->assertSame($coursecontext->id, $config['contextid']);
        $this->assertIsBool($config['hasdictionary']);
    }
}
