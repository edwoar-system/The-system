// App icons per skin (idea 5, next build). Writes one app icon set per skin into the app's asset catalog and lists
// them in ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES, on the main app target only (the widget and the Screen Time
// extensions have their own catalogs and must not look for these). The pictures are assets/icons/<skin>.png
// (1024×1024, no transparency), made by the icon script; the app switches with UIApplication.setAlternateIconName
// (modules/system-native, src/lib/phone.js). Names: "Skin" + the skin id with a capital, e.g. SkinRedgate.
// Only file work at prebuild time: loading this file does nothing, so `expo export` and over-the-air updates are safe.
const fs = require("fs");
const path = require("path");
const { IOSConfig, withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const pascal = (id) => id.replace(/(^|[-_ ])(\w)/g, (_, __, c) => c.toUpperCase());

function iconsIn(projectRoot) {
  const dir = path.join(projectRoot, "assets", "icons");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => /^[a-z]+\.png$/.test(f))
    .sort()
    .map((f) => ({ file: path.join(dir, f), name: `Skin${pascal(f.replace(/\.png$/, ""))}` }));
}

function withSkinIcons(config) {
  config = withDangerousMod(config, ["ios", async (cfg) => {
    const root = cfg.modRequest.projectRoot;
    const catalog = path.join(cfg.modRequest.platformProjectRoot, IOSConfig.XcodeUtils.getProjectName(root), "Images.xcassets");
    for (const icon of iconsIn(root)) {
      const set = path.join(catalog, `${icon.name}.appiconset`);
      fs.mkdirSync(set, { recursive: true });
      fs.copyFileSync(icon.file, path.join(set, "icon.png"));
      const contents = { images: [{ filename: "icon.png", idiom: "universal", platform: "ios", size: "1024x1024" }], info: { author: "expo", version: 1 } };
      fs.writeFileSync(path.join(set, "Contents.json"), `${JSON.stringify(contents, null, 2)}\n`);
    }
    return cfg;
  }]);
  config = withXcodeProject(config, (cfg) => {
    const names = iconsIn(cfg.modRequest.projectRoot).map((i) => i.name);
    if (!names.length) return cfg;
    const project = cfg.modResults;
    const app = project.getTarget("com.apple.product-type.application");
    if (!app?.target?.buildConfigurationList) return cfg;
    for (const [, conf] of IOSConfig.XcodeUtils.getBuildConfigurationsForListId(project, app.target.buildConfigurationList)) {
      conf.buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = `"${names.join(" ")}"`;
    }
    return cfg;
  });
  return config;
}

module.exports = withSkinIcons;
