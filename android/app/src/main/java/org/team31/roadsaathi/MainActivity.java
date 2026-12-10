package org.team31.roadsaathi;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import android.content.res.Configuration;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        applyFontScale();
    }
    private void applyFontScale() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));
        }
    }
    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        applyFontScale();
    }
}
