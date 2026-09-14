// Dynamic Expo config: extends app.json with values that come from the environment.
// https://docs.expo.dev/workflow/configuration/#dynamic-configuration
//
// GOOGLE_MAPS_ANDROID_API_KEY — react-native-maps renders through the Google Maps SDK on Android,
// so the Android build needs an API key even though Findr only draws OpenStreetMap tiles on top
// (the "Maps SDK for Android" SKU is free/unlimited, but the key must exist). iOS uses Apple's
// MapKit and needs no key. Set the variable in your shell or EAS secrets before building Android.
//
// GOOGLE_IOS_URL_SCHEME — reversed iOS OAuth client id (com.googleusercontent.apps.xxxx) required by
// the native Google Sign-In config plugin so iOS can hand the OAuth result back to the app. A
// well-formed placeholder is used when the variable is missing so `expo prebuild` / CI exports
// still succeed; real Google sign-in on iOS needs the real value (see README → Phase 3 setup).
const GOOGLE_IOS_URL_SCHEME_PLACEHOLDER = 'com.googleusercontent.apps.placeholder';

module.exports = ({ config }) => {
  const androidApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME || GOOGLE_IOS_URL_SCHEME_PLACEHOLDER;
  return {
    ...config,
    android: {
      ...config.android,
      ...(androidApiKey ? { config: { googleMaps: { apiKey: androidApiKey } } } : {}),
    },
    plugins: [...(config.plugins ?? []), ['@react-native-google-signin/google-signin', { iosUrlScheme }]],
  };
};
