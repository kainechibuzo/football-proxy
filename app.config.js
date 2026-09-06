// Dynamic Expo config: extends app.json with values that come from the environment.
// https://docs.expo.dev/workflow/configuration/#dynamic-configuration
//
// GOOGLE_MAPS_ANDROID_API_KEY — react-native-maps renders through the Google Maps SDK on Android,
// so the Android build needs an API key even though Findr only draws OpenStreetMap tiles on top
// (the "Maps SDK for Android" SKU is free/unlimited, but the key must exist). iOS uses Apple's
// MapKit and needs no key. Set the variable in your shell or EAS secrets before building Android.
module.exports = ({ config }) => {
  const androidApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  return {
    ...config,
    android: {
      ...config.android,
      ...(androidApiKey ? { config: { googleMaps: { apiKey: androidApiKey } } } : {}),
    },
  };
};
