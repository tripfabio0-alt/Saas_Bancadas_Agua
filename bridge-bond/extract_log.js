const fs = require('fs');
const lines = fs.readFileSync('c:\\Users\\User\\Documents\\GitHub\\Saas_Bancadas_Novo\\bridge-bond\\sync_debug.log', 'utf8').split('\n');
const lastLines = lines.slice(-100);
fs.writeFileSync('c:\\Users\\User\\Documents\\GitHub\\Saas_Bancadas_Novo\\bridge-bond\\debug_output.json', JSON.stringify({ lines: lastLines }, null, 2));
