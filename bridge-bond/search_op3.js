const fs = require('fs');
const lines = fs.readFileSync('server.js', 'utf-8').split('\n');
const out = [];
lines.forEach((line, i) => {
    if (line.includes('/api/op/') && line.includes('/medidores')) {
        out.push(`Line ${i+1}: ${line.trim()}`);
    }
});
fs.writeFileSync('search_op_server.txt', out.join('\n'));
