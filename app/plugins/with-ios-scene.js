// iOS 27 asserts at launch unless the app adopts the UIScene life cycle.
// Expo SDK 57's prebuild template predates this; add SceneDelegate (Expo's ExpoAppSceneDelegate),
// make AppDelegate an ExpoReactNativeFactoryProvider, and add the scene manifest.
// Remove when upgrading to an SDK whose template ships it (SDK 58).
const {
  withDangerousMod,
  withInfoPlist,
  withXcodeProject,
  IOSConfig,
} = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const SCENE_DELEGATE = `internal import Expo
import UIKit

class SceneDelegate: ExpoAppSceneDelegate {}
`;

function withFiles(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName);
      fs.writeFileSync(path.join(dir, 'SceneDelegate.swift'), SCENE_DELEGATE);

      const file = path.join(dir, 'AppDelegate.swift');
      let src = fs.readFileSync(file, 'utf8');
      src = src.replace(
        'class AppDelegate: ExpoAppDelegate {',
        'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {',
      );
      // React Native now starts from SceneDelegate; drop the window + startReactNative block.
      src = src.replace(
        /#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n([\s\S]*?)\s*factory\.startReactNative\([\s\S]*?launchOptions: launchOptions\)\n#endif\n/,
        (_m, mid) => `${mid.trim()}\n`,
      );
      fs.writeFileSync(file, src);
      return cfg;
    },
  ]);
}

module.exports = (config) => {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });
  config = withXcodeProject(config, (cfg) => {
    const name = cfg.modRequest.projectName;
    const project = cfg.modResults;
    const filepath = `${name}/SceneDelegate.swift`;
    if (!project.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: name,
        project,
      });
    }
    return cfg;
  });
  return withFiles(config);
};
