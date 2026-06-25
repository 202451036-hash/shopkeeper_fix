const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Config plugin to fix Firebase messaging notification color manifest conflict
 * This adds tools:replace attribute to resolve the manifest merger conflict
 */
const withAndroidManifestFix = (config) => {
  return withAndroidManifest(config, (config) => {
    const androidManifest = config.modResults;
    const { manifest } = androidManifest;

    // Ensure tools namespace is declared in the root manifest element
    if (!manifest.$) {
      manifest.$ = {};
    }
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    // Find the application element
    if (manifest.application && manifest.application[0]) {
      const application = manifest.application[0];
      
      // Ensure meta-data array exists
      if (!application['meta-data']) {
        application['meta-data'] = [];
      }
      
      // Find the existing meta-data element for notification color
      let metaDataFound = false;
      
      for (const metaData of application['meta-data']) {
        if (
          metaData.$ &&
          metaData.$['android:name'] === 'com.google.firebase.messaging.default_notification_color'
        ) {
          // Add tools:replace attribute to resolve conflict
          metaData.$['tools:replace'] = 'android:resource';
          metaDataFound = true;
          break;
        }
      }

      // If meta-data doesn't exist, create it with tools:replace
      if (!metaDataFound) {
        application['meta-data'].push({
          $: {
            'android:name': 'com.google.firebase.messaging.default_notification_color',
            'android:resource': '@color/notification_icon_color',
            'tools:replace': 'android:resource',
          },
        });
      }
    }

    return config;
  });
};

module.exports = withAndroidManifestFix;

