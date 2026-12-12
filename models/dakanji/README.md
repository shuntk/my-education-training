# DaKanji handwriting trial

Source: [DaKanji-Single-Kanji-Recognition v2.0 release](https://github.com/dariyooo/DaKanji-Single-Kanji-Recognition/releases/tag/v2.0), downloaded 2026-12-12. The model comes from `char_classifier_onnx.zip`; labels come from `char_classifier_labels.zip` (the single string is converted to a JSON array without changing order). Both are MIT licensed; see [LICENSE](LICENSE).

Runtime: [onnxruntime-web 1.31.1](https://www.npmjs.com/package/onnxruntime-web/v/1.31.1), WASM-only ES module build, extracted from the official npm package. Runtime license is [../../vendor/onnxruntime/LICENSE](../../vendor/onnxruntime/LICENSE). Asset sizes and SHA-256 hashes are pinned in [assets.json](assets.json).

The ONNX model is 2,230,001 bytes and classifies 6,507 characters. All 80 first-grade kanji are in the label array. Runtime and labels bring the total downloaded payload to approximately 17.2 MB (before transfer compression). Model/runtime are lazy-loaded only when handwriting starts and subsequently cached by the service worker. No CDN, external inference API, handwritten image upload or image persistence is used.

Input is float32 NCHW `[1,1,64,64]`, named `image`; output is `probs`. Black ink is cropped, aspect ratio preserved, centered with padding, and inverted to bright strokes on black. CSS guidelines are excluded. Empty/tiny drawings are not graded. The model contains its own normalization and resize preprocessing. Inference runs in the browser with one WASM thread, avoiding SharedArrayBuffer requirements on GitHub Pages and iPhone.

Trial grading: a top candidate matching the expected glyph with score >= 0.4 is accepted; visually identical katakana/long-vowel glyphs (二/ニ, 力/カ, 夕/タ, 口/ロ, 一/ー) are accepted. A different top candidate with score >= 0.6 and expected glyph score < 0.1 prompts correction. Other results stay ungraded. These are provisional thresholds, not calibrated probabilities, mastery measures or penmanship scores. Character candidates and inference timing are available in a collapsed parent diagnostic panel.

Learning follows related groups with a visible example; testing shuffles all 80 and reveals the example after grading. Each has its own per-player 80-character cycle, ten per session, alongside independent reading progress. Only the first graded attempt affects the score. Deferred questions join the end-of-session review. Review does not alter the original score or cycle. An uncertain recognition can be deferred without an incorrect-recognition claim.

Validation includes browser initialization and actual handwritten straight-line characters, plus data/controller regression tests. iPhone hardware latency, child handwriting accuracy, unusual glyph variants, stroke order and stroke quality have not been validated. This is a recognition trial, not stroke-order instruction.
