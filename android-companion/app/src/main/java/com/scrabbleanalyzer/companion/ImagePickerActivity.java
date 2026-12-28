package com.scrabbleanalyzer.companion;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.widget.Toast;

public class ImagePickerActivity extends Activity {
    private static ValueCallback<Uri[]> pending;

    static void open(Context context, ValueCallback<Uri[]> callback, boolean multiple) {
        if (pending != null) pending.onReceiveValue(null);
        pending = callback;
        try {
            Intent intent = new Intent(context, ImagePickerActivity.class);
            intent.putExtra("multiple", multiple);
            if (!(context instanceof Activity)) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (RuntimeException error) {
            pending.onReceiveValue(null);
            pending = null;
            Toast.makeText(context, "Unable to open the image picker.", Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) return;
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, getIntent().getBooleanExtra("multiple", false));
        try {
            startActivityForResult(picker, 1);
        } catch (RuntimeException error) {
            finishResult(null);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != 1) return;
        Uri[] resultUris = null;
        if (result == RESULT_OK && data != null) {
            ClipData clips = data.getClipData();
            if (clips != null) {
                resultUris = new Uri[clips.getItemCount()];
                for (int i = 0; i < clips.getItemCount(); i++) resultUris[i] = clips.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                resultUris = new Uri[] { data.getData() };
            }
        }
        finishResult(resultUris);
    }

    private void finishResult(Uri[] uris) {
        if (pending != null) {
            pending.onReceiveValue(uris);
            pending = null;
        }
        finish();
    }
}
