const fs = require('node:fs');
const path = require('node:path');

/**
 * app.json plus what depends on the build: the iPhone push entitlement, and Firebase for
 * Android pushes once google-services.json is in this folder. Every build EAS makes for us
 * (dev client, preview, store) is signed with a distribution profile, so pushes always use
 * Apple's production service.
 * @param {import('expo/config').ConfigContext} context app.json, already read
 */
module.exports = ({ config: expo }) => {
  const firebase = fs.existsSync(path.join(__dirname, 'google-services.json'));
  return {
    ...expo,
    ios: {
      ...expo.ios,
      entitlements: { ...expo.ios?.entitlements, 'aps-environment': 'production' },
    },
    android: {
      ...expo.android,
      ...(firebase && { googleServicesFile: './google-services.json' }),
    },
  };
};
