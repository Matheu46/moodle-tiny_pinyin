# Moodle plugin: tiny_pinyin

## v1.1.0 (2026-12-26)

### UX & Dictionary Improvements
- Simplified the modal interface by removing the **Suggest from dictionary** button and displaying clickable Pinyin suggestion chips directly below the Hanzi input (matching the Hanzi suggestion chips below Pinyin).
- Added support for multiple heteronym readings in `tiny_pinyin_lookup` (`readings` field) so characters like `说`, `行`, `重`, `得`, and `着` display all available readings with the primary `kMandarin` reading first.
- Indexed alternate heteronym readings in `tiny_pinyin_search` (e.g., `shui4` → `说`, `hang2` → `行`) and bumped cache key from `index_v1` to `index_v2`.

## v1.0.0 (2026-12-25)

Initial public release.

### Features
- Added TinyMCE toolbar button, selection quickbar button, and Insert menu items for Chinese Pinyin authoring.
- Added Insert/Edit Pinyin modal (`tiny_pinyin/modal`) with live tone-colored `<ruby>` preview, numbered-to-diacritic Pinyin conversion, and annotation removal.
- Added AJAX dictionary lookup (`tiny_pinyin_lookup`) integrating with `filter_pinyin`'s offline HSK dictionary when installed.
- Added reverse Pinyin-to-Hanzi search (`tiny_pinyin_search`) with cached inverted index (`db/caches.php`), multi-word phrase composition fallback, and clickable Hanzi suggestion chips in the modal.
- Added Word List Extractor modal (`tiny_pinyin/wordlist_modal`) to compile deduplicated `hanzi|pinyin` lines with one-click clipboard copy.
- Added input length limits (100 chars) on AJAX endpoints and delimiter sanitization (`{`, `}`, `|`) on modal insert.
- Added `tiny/pinyin:use` capability, Privacy API `null_provider`, English (`en`) and GitHub Actions CI covering Moodle 4.5 and `main`.
