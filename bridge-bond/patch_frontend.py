import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Patch 1: Add state and mutations
target1 = """  const clearPalletMutation = useMutation({
    mutationFn: async ({ opNum, palletIndex }: any) => {
      const res = await fetch("/api/op/pallet/clear", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opNum, palletIndex })
      });
      if (!res.ok) throw new Error("Erro ao limpar pallet");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pallet_reads_all"] })
  });"""

replacement1 = target1 + """

  const { data: complementares = [] } = useQuery({
    queryKey: ["complementares", selectedOp],
    queryFn: async () => {
      if (!selectedOp) return [];
      const res = await fetch(`/api/op/${selectedOp}/complementares`);
      if (!res.ok) return [];
      return await res.json();
    },
    enabled: !!selectedOp
  });

  const addCompMutation = useMutation({
    mutationFn: async ({ mainOp, compOp }: any) => {
      const res = await fetch("/api/op/complementares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mainOp, compOp })
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["complementares", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao_op", selectedOp] });
    }
  });

  const removeCompMutation = useMutation({
    mutationFn: async ({ mainOp, compOp }: any) => {
      const res = await fetch(`/api/op/complementares/${mainOp}/${compOp}`, { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["complementares", selectedOp] });
      queryClient.invalidateQueries({ queryKey: ["global_uniao_op", selectedOp] });
    }
  });

  const [compInput, setCompInput] = useState("");"""

if target1 in content:
    content = content.replace(target1, replacement1)
else:
    print("Failed Patch 1")

# Patch 2: Add complementarSerials set
target2 = """                const damagedSerials = new Set();
                (lotesUniao || []).forEach((row: any) => {
                   if (row.Danificado) {
                       if (row.composite_id) damagedSerials.add(row.composite_id);
                       if (row["LOTE PRODUTO"]) damagedSerials.add(row["LOTE PRODUTO"]);
                       if (row["Meter Number"]) damagedSerials.add(row["Meter Number"]);
                       if (row["Serial Number"]) damagedSerials.add(row["Serial Number"]);
                       if (row["ID Mark"]) damagedSerials.add(row["ID Mark"]);
                   }
                });"""

replacement2 = """                const damagedSerials = new Set();
                const complementarSerials = new Set();
                (lotesUniao || []).forEach((row: any) => {
                   if (row.Danificado) {
                       if (row.composite_id) damagedSerials.add(row.composite_id);
                       if (row["LOTE PRODUTO"]) damagedSerials.add(row["LOTE PRODUTO"]);
                       if (row["Meter Number"]) damagedSerials.add(row["Meter Number"]);
                       if (row["Serial Number"]) damagedSerials.add(row["Serial Number"]);
                       if (row["ID Mark"]) damagedSerials.add(row["ID Mark"]);
                   }
                   if (row.is_complementar === 1) {
                       if (row.composite_id) complementarSerials.add(row.composite_id);
                       if (row["LOTE PRODUTO"]) complementarSerials.add(row["LOTE PRODUTO"]);
                       if (row["Meter Number"]) complementarSerials.add(row["Meter Number"]);
                       if (row["Serial Number"]) complementarSerials.add(row["Serial Number"]);
                       if (row["ID Mark"]) complementarSerials.add(row["ID Mark"]);
                   }
                });"""

if target2 in content:
    content = content.replace(target2, replacement2)
else:
    print("Failed Patch 2")

# Patch 3: UI for badges
target3 = """                                      const isDamaged = damagedSerials.has(serial);
                                      return (
                                      <Badge key={serial} variant="outline" className={`text-[9px] px-1.5 py-0 h-4 flex items-center gap-1 ${isDamaged ? 'bg-destructive/20 text-destructive border-destructive' : 'bg-background'}`}>
                                        {serial}
                                        {!isSelectedOpLocked && (
                                          <X 
                                            className={`h-2 w-2 cursor-pointer ${isDamaged ? 'text-destructive hover:text-destructive/70' : 'hover:text-destructive text-muted-foreground'}`} 
                                            onClick={() => removeScanMutation.mutate({ opNum: selectedOp, palletIndex: i, serial })} 
                                            title="Excluir este medidor"
                                          />
                                        )}
                                      </Badge>"""

