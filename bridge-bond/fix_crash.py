import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# The block to remove:
block_to_remove = """
                const damagedSerials = new Set();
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

# The target where we will insert it:
target_to_insert_after = """                const currentOpReads = dbPalletReads[selectedOp as string] || {};"""

if block_to_remove in content:
    content = content.replace(block_to_remove, "")
    
    if target_to_insert_after in content:
        replacement = target_to_insert_after + block_to_remove
        content = content.replace(target_to_insert_after, replacement)
        
        with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
            f.write(content)
        print("Crash fixed!")
    else:
        print("Failed to find insert target")
else:
    print("Failed to find block to remove")
