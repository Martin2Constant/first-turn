package app.premiertour.guide;

import android.net.Uri;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                String url = bridge == null ? null : bridge.getWebView().getUrl();
                String guide = url == null ? null : Uri.parse(url).getFragment();
                if (guide != null && !guide.isEmpty()) {
                    if (bridge.getWebView().canGoBack()) {
                        bridge.getWebView().goBack();
                    } else {
                        bridge.getWebView().evaluateJavascript("location.replace('#')", null);
                    }
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
    }
}
