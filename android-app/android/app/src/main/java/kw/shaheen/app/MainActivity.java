package kw.shaheen.app;

import android.webkit.CookieManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** Android keeps new cookies (the login) in memory and writes them to disk later;
     *  if the app is swiped away first, the login is lost. Write them out whenever the app leaves the screen. */
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    public void onStop() {
        super.onStop();
        CookieManager.getInstance().flush();
    }
}
