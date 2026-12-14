import sys

# ===================== SERVER.JS =====================
with open('server.js', 'r', encoding='utf-8') as f:
    server_content = f.read()

target_server = """app.get('/api/op/:id/complementares', (req, res) => {"""
replacement_server = """app.get('/api/op/complementares/all', (req, res) => {
  db.all('SELECT comp_op FROM op_complementares', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => r.comp_op));
  });
});

app.get('/api/op/:id/complementares', (req, res) => {"""

if target_server in server_content:
    server_content = server_content.replace(target_server, replacement_server)
    with open('server.js', 'w', encoding='utf-8') as f:
        f.write(server_content)
    print("Patched server.js")
else:
    print("Failed to patch server.js")

# ===================== OP.TSX =====================
with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    op_content = f.read()

# 1. Add states for upload modal + allCompOps
target1 = """  const [compInput, setCompInput] = useState("");"""
replacement1 = target1 + """

  const { data: allCompOps = [] } = useQuery({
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
  const [mainOpForUpload, setMainOpForUpload] = useState("");
"""
if target1 in op_content:
    op_content = op_content.replace(target1, replacement1)
else:
    print("Failed Patch 1")

# 2. Update uploadMutation onSuccess
target2 = """    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao"] }); 
      queryClient.invalidateQueries({ queryKey: ["app_columns"] }); 
      toast.success(`${data.count} registros carregados com sucesso!`);
    },"""
replacement2 = """    onSuccess: (data) => {
      if (isComplementarUpload && mainOpForUpload && importOpNum) {
         addCompMutation.mutate({ mainOp: mainOpForUpload, compOp: importOpNum });
      }
      queryClient.invalidateQueries({ queryKey: ["ops_list"] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao"] }); 
      queryClient.invalidateQueries({ queryKey: ["app_columns"] }); 
      queryClient.invalidateQueries({ queryKey: ["all_complementares"] });
      toast.success(`${data.count} registros carregados com sucesso!`);
      setPendingUploadFile(null);
      setIsComplementarUpload(false);
      setMainOpForUpload("");
      setImportOpNum("");
    },"""
if target2 in op_content:
    op_content = op_content.replace(target2, replacement2)
else:
    print("Failed Patch 2")

# 3. Update handleFileUpload
target3 = """  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.name.endsWith('.csv')) {
      toast.error("Por favor, selecione um arquivo .csv");
      return;
    }

    uploadMutation.mutate(file);
    e.target.value = ""; 
  };"""
replacement3 = """  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.name.endsWith('.csv')) {
      toast.error("Por favor, selecione um arquivo .csv");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\\n');
      if (lines.length > 1) {
        const columns = lines[0].split(';');
        const opIndex = columns.findIndex(c => c.trim().replace(/['"]/g, '') === "N° OP" || c.trim().replace(/['"]/g, '') === "OP");
        if (opIndex >= 0) {
          const firstLineCols = lines[1].split(';');
          const opNum = firstLineCols[opIndex];
          if (opNum) setImportOpNum(opNum.replace(/['"]/g, '').trim());
        }
      }
      setPendingUploadFile(file);
    };
    reader.readAsText(file.slice(0, 1024));
    e.target.value = ""; 
  };"""
if target3 in op_content:
    op_content = op_content.replace(target3, replacement3)
else:
    print("Failed Patch 3")

