const fs = require('fs');
let content = fs.readFileSync('main.jsx', 'utf8');

// Add import
content = content.replace(
  "import SettingsPage from './pages/SettingsPage';",
  "import SettingsPage from './pages/SettingsPage';\nimport SocialPage from './pages/SocialPage';"
);

// Add route
content = content.replace(
  '<Route path="settings" element={<SettingsPage />} />',
  '<Route path="settings" element={<SettingsPage />} />\n            <Route path="social" element={<SocialPage />} />'
);

fs.writeFileSync('main.jsx', content);
console.log('main.jsx patched');
