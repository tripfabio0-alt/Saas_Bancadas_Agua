const fs = require('fs');
const db = fs.readFileSync('C:\\Users\\User\\Documents\\BD\\database4\\Data.accdb');
const str = db.toString('utf16le');
const matches = str.match(/[a-zA-Z0-9_\s]{2,20}/g);
const tables = new Set();
matches.forEach(m => {
  if (m.startsWith('26') || m.startsWith('2026') || m === 'Data' || m === 'FullData') {
    tables.add(m.trim());
  }
});
fs.writeFileSync('C:\\Users\\User\\Documents\\GitHub\\Saas_Bancadas_Novo\\bridge-bond\\tables_found.txt', [...tables].join('\n'));
