# Private SAT screenshot reader

The browser reads a user-selected raster screenshot locally. No screenshot, OCR text, name, score, file name or raw result is posted to a server, persisted by the reader, written to console, or placed in ordinary study backups. The surrounding results UI owns any deliberately accepted, minimal derived preferences. This reader does not diagnose gaps or claim that OCR text is correct.

`SatScreenshotReader.read(file, {onProgress, signal})` returns text, positioned lines/words and width/height. A disposable coordinator worker owns the Tesseract worker. Cancellation, timeout and page teardown can terminate that tree even during model initialization. A replacement after cancellation waits for the old owner to release its worker/canvas; concurrent large OCR jobs are not allowed. Each finished/failed read terminates workers and clears its timeout; the full-resolution image and Blob URL are released just after drawing, and the canvas is released as soon as its bounded PNG is encoded. No extra RGBA pixel copy is retained with the result. The initial image decoder is HTMLImageElement/canvas, not an iPhone-incompatible image API. Actual physical iPhone performance remains to be observed.

Limits: PNG/JPEG/WebP signature and MIME validation; 15 MiB compressed file, at most 16 million source pixels, max 20,000 pixels per edge; OCR canvas max 1600 pixels wide and four million pixels. Source below 100 pixels on either edge is rejected. A 45-second watchdog and one active read bound work. PDF/HEIC and arbitrarily large images are explicitly unsupported; the UI can request a screenshot. Text is not corrected into invented evidence; incomplete OCR must fail closed in the separate parser.

## Dependencies and provenance

- Tesseract.js **7.0.0** and Tesseract.js-core **7.0.0**, obtained from their official npm packages. Apache-2.0 licence files and the distributed bundle dependency notices are retained.
- English `tessdata_fast` model from official repository commit **87416418657359cb625c412a48b6e1d6d41c29bd**. The raw `eng.traineddata` is gzip-compressed deterministically (mtime 0); its Apache-2.0 licence is retained.
- All vendored file byte counts and SHA-256 digests are recorded in `src/sat-ocr-vendor/provenance.json`.
- Only LSTM OCR is enabled (OEM1, no legacy core or OSD). The three browser builds selectable by version7—plain LSTM, SIMD LSTM and relaxed-SIMD LSTM—are included. These `.wasm.js` files contain their Wasm bytes; separate `.wasm` copies are not required. Directory corePath lets upstream choose the supported build. Never turn on legacy OCR without adding the matching upstream build.
- Runtime paths are fixed, same-origin local assets. Language uses `cacheMethod: none`, avoiding Tesseract IndexedDB. No library, model or screenshot call goes to a CDN or recognition service. The minified upstream bundles contain unused default CDN constants, overridden by every invocation.

Large OCR assets are manifest group `ocr`, excluded from mandatory core install and the existing listening download. On first screenshot use the service worker verifies each requested model's exact bytes and SHA-256 before serving and opportunistically caching it. A model already used can work offline; first use still needs internet. A core update reuses only matching previously cached optional assets and never downloads unused OCR builds. Cache quota failures allow online reading to continue without promising offline availability. The first actually used build plus model is about 6 MB; all three shipped variants total about 14 MB but are not all downloaded to a device.

Sources:
- https://github.com/naptha/tesseract.js/tree/v7.0.0
- https://github.com/naptha/tesseract.js/blob/master/docs/api.md
- https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md
- https://github.com/tesseract-ocr/tessdata_fast/tree/87416418657359cb625c412a48b6e1d6d41c29bd

Verification uses synthetic or publicly released sample material only. No real learner screenshot was available or accessed during implementation.
