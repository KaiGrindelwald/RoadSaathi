# Talk action layout update — Android 1.0.1

The original-message button retained its content width while Translate and Speak had a zero flex basis. Global emergency word wrapping allowed their labels to become narrow columns. Interpreter actions now have a 12rem flex basis and a readable minimum width, normal word wrapping, and full-width stacked placement at viewports up to 520px. Wider layouts wrap actions into further rows instead of shrinking them. Status messages occupy a separate row.

Browser checks: at 360px the three visible actions measured 313px wide and 50/56/50px high; at 640px they measured 286.5/286.5/585px wide and 50/56/50px high. No live model calls were used. Screenshots are browser evidence, not physical Android testing.

The updated debug APK is `deliverables/RoadSaathi-layout-fix.apk`, version 1.0.1 / code 2, with the existing application ID. Install as an update; uninstalling is unnecessary and can erase preferences. Build and APK v2 signature verification pass, and packaged CSS exactly matches source. The original submission APK and source ZIP remain unchanged. Actual installation of this update on the user's phone remains to be verified.

Rebuild with `powershell -ExecutionPolicy Bypass -File scripts/android-build.ps1 -OutputApk deliverables/RoadSaathi-layout-fix.apk`.
