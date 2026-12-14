import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

# Update 1: Global usage check in handleBarcodeRead
t1 = """      let hasDuplicates = false;
      for (const [existingPalIdx, items] of Object.entries(currentReads)) {"""

r1 = """      // Check global usage of Complementary meters
      let usedGloballyInOtherOp = null;
      for (const [gOpNum, pallets] of Object.entries(dbPalletReads)) {
         if (gOpNum === selectedOp) continue;
         for (const items of Object.values(pallets as any)) {
            if (matchedIds.some(id => (items as string[]).includes(id))) {
               usedGloballyInOtherOp = gOpNum;
               break;
            }
         }
         if (usedGloballyInOtherOp) break;
      }
      if (usedGloballyInOtherOp) {
         toast.error(`Atenção: Medidor já foi utilizado na OP Mãe ${usedGloballyInOtherOp}!`);
         e.currentTarget.value = "";
         return;
      }

      let hasDuplicates = false;
      for (const [existingPalIdx, items] of Object.entries(currentReads)) {"""

if t1 in c:
    c = c.replace(t1, r1)
else:
    print("t1 not found")

# Update 2: Sidebar badge
t2 = """                             const isUsed = allScannedItems.includes(serial);
                             return (
                               <Badge key={serial} variant="outline" className={`text-[9px] px-1 py-0 h-4 transition-colors ${isUsed ? "bg-green-500/10 text-green-500 border-green-500/30" : "bg-muted/10 text-foreground border-border/60"}`}>
                                 {serial} {isUsed && "✅"}
                               </Badge>
                             );"""

r2 = """                             const globallyUsedByOp = Object.keys(dbPalletReads).find(op => 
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

if t2 in c:
    c = c.replace(t2, r2)
else:
    print("t2 not found")


# Update 3: OpTableRow "Compartilhada"
t3 = """          {isChild && <span className="text-primary/50 text-xs">↳</span>}
          <span className="font-medium text-foreground">{op.op_num}</span>"""

r3 = """          {isChild && <span className="text-primary/50 text-xs">↳</span>}
          <span className="font-medium text-foreground">{op.op_num} {isChild && <span className="text-[8px] ml-2 px-1 py-0 rounded bg-orange-500/10 text-orange-500 border border-orange-500/20 font-bold uppercase tracking-wider">Compartilhada</span>}</span>"""

if t3 in c:
    c = c.replace(t3, r3)
else:
    print("t3 not found")

with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Patched Op.tsx")
