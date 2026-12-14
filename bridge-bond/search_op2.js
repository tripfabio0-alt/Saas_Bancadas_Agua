const fs = require('fs');
const lines = fs.readFileSync('src/pages/Op.tsx', 'utf-8').split('\n');
const out = [];
lines.forEach((line, i) => {
    if (line.includes('global_uniao_op') || line.includes('api/op')) {
        out.push(`Line ${i+1}: ${line.trim()}`);
    }
});
fs.writeFileSync('search_op_out.txt', out.join('\n'));
