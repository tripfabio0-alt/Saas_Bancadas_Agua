import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

# Update 1: authAction signature
t1 = """  const [authAction, setAuthAction] = useState<"save" | { type: "unlock" | "delete", opNum: string } | { type: "avaria", payload: any } | null>(null);"""
r1 = """  const [authAction, setAuthAction] = useState<"save" | { type: "unlock" | "delete", opNum: string } | { type: "avaria", payload: any } | { type: "remove_comp", mainOp: string, compOp: string } | null>(null);"""

# Update 2: confirmSave logic
t2 = """    } else if (typeof authAction === "object" && authAction?.type === "avaria") {
      toggleDanificadoMutation.mutate({ ...authAction.payload, supervisor: authUser });
    }
    setShowAuthDialog(false);"""
r2 = """    } else if (typeof authAction === "object" && authAction?.type === "avaria") {
      toggleDanificadoMutation.mutate({ ...authAction.payload, supervisor: authUser });
    } else if (typeof authAction === "object" && authAction?.type === "remove_comp") {
      removeCompMutation.mutate({ mainOp: authAction.mainOp, compOp: authAction.compOp });
    }
    setShowAuthDialog(false);"""

# Update 3: X button logic (now inside OPs Complementares)
t3 = """<X className="h-3 w-3 cursor-pointer hover:text-blue-700" onClick={() => removeCompMutation.mutate({ mainOp: selectedOp, compOp: c })} />"""
r3 = """<X className="h-3 w-3 cursor-pointer hover:text-blue-700" onClick={() => {
    setAuthAction({ type: "remove_comp", mainOp: selectedOp, compOp: c });
    setShowAuthDialog(true);
}} />"""

if t1 in c: c = c.replace(t1, r1)
if t2 in c: c = c.replace(t2, r2)
if t3 in c: c = c.replace(t3, r3)

# Update 4: Move damagedRows and compRows below Formacao de Pallets
t4 = """                    {damagedRows.length > 0 && (
                      <div className="p-3 border-b border-destructive/20 bg-destructive/5 shrink-0">
                        <h4 className="text-xs font-semibold text-destructive mb-2 flex items-center justify-between">
                           Avarias da OP Mãe
                           <Badge variant="outline" className="h-4 text-[9px] px-1 bg-destructive/10 text-destructive border-destructive/20">
                             {damagedRows.length}
                           </Badge>
                        </h4>
                        <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                           {damagedRows.map((r: any) => {
                             const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];
                             return (
                               <Badge key={serial} variant="outline" className="text-[9px] px-1 py-0 h-4 bg-destructive/10 text-destructive border-destructive/30">
                                 {serial}
                               </Badge>
                             );
                           })}
                        </div>
                      </div>
                    )}
                    {compRows.length > 0 && (
                      <div className="p-3 border-b border-blue-500/20 bg-blue-500/5 shrink-0">
                        <h4 className="text-xs font-semibold text-blue-500 mb-2 flex items-center justify-between">
                           Medidores Complementares (Filha)
                           <Badge variant="outline" className="h-4 text-[9px] px-1 bg-blue-500/10 text-blue-500 border-blue-500/20">
                             {compRows.length}
                           </Badge>
                        </h4>
                        <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                           {compRows.map((r: any) => {
                             const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];
                             const isUsed = allScannedItems.includes(serial);
                             return (
                               <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${isUsed ? "bg-green-500/20 text-green-500 border-green-500/30" : "bg-blue-500/10 text-blue-500 border-blue-500/30"}`}>
                                 {serial} {isUsed && "✅"}
                               </Badge>
                             );
                           })}
                        </div>
                      </div>
                    )}"""