replacement3 = """                                      const isDamaged = damagedSerials.has(serial);
                                      const isComp = complementarSerials.has(serial);
                                      let badgeClasses = 'bg-background text-foreground';
                                      let xClasses = 'hover:text-destructive text-muted-foreground';
                                      
                                      if (isDamaged) {
                                          badgeClasses = 'bg-destructive/20 text-destructive border-destructive';
                                          xClasses = 'text-destructive hover:text-destructive/70';
                                      } else if (isComp) {
                                          badgeClasses = 'bg-blue-500/20 text-blue-500 border-blue-500 font-semibold';
                                          xClasses = 'text-blue-500 hover:text-blue-700';
                                      }
                                      
                                      return (
                                      <Badge key={serial} variant="outline" className={`text-[9px] px-1.5 py-0 h-4 flex items-center gap-1 ${badgeClasses}`}>
                                        {serial}
                                        {!isSelectedOpLocked && (
                                          <X 
                                            className={`h-2 w-2 cursor-pointer ${xClasses}`} 
                                            onClick={() => removeScanMutation.mutate({ opNum: selectedOp, palletIndex: i, serial })} 
                                            title="Excluir este medidor"
                                          />
                                        )}
                                      </Badge>"""

if target3 in content:
    content = content.replace(target3, replacement3)
else:
    print("Failed Patch 3")

# Patch 4: UI for OP Complementar section
target4 = """                      <div className="flex gap-2 text-[10px] uppercase font-semibold flex-wrap">
                         <Badge variant="outline" className="border-green-500/30 text-green-500 bg-green-500/10">Corretos: {selectedOpCorrect}</Badge>
                         <Badge variant="outline" className="border-destructive/30 text-destructive bg-destructive/10">Repetidos: {totalRepeated}</Badge>
                         <Badge variant="outline" className="border-pink-500/30 text-pink-500 bg-pink-500/10">Inexistentes: {totalInexistente}</Badge>
                      </div>
                    </div>"""

replacement4 = """                      <div className="flex gap-2 text-[10px] uppercase font-semibold flex-wrap">
                         <Badge variant="outline" className="border-green-500/30 text-green-500 bg-green-500/10">Corretos: {selectedOpCorrect}</Badge>
                         <Badge variant="outline" className="border-destructive/30 text-destructive bg-destructive/10">Repetidos: {totalRepeated}</Badge>
                         <Badge variant="outline" className="border-pink-500/30 text-pink-500 bg-pink-500/10">Inexistentes: {totalInexistente}</Badge>
                      </div>
                      
                      <div className="mt-2 pt-2 border-t border-border/50 flex flex-col gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">OPs Complementares</span>
                        <div className="flex flex-wrap gap-2">
                           {complementares.map((c: string) => (
                             <Badge key={c} variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500 gap-1 pr-1">
                               {c}
                               <X className="h-3 w-3 cursor-pointer hover:text-blue-700" onClick={() => removeCompMutation.mutate({ mainOp: selectedOp, compOp: c })} />
                             </Badge>
                           ))}
                           {!isSelectedOpLocked && (
                             <Input 
                               className="h-6 w-32 text-[10px] uppercase placeholder:capitalize" 
                               placeholder="Adicionar OP..."
                               value={compInput}
                               onChange={(e) => setCompInput(e.target.value)}
                               onKeyDown={(e) => {
                                 if (e.key === 'Enter' && compInput.trim()) {
                                   addCompMutation.mutate({ mainOp: selectedOp, compOp: compInput.trim().toUpperCase() });
                                   setCompInput('');
                                 }
                               }}
                             />
                           )}
                        </div>
                      </div>
                    </div>"""

if target4 in content:
    content = content.replace(target4, replacement4)
else:
    print("Failed Patch 4")


with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Patch applied to Op.tsx")
