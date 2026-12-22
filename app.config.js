const fs = require('fs');
const path = require('path');

function readAppNameConstant() {
  try {
    const src = fs.readFileSync(
      path.join(__dirname, 'src', 'constants', 'appConfig.js'),
      'utf8'
    );
    const match = src.match(/APP_NAME\s*=\s*['"]([^'"]+)['"]/);
    return match ? match[1].trim() : '';
  } catch {
    return '';
  }
}

module.exports = ({ config }) => {
  const appName = readAppNameConstant() || config.name || 'pickIt';
  const appSlug =
    appName.toLowerCase().replace(/[^a-z0-9-]+/g, '') ||
    config.slug ||
    'pickit';

  return {
    ...config,
    name: appName,
    slug: appSlug,
  };
};
