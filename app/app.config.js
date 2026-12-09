const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
  withAppBuildGradle,
  withGradleProperties,
  withStringsXml,
  withXcodeProject,
} = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const SIGNING_ENV_PATH = path.resolve(__dirname, '.signing.env');
const KEYSTORE_PATH = path.resolve(__dirname, 'key.jks');

const SIGNING_KEYS = [
  'MYAPP_RELEASE_STORE_FILE',
  'MYAPP_RELEASE_STORE_PASSWORD',
  'MYAPP_RELEASE_KEY_ALIAS',
  'MYAPP_RELEASE_KEY_PASSWORD',
];

function loadSigningEnv() {
  if (!fs.existsSync(SIGNING_ENV_PATH)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(SIGNING_ENV_PATH, 'utf8')
      .split('\n')
      .filter((line) => /\S/.test(line) && !line.trimStart().startsWith('#') && line.includes('='))
      .map((line) => {
        const idx = line.indexOf('=');
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      }),
  );
}

function withAndroidReleaseSigning(config) {
  const env = loadSigningEnv();
  // gradle.properties is Latin-1; use an ASCII path relative to android/app/ to avoid corrupting non-ASCII parent folders
  const storePath = '../../key.jks';

  config = withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((item) => !SIGNING_KEYS.includes(item.key));
    c.modResults.push(
      { type: 'property', key: 'MYAPP_RELEASE_STORE_FILE', value: storePath },
      {
        type: 'property',
        key: 'MYAPP_RELEASE_STORE_PASSWORD',
        value: env.RELEASE_STORE_PASSWORD || '',
      },
      {
        type: 'property',
        key: 'MYAPP_RELEASE_KEY_ALIAS',
        value: env.RELEASE_KEY_ALIAS || '',
      },
      {
        type: 'property',
        key: 'MYAPP_RELEASE_KEY_PASSWORD',
        value: env.RELEASE_KEY_PASSWORD || '',
      },
    );
    return c;
  });

  config = withAppBuildGradle(config, (c) => {
    let gradle = c.modResults.contents;
    if (gradle.includes('signingConfigs.release')) return c;

    gradle = gradle.replace(
      /(signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\})/,
      `$1\n        release {\n            storeFile file(MYAPP_RELEASE_STORE_FILE)\n            storePassword MYAPP_RELEASE_STORE_PASSWORD\n            keyAlias MYAPP_RELEASE_KEY_ALIAS\n            keyPassword MYAPP_RELEASE_KEY_PASSWORD\n        }`,
    );

    const target = 'signingConfig signingConfigs.debug';
    const lastIdx = gradle.lastIndexOf(target);
    if (lastIdx !== -1) {
      gradle =
        gradle.slice(0, lastIdx) +
        'signingConfig signingConfigs.release' +
        gradle.slice(lastIdx + target.length);
    }

    c.modResults.contents = gradle;
    return c;
  });

  return config;
}

function withGradleHeap(config) {
  return withGradleProperties(config, (c) => {
    const idx = c.modResults.findIndex(
      (item) => item.type === 'property' && item.key === 'org.gradle.jvmargs',
    );
    const entry = {
      type: 'property',
      key: 'org.gradle.jvmargs',
      value: '-Xmx4096m -XX:MaxMetaspaceSize=1024m',
    };
    if (idx !== -1) {
      c.modResults[idx] = entry;
    } else {
      c.modResults.push(entry);
    }
    return c;
  });
}

// ponytail: build types, not product flavors — debug installs as ".dev" next to release,
// so no prebuild/env switch is needed to have both on one device (same as mydash).
// Ceiling: "dev" == debug. A signed *release* dev build would need real flavors.
function withAndroidDevVariant(config) {
  const releaseName = config.name || 'روعي';
  const devName = `${releaseName} Dev`;

  // resValue owns app_name, so the generated strings.xml must not also define it.
  config = withStringsXml(config, (c) => {
    const strings = c.modResults.resources.string;
    if (Array.isArray(strings)) {
      c.modResults.resources.string = strings.filter((item) => item.$?.name !== 'app_name');
    }
    return c;
  });

  return withAppBuildGradle(config, (c) => {
    let gradle = c.modResults.contents;
    if (gradle.includes('applicationIdSuffix ".dev"')) return c;

    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?debug\s*\{)/,
      `$1\n            applicationIdSuffix ".dev"\n            resValue "string", "app_name", "${devName}"`,
    );
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
      `$1\n            resValue "string", "app_name", "${releaseName}"`,
    );

    c.modResults.contents = gradle;
    return c;
  });
}

// Default-seed page colours (BASE background in constants/appearance.ts; a guard test
// keeps them in sync). Fixed at build time, so another seed may see a brief default tint.
const LAUNCH_BG = { light: '#FFF7F0', night: '#16120D' };

// Window and splash background follow the system day/night, not a hard-coded white.
function withAndroidThemeColors(config) {
  const set = (mode) => (c) => {
    for (const name of ['window_background', 'splashscreen_background']) {
      c.modResults = AndroidConfig.Colors.assignColorValue(c.modResults, {
        name,
        value: LAUNCH_BG[mode],
      });
    }
    return c;
  };
  config = withAndroidColors(config, set('light'));
  config = withAndroidColorsNight(config, set('night'));
  return withAndroidStyles(config, (c) => {
    const setItem = (styleName, parent, name, value) => {
      c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
        add: true,
        parent: { name: styleName, parent },
        name,
        value,
      });
    };
    setItem('AppTheme', 'Theme.AppCompat.DayNight.NoActionBar', 'android:windowBackground', '@color/window_background');
    return c;
  });
}

// iOS Release (archive) signing: manual, Apple Distribution + the App Store profiles
// (the team has no registered devices, so automatic signing can't archive). Lives here
// so prebuild (local or CI) applies it instead of hand-editing the pbxproj.
// Registered before the app.json plugins, so it runs after expo-widgets adds its target.
const IOS_TEAM_ID = 'N4Z388PVQT';
const IOS_RELEASE_PROFILES = {
  'com.increasinglabs.roi': 'Roi AppStore 1.0.0',
  'com.increasinglabs.roi.ExpoWidgetsTarget': 'Roi Widget AppStore 1.0.0',
};

function withIosReleaseSigning(config) {
  return withXcodeProject(config, (c) => {
    const configs = c.modResults.pbxXCBuildConfigurationSection();
    for (const entry of Object.values(configs)) {
      if (typeof entry !== 'object' || entry.name !== 'Release') continue;
      const settings = entry.buildSettings;
      const bundleId = String(settings.PRODUCT_BUNDLE_IDENTIFIER ?? '').replace(/"/g, '');
      const profile = IOS_RELEASE_PROFILES[bundleId];
      if (!profile) continue;
      settings.CODE_SIGN_STYLE = 'Manual';
      settings.DEVELOPMENT_TEAM = IOS_TEAM_ID;
      settings['"CODE_SIGN_IDENTITY[sdk=iphoneos*]"'] = '"Apple Distribution"';
      settings.PROVISIONING_PROFILE_SPECIFIER = `"${profile}"`;
    }
    return c;
  });
}

module.exports = ({ config }) => {
  config = withIosReleaseSigning(config);
  config = withAndroidThemeColors(config);
  config = withAndroidDevVariant(config);
  config = withGradleHeap(config);
  if (fs.existsSync(SIGNING_ENV_PATH) && fs.existsSync(KEYSTORE_PATH)) {
    config = withAndroidReleaseSigning(config);
  }
  return config;
};
