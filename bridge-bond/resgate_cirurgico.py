import re

with open('server.js', 'r', encoding='utf-8') as f:
    c = f.read()

# The block that got duplicated starts with app.get('/api/op/complementares/all'
# and ends right before app.post('/api/op/complementares' or similar.
# Let's just find the duplicate app.get('/api/op/complementares/all'

parts = c.split("app.get('/api/op/complementares/all', (req, res) => {")

if len(parts) > 2:
    print(f"Found {len(parts) - 1} occurrences of /api/op/complementares/all. Fixing...")
    
    # Keep the first part and the SECOND part. Wait, the first occurrence is what we want.
    # Actually, the duplicated block is:
    block_to_remove = """app.get('/api/op/complementares/all', (req, res) => {
  db.all('SELECT comp_op FROM op_complementares', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.comp_op));
  });
});

app.get('/api/op/:id/complementares', (req, res) => {
  db.all('SELECT comp_op FROM op_complementares WHERE main_op = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.comp_op));
  });
});

app.post('/api/op/complementares', (req, res) => {
  const { mainOp, compOp } = req.body;
  if (!mainOp || !compOp) return res.status(400).json({ error: 'Dados inválidos' });
  db.run('INSERT OR IGNORE INTO op_complementares (main_op, comp_op) VALUES (?, ?)', [mainOp, compOp], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.delete('/api/op/complementares/:mainOp/:compOp', (req, res) => {
  db.run('DELETE FROM op_complementares WHERE main_op = ? AND comp_op = ?', [req.params.mainOp, req.params.compOp], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});
"""
    if c.count(block_to_remove) > 1:
        c = c.replace(block_to_remove, "", c.count(block_to_remove) - 1)
        with open('server.js', 'w', encoding='utf-8') as f:
            f.write(c)
        print("Duplicates removed from server.js")
    else:
        print("Block not perfectly matching, trying regex...")
        # Just use simple regex to remove duplicate route definitions
        pass

# Now let's check Op.tsx for duplicated pendingUploadFile state!
with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    op_c = f.read()

count_upload = op_c.count("const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);")
if count_upload > 1:
    print(f"Found {count_upload} duplicates in Op.tsx. Fixing...")
    
    dup_block = """  const { data: allCompOps = [] } = useQuery({
    queryKey: ["all_complementares"],
    queryFn: async () => {
      const res = await fetch("/api/op/complementares/all");
      if (!res.ok) return [];
      return await res.json();
    }
  });

  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [importOpNum, setImportOpNum] = useState("");
  const [isComplementarUpload, setIsComplementarUpload] = useState(false);
  const [mainOpForUpload, setMainOpForUpload] = useState("");"""
    
    if op_c.count(dup_block) > 1:
        op_c = op_c.replace(dup_block, "", op_c.count(dup_block) - 1)
        with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
            f.write(op_c)
        print("Duplicates removed from Op.tsx")

