// plugins/withCleartextTraffic.js
// Allows the release APK to call the backend over plain http:// on the local
// Wi-Fi/hotspot (e.g. http://192.168.43.143:5002).
// Android 9+ blocks http:// in release builds by default; Expo Go allows it,
// which is why signup worked in Expo Go but not in the APK.
// EAS regenerates the android/ folder from app.json, so the setting must be
// applied here (the android/ folder is in .gitignore and is not uploaded).
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application?.[0];
    if (application) {
      application.$["android:usesCleartextTraffic"] = "true";
    }
    return cfg;
  });
};
