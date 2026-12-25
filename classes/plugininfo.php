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
 * Tiny Pinyin plugin for Moodle.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace tiny_pinyin;

use context;
use editor_tiny\editor;
use editor_tiny\plugin;
use editor_tiny\plugin_with_buttons;
use editor_tiny\plugin_with_configuration;
use editor_tiny\plugin_with_menuitems;

/**
 * Tiny Pinyin plugin information class.
 *
 * @package    tiny_pinyin
 * @copyright  2026 Matheus Mathias
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class plugininfo extends plugin implements
    plugin_with_buttons,
    plugin_with_configuration,
    plugin_with_menuitems {
    /**
     * Check whether the plugin is enabled for the given context.
     *
     * @param context $context The context that the editor is used within.
     * @param array $options The options passed in when requesting the editor.
     * @param array $fpoptions The filepicker options passed in when requesting the editor.
     * @param editor|null $editor The editor instance in which the plugin is initialised.
     * @return bool
     */
    public static function is_enabled(
        context $context,
        array $options,
        array $fpoptions,
        ?editor $editor = null
    ): bool {
        if (!isloggedin() || isguestuser()) {
            return false;
        }
        return has_capability('tiny/pinyin:use', $context);
    }

    /**
     * Get a list of the buttons provided by this plugin.
     *
     * @return string[]
     */
    public static function get_available_buttons(): array {
        return [
            'tiny_pinyin/tiny_pinyin_insert',
        ];
    }

    /**
     * Get a list of the menu items provided by this plugin.
     *
     * @return string[]
     */
    public static function get_available_menuitems(): array {
        return [
            'tiny_pinyin/tiny_pinyin_insert',
            'tiny_pinyin/tiny_pinyin_wordlist',
        ];
    }

    /**
     * Get the configuration for the plugin in the given context.
     *
     * @param context $context The context that the editor is used within.
     * @param array $options The options passed in when requesting the editor.
     * @param array $fpoptions The filepicker options passed in when requesting the editor.
     * @param editor|null $editor The editor instance in which the plugin is initialised.
     * @return array
     */
    public static function get_plugin_configuration_for_context(
        context $context,
        array $options,
        array $fpoptions,
        ?editor $editor = null
    ): array {
        return [
            'contextid' => $context->id,
            'hasdictionary' => class_exists('\filter_pinyin\dictionary'),
        ];
    }
}