# 4. Insert Dialog
target4 = """      <Dialog open={showAuthDialog} onOpenChange={(open) => {"""
replacement4 = """      <Dialog open={pendingUploadFile !== null} onOpenChange={(open) => !open && setPendingUploadFile(null)}>
        <DialogContent className="sm:max-w-[425px] border-primary/20 bg-card/95 backdrop-blur-md">
          <DialogHeader>
            <DialogTitle>Importar OP</DialogTitle>
            <DialogDescription>
              Você está importando a OP: <strong className="text-foreground">{importOpNum || "Desconhecida"}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="flex items-center space-x-2">
              <input 
                type="checkbox" 
                id="isComp" 
                checked={isComplementarUpload} 
                onChange={(e) => setIsComplementarUpload(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <label htmlFor="isComp" className="text-sm font-medium cursor-pointer">
                Esta OP é Complementar?
              </label>
            </div>
            {isComplementarUpload && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label htmlFor="mainOp">Qual a OP Mãe?</Label>
                <Input 
                  id="mainOp" 
                  placeholder="Ex: 45590" 
                  value={mainOpForUpload}
                  onChange={(e) => setMainOpForUpload(e.target.value)}
                  className="uppercase font-mono"
                />
                <p className="text-xs text-muted-foreground">Esta OP não aparecerá na lista principal, sendo visualizada apenas dentro da OP Mãe.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingUploadFile(null)}>Cancelar</Button>
            <Button 
              onClick={() => {
                if (isComplementarUpload && !mainOpForUpload) {
                  toast.error("Por favor, informe a OP Mãe.");
                  return;
                }
                uploadMutation.mutate(pendingUploadFile as File);
              }}
              disabled={uploadMutation.isPending}
            >
              {uploadMutation.isPending ? "Importando..." : "Confirmar Importação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAuthDialog} onOpenChange={(open) => {"""
if target4 in op_content:
    op_content = op_content.replace(target4, replacement4)
else:
    print("Failed Patch 4")

# 5. Correct logic for selectedOpCorrect and uniqueInPallet
target5_a = """                let selectedOpCorrect = 0;
                let totalRepeated = 0;
                for (const count of Object.values(itemFrequencies)) {
                   if (count === 1) selectedOpCorrect++;
                   else totalRepeated += count;
                }"""
replacement5_a = """                let selectedOpCorrect = 0;
                let totalRepeated = 0;
                for (const [item, count] of Object.entries(itemFrequencies)) {
                   if (count === 1) {
                      if (!damagedSerials.has(item)) selectedOpCorrect++;
                   }
                   else totalRepeated += count;
                }"""

target5_b = """                   let hasDup = false;
                   let uniqueInPallet = 0;
                   for (const p of readItems) {
                      if (itemFrequencies[p] > 1) {
                        hasDup = true;
                      } else {
                        uniqueInPallet++;
                      }
                   }"""
replacement5_b = """                   let hasDup = false;
                   let uniqueInPallet = 0;
                   for (const p of readItems) {
                      if (itemFrequencies[p] > 1) {
                        hasDup = true;
                      } else {
                        if (!damagedSerials.has(p)) uniqueInPallet++;
                      }
                   }"""

target5_c = """                            let hasDuplicate = false;
                            let uniqueInPallet = 0;
                            for (const p of readItems) {
                              if (itemFrequencies[p] > 1) hasDuplicate = true;
                              else uniqueInPallet++;
                            }"""
replacement5_c = """                            let hasDuplicate = false;
                            let uniqueInPallet = 0;
                            for (const p of readItems) {
                              if (itemFrequencies[p] > 1) hasDuplicate = true;
                              else {
                                if (!damagedSerials.has(p)) uniqueInPallet++;
                              }
                            }"""

if target5_a in op_content:
    op_content = op_content.replace(target5_a, replacement5_a)
else:
    print("Failed Patch 5_a")
if target5_b in op_content:
    op_content = op_content.replace(target5_b, replacement5_b)
else:
    print("Failed Patch 5_b")
if target5_c in op_content:
    op_content = op_content.replace(target5_c, replacement5_c)
else:
    print("Failed Patch 5_c")

# 6. Filter Ops
target6 = """                  ) : (
                    ops.map((op: any) => ("""
replacement6 = """                  ) : (
                    ops.filter((op: any) => !allCompOps.includes(op.op_num)).map((op: any) => ("""
if target6 in op_content:
    op_content = op_content.replace(target6, replacement6)
else:
    print("Failed Patch 6")


with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(op_content)

print("Patched Op.tsx")
