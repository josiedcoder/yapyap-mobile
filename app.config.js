const fs = require('node:fs');
const path = require('node:path');

/**
 * app.json plus what depends on the build: the iPhone push entitlement, and Firebase for
 * Android pushes (google-services.json). Every build EAS makes for us
 * (dev client, preview, store) is signed with a distribution profile, so pushes always use
 * Apple's production service.
 * @param {import('expo/config').ConfigContext} context app.json, already read
 */
module.exports = ({ config: expo }) => {
  // EAS builds get the file from the GOOGLE_SERVICES_JSON file variable (it isn't in git);
  // local builds use google-services.json in this folder.
  const firebase = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync(path.join(__dirname, 'google-services.json')) ? './google-services.json' : null);
  return {
    ...expo,
    ios: {
      ...expo.ios,
      entitlements: { ...expo.ios?.entitlements, 'aps-environment': 'production' },
    },
    android: {
      ...expo.android,
      ...(firebase && { googleServicesFile: firebase }),
    },
  };
};
