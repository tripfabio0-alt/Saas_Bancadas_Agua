import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

target = """                return (
                  <Card className="flex-[3] flex flex-col min-h-0 gradient-card border-border overflow-hidden relative">
                    <div className="p-3 border-b border-border bg-muted/10 flex flex-col gap-2 shrink-0">"""

replacement = """                const damagedRows = (lotesUniao || []).filter((r: any) => r.Danificado && r.is_complementar !== 1);
                const compRows = (lotesUniao || []).filter((r: any) => r.is_complementar === 1);
                
                return (
                  <Card className="flex-[3] flex flex-col min-h-0 gradient-card border-border overflow-hidden relative">
                    {damagedRows.length > 0 && (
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
                    )}
                    <div className="p-3 border-b border-border bg-muted/10 flex flex-col gap-2 shrink-0">"""

if target in c:
    c = c.replace(target, replacement)
    with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
        f.write(c)
    print("Replaced Sidebar rendering")
else:
    print("Could not find target in Sidebar")
