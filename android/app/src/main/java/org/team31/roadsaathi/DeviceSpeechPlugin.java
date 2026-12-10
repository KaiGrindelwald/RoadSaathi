package org.team31.roadsaathi;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.os.Bundle;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.io.File;
import android.net.Uri;

@CapacitorPlugin(name = "DeviceSpeech")
public class DeviceSpeechPlugin extends Plugin {
    private TextToSpeech engine;
    private boolean ready = false;
    @Override public void load() {
        engine = new TextToSpeech(getContext(), status -> ready = status == TextToSpeech.SUCCESS);
        engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { playbackState(true); }
            @Override public void onDone(String id) { playbackState(false); }
            @Override public void onError(String id) { playbackState(false); }
            @Override public void onStop(String id, boolean interrupted) { playbackState(false); }
        });
    }
    private void playbackState(boolean playing) {
        getActivity().runOnUiThread(() -> { JSObject state = new JSObject(); state.put("playing", playing); notifyListeners("playbackState", state); });
    }
    @PluginMethod public void speak(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!ready) { call.reject("Android speech engine is not ready. Retry, or read the caption."); return; }
            String language = call.getString("language", "en");
            Locale locale = Locale.forLanguageTag(language.equals("en") ? "en-IN" : language + "-IN");
            int support = engine.setLanguage(locale);
            if (support == TextToSpeech.LANG_MISSING_DATA || support == TextToSpeech.LANG_NOT_SUPPORTED) {
                call.reject("This language voice is unavailable. Install its voice in Android Text-to-speech settings, or read the caption."); return;
            }
            engine.setSpeechRate(call.getFloat("rate", 1f));
            int status = engine.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, new Bundle(), "roadsaathi");
            if (status == TextToSpeech.ERROR) call.reject("Android speech playback failed. The caption remains available."); else call.resolve();
        });
    }
    @PluginMethod public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> { if (engine != null) engine.stop(); call.resolve(); });
    }
    @PluginMethod public void discardPhoto(PluginCall call) {
        try {
            String path = call.getString("path", "");
            if (path.isEmpty() || !path.startsWith("file:")) { call.resolve(); return; }
            File photo = new File(Uri.parse(path).getPath());
            String canonical = photo.getCanonicalPath();
            File external = getContext().getExternalCacheDir();
            boolean inCache = canonical.startsWith(getContext().getCacheDir().getCanonicalPath() + File.separator)
                || (external != null && canonical.startsWith(external.getCanonicalPath() + File.separator));
            // Never delete gallery content or anything outside this app's private caches.
            if (inCache && photo.isFile()) photo.delete();
            call.resolve();
        } catch (Exception error) { call.reject("Temporary photo cleanup failed."); }
    }
    @Override protected void handleOnPause() { if (engine != null) engine.stop(); }
    @Override protected void handleOnDestroy() { if (engine != null) { engine.stop(); engine.shutdown(); } }
}
