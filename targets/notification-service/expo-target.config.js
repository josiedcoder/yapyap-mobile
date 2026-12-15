/**
 * Runs for a moment when a push arrives on iPhone, to put the sender's photo on it.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: 'notification-service',
  name: 'YapLiveNotificationService',
  bundleIdentifier: '.notificationservice',
  deploymentTarget: '16.4',
  frameworks: ['UserNotifications', 'Intents'],
};
