# COLOR PANIC release shrinking rules.
# The game calls these Java methods from JavaScript by name, so R8 must not rename or remove them.
-keepclassmembers class com.colorpanic.game.MainActivity$Share {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
