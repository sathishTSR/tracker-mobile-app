const { withAndroidManifest } = require('expo/config-plugins');

const SERVICE_NAME =
  'expo.modules.notificationlistener.AppNotificationListenerService';

const BLOCKED_NETWORK_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.ACCESS_WIFI_STATE',
  'android.permission.ACCESS_LOCAL_NETWORK',
];

function ensurePermissions(manifest) {
  if (!Array.isArray(manifest['uses-permission'])) {
    manifest['uses-permission'] = [];
  }

  manifest['uses-permission'] = manifest['uses-permission'].filter(
    (entry) => !BLOCKED_NETWORK_PERMISSIONS.includes(entry.$?.['android:name'])
  );

  for (const permission of BLOCKED_NETWORK_PERMISSIONS) {
    manifest['uses-permission'].push({
      $: {
        'android:name': permission,
        'tools:node': 'remove',
      },
    });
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

function withNotificationListener(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    if (!manifest.$) {
      manifest.$ = {};
    }
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    ensurePermissions(manifest);
    ensureLauncherQuery(manifest);

    const application = manifest.application?.[0];
    if (!application) {
      return modConfig;
    }

    application.$ = {
      ...(application.$ || {}),
      'android:label': '${appName}',
      'android:allowBackup': 'false',
      'android:usesCleartextTraffic': 'false',
      'android:networkSecurityConfig': '@xml/network_security_config',
    };

    if (Array.isArray(application['meta-data'])) {
      for (const meta of application['meta-data']) {
        if (meta.$?.['android:name'] === 'expo.modules.updates.EXPO_UPDATES_CHECK_ON_LAUNCH') {
          meta.$['android:value'] = 'NEVER';
        }
      }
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
          'android:label': '${appName}',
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
