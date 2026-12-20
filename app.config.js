const fs = require('fs');

// Berkas google-services.json (dari Firebase) dipasang otomatis kalau sudah ada di folder proyek.
module.exports = ({ config }) => {
  if (fs.existsSync('./google-services.json')) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
