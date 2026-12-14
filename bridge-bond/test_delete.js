const fetch = require('node-fetch');

(async () => {
  try {
    const res = await fetch('http://localhost:3001/api/op/43954', { method: 'DELETE' });
    const text = await res.text();
    console.log(`Status: ${res.status}`);
    console.log(`Body: ${text}`);
  } catch (err) {
    console.error(err);
  }
})();
