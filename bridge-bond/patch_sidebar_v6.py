import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

# 1. Change Avarias color back to red
target_avarias = """                             {damagedRows.map((r: any) => {
                               const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;
                               return (
                                 <Badge key={serial} variant="outline" className="text-[9px] px-1 py-0 h-4 bg-muted/10 text-foreground border-border/60">
                                   {serial}
                                 </Badge>
                               );
                             })}"""
replacement_avarias = """                             {damagedRows.map((r: any) => {
                               const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;
                               return (
                                 <Badge key={serial} variant="outline" className="text-[9px] px-1 py-0 h-4 bg-destructive/10 text-destructive border-destructive/30">
                                   {serial}
                                 </Badge>
                               );
                             })}"""

if target_avarias in c:
    c = c.replace(target_avarias, replacement_avarias)
else:
    print("Could not find target_avarias")


# 2. Hide Complementares that are used by other OPs
target_comp = """                             const globallyUsedByOp = Object.keys(dbPalletReads).find(op => 
                                 Object.values(dbPalletReads[op] as any).some((arr: any) => arr.includes(serial))
                             );

                             const isUsedByCurrent = globallyUsedByOp === selectedOp;
                             const isUsedByOther = globallyUsedByOp && globallyUsedByOp !== selectedOp;

                             let badgeClass = "bg-muted/10 text-foreground border-border/60";
                             let suffix = "";
                             if (isUsedByCurrent) {
                               badgeClass = "bg-green-500/10 text-green-500 border-green-500/30 font-semibold";
                               suffix = "✅";
                             } else if (isUsedByOther) {
                               badgeClass = "bg-orange-500/10 text-orange-500 border-orange-500/30 line-through opacity-60";
                               suffix = "🔒";
                             }

                             return (
                               <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${badgeClass}`} title={isUsedByOther ? `Usado na OP ${globallyUsedByOp}` : ""}>
                                 {serial} {suffix}
                               </Badge>
                             );"""
replacement_comp = """                             const globallyUsedByOp = Object.keys(dbPalletReads).find(op => 
                                 Object.values(dbPalletReads[op] as any).some((arr: any) => arr.includes(serial))
                             );

                             const isUsedByCurrent = globallyUsedByOp === selectedOp;
                             const isUsedByOther = globallyUsedByOp && globallyUsedByOp !== selectedOp;

                             if (isUsedByOther) return null;

                             let badgeClass = "bg-muted/10 text-foreground border-border/60";
                             let suffix = "";
                             if (isUsedByCurrent) {
                               badgeClass = "bg-green-500/10 text-green-500 border-green-500/30 font-semibold";
                               suffix = "✅";
                             }

                             return (
                               <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${badgeClass}`}>
                                 {serial} {suffix}
                               </Badge>
                             );"""

if target_comp in c:
    c = c.replace(target_comp, replacement_comp)
else:
    print("Could not find target_comp")

with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Patched sidebar logic")
