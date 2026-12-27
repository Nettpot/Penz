import fs from 'fs';
const m='android/app/src/main/AndroidManifest.xml';
fs.writeFileSync(m,fs.readFileSync(m,'utf8').replace('android:allowBackup="true"','android:allowBackup="false"'));
fs.writeFileSync('android/app/src/main/java/it/konti/app/MainActivity.java',`package it.konti.app;
import android.os.Bundle;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  }
}
`);

const res='android/app/src/main/res';
fs.cpSync('android-icons',res,{recursive:true});
fs.writeFileSync(res+'/values/ic_launcher_background.xml','<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#15243B</color></resources>\n');
const str=res+'/values/strings.xml';
fs.writeFileSync(str,fs.readFileSync(str,'utf8').replace(/>Konti</g,'>Penz<'));
