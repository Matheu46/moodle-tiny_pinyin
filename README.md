# TinyMCE Chinese Pinyin (`tiny_pinyin`)

A Moodle TinyMCE editor plugin for authoring, previewing, and managing Chinese Pinyin inline annotations (`{汉字|pinyin}`), designed as a companion to [filter_pinyin](https://github.com/Matheu46/moodle-filter_pinyin).

## Features

- **Insert & Edit Pinyin Modal**: Select Chinese characters (or an existing `{汉字|pinyin}` annotation) and open the dialog from the TinyMCE toolbar, selection quickbar, or **Insert** menu to add, edit, or remove inline Pinyin markup.
- **Live Tone-Colored `<ruby>` Preview**: Preview how characters and Pinyin tones will render in real time as you type.
- **Numbered-to-Tone-Mark Converter**: Type numbered Pinyin (`ni3 hao3`, `lv4`, `ma5`, `zhong1guo2`) and convert to proper Hanyu Pinyin tone marks (`nǐ hǎo`, `lǜ`, `ma`, `zhōng guó`) with one click or automatically on insert.
- **Offline Dictionary Auto-Suggestion**: When [filter_pinyin](https://github.com/Matheu46/moodle-filter_pinyin) is installed, automatically suggests Pinyin readings for Simplified and Traditional Chinese selections using its bundled 18,091-entry HSK dictionary.
- **Reverse Pinyin → Hanzi Lookup**: Type toneless, numbered, or tone-marked Pinyin (`zhongguo`, `shi4`, `nǐ hǎo`) in the modal to browse clickable Hanzi suggestions sorted by HSK level — ideal for learners or classrooms without a Chinese IME installed.
- **Word List Extractor**: Extracts all inline `{汉字|pinyin}` annotations from the editor into a deduplicated `汉字|pinyin` list with one-click copy, ready to paste into your course, activity, or site `filter_pinyin` word list.
- **Privacy-Friendly**: Implements Moodle's `null_provider` — stores no personal data.

## Requirements

- Moodle 4.5 or later (tested on Moodle 5.x)
- PHP 8.1 or later
- Optional (recommended): [filter_pinyin](https://github.com/Matheu46/moodle-filter_pinyin) for rendering `{汉字|pinyin}` annotations and enabling dictionary suggestions.

## Installation

### Via ZIP / Moodle Admin
1. Extract the plugin to `lib/editor/tiny/plugins/pinyin` (or `public/lib/editor/tiny/plugins/pinyin` in Moodle 5.1+).
2. Visit **Site administration → Notifications** to complete installation.
3. Verify the plugin is enabled under **Site administration → Plugins → Text editors → TinyMCE editor → General settings**.

### Via Composer
```bash
composer require matheu46/moodle-tiny_pinyin
```

## Acknowledgements & Inspiration

Inspired by [moodle-tiny_ruby](https://github.com/adamjenkins/moodle-tiny_ruby) by Adam Jenkins (for Japanese furigana in TinyMCE).

## License

Copyright © 2026 Matheus Mathias

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE) for details.