r4_placement = """                      <div className="p-3 border-t border-border bg-muted/20 flex flex-col gap-2 shrink-0">
                        <div className="flex justify-between items-center text-xs px-1">
                           <span className="font-semibold text-muted-foreground">Total OP: <span className="text-foreground">{qty}</span></span>
                           <span className={`font-semibold ${sumOfTargets === qty ? "text-green-500" : "text-destructive"}`}>Soma Qtds: {sumOfTargets}</span>
                        </div>
                        <Button 
                           disabled={isSelectedOpLocked || !allGreen || sumOfTargets !== qty} 
                           className={`w-full h-8 text-xs ${!isSelectedOpLocked && allGreen && sumOfTargets === qty ? "bg-green-500 hover:bg-green-600 text-white" : ""}`}
                           onClick={() => toast.success("Leituras da OP validadas com sucesso!")}
                        >
                           {isSelectedOpLocked ? "OP Bloqueada (Somente Visualização)" : "Salvar Formação da OP"}
                        </Button>
                      </div>
                      
                      {/* RELOCATED ROWS WITH NEW NEUTRAL STYLING */}
                      {damagedRows.length > 0 && (
                        <div className="p-3 border-t border-border bg-background shrink-0">
                          <h4 className="text-[11px] uppercase tracking-wider font-semibold text-foreground/80 mb-2 flex items-center justify-between">
                             Avarias da OP Mãe
                             <Badge variant="outline" className="h-4 text-[9px] px-1 bg-muted/30 text-foreground border-border">
                               {damagedRows.length}
                             </Badge>
                          </h4>
                          <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                             {damagedRows.map((r: any) => {
                               const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];
                               return (
                                 <Badge key={serial} variant="outline" className="text-[9px] px-1 py-0 h-4 bg-muted/10 text-foreground border-border/60">
                                   {serial}
                                 </Badge>
                               );
                             })}
                          </div>
                        </div>
                      )}
                      {compRows.length > 0 && (
                        <div className="p-3 border-t border-border bg-background shrink-0">
                          <h4 className="text-[11px] uppercase tracking-wider font-semibold text-foreground/80 mb-2 flex items-center justify-between">
                             Medidores Complementares
                             <Badge variant="outline" className="h-4 text-[9px] px-1 bg-muted/30 text-foreground border-border">
                               {compRows.length}
                             </Badge>
                          </h4>
                          <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1">
                             {compRows.map((r: any) => {
                               const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];
                               const isUsed = allScannedItems.includes(serial);
                               return (
                                 <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${isUsed ? "bg-green-500/10 text-green-500 border-green-500/30" : "bg-muted/10 text-foreground border-border/60"}`}>
                                   {serial} {isUsed && "✅"}
                                 </Badge>
                               );
                             })}
                          </div>
                        </div>
                      )}
                      {/* END RELOCATED ROWS */}
"""

if t4 in c:
    # First, remove it from the top
    c = c.replace(t4, "")
    # Then insert it at the bottom (after the total row)
    target_bottom = """                      <div className="p-3 border-t border-border bg-muted/20 flex flex-col gap-2 shrink-0">
                        <div className="flex justify-between items-center text-xs px-1">
                           <span className="font-semibold text-muted-foreground">Total OP: <span className="text-foreground">{qty}</span></span>
                           <span className={`font-semibold ${sumOfTargets === qty ? "text-green-500" : "text-destructive"}`}>Soma Qtds: {sumOfTargets}</span>
                        </div>
                        <Button 
                           disabled={isSelectedOpLocked || !allGreen || sumOfTargets !== qty} 
                           className={`w-full h-8 text-xs ${!isSelectedOpLocked && allGreen && sumOfTargets === qty ? "bg-green-500 hover:bg-green-600 text-white" : ""}`}
                           onClick={() => toast.success("Leituras da OP validadas com sucesso!")}
                        >
                           {isSelectedOpLocked ? "OP Bloqueada (Somente Visualização)" : "Salvar Formação da OP"}
                        </Button>
                      </div>"""
    if target_bottom in c:
        c = c.replace(target_bottom, r4_placement)

with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Updated Auth action and Sidebar placement in Op.tsx")
