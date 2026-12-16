const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE_NAME =
  'expo.modules.notificationlistener.AppNotificationListenerService';

function ensureLauncherQuery(manifest) {
  if (!Array.isArray(manifest.queries)) {
    manifest.queries = [{}];
  } else if (!manifest.queries[0]) {
    manifest.queries[0] = {};
  }

  const queriesNode = manifest.queries[0];
  if (!Array.isArray(queriesNode.intent)) {
    queriesNode.intent = [];
  }

  const hasLauncherQuery = queriesNode.intent.some((intent) => {
    const hasMain = intent.action?.some(
      (a) => a.$?.['android:name'] === 'android.intent.action.MAIN'
    );
    const hasLauncher = intent.category?.some(
      (c) => c.$?.['android:name'] === 'android.intent.category.LAUNCHER'
    );
    return hasMain && hasLauncher;
  });

  if (!hasLauncherQuery) {
    queriesNode.intent.push({
      action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
      category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
    });
  }
}

function ensurePermissions(manifest) {
  if (!Array.isArray(manifest['uses-permission'])) {
    manifest['uses-permission'] = [];
  }

  const requiredPermissions = ['android.permission.POST_NOTIFICATIONS'];
  for (const permission of requiredPermissions) {
    const exists = manifest['uses-permission'].some(
      (entry) => entry.$?.['android:name'] === permission
    );
    if (!exists) {
      manifest['uses-permission'].push({
        $: { 'android:name': permission },
      });
    }
  }
}

function withNotificationListener(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    ensurePermissions(manifest);
    ensureLauncherQuery(manifest);

    const application = manifest.application?.[0];
    if (!application) {
      return modConfig;
    }

    if (!Array.isArray(application.service)) {
      application.service = [];
    }

    const alreadyRegistered = application.service.some(
      (service) => service.$?.['android:name'] === SERVICE_NAME
    );

    if (!alreadyRegistered) {
      application.service.push({
        $: {
          'android:name': SERVICE_NAME,
          'android:label': '@string/app_name',
          'android:permission':
            'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      });
    }

    return modConfig;
  });
}

module.exports = withNotificationListener;
