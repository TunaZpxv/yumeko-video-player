# Third-Party Licenses & LGPLv2.1+ Compliance

Yumeko Video Player V2.0's own source code is licensed under the **MIT License**.

## Dynamic Linking with `libmpv` and `FFmpeg`
- On Desktop targets, Yumeko Video Player loads `libmpv` (`libmpv.2.dylib` on macOS, `libmpv-2.dll` on Windows, `libmpv.so.2` on Linux) **dynamically at runtime** via `libloading`.
- Users may replace the bundled LGPLv2.1+ `libmpv` / `FFmpeg` shared libraries with their own compatible builds (or override the path via the `MPV_DYLIB_PATH` environment variable).
- When distributing binary releases, ensure only LGPL-compatible builds of `libmpv` and `FFmpeg` are bundled alongside the MIT-licensed application, or distribute under GPLv3 if GPL-enabled codecs/filters are included.
