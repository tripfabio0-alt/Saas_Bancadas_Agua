import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

# 1. Fix the "baloes" (Avarias and Complementares badges)
# Originally: const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];
# Replace all occurrences.
c = c.replace(
    'const serial = r.composite_id || r["Meter Number"] || r["Serial Number"];',
    'const serial = r["Meter Number"] || r["Lote"] || r["Serial Number"] || r.composite_id;'
)

# 2. Add Select imports
import_target = 'import { Input } from "@/components/ui/input";'
import_replacement = 'import { Input } from "@/components/ui/input";\nimport { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";'
if import_target in c and "SelectContent" not in c:
    c = c.replace(import_target, import_replacement)

# 3. Replace the Input for complementary OP with a Select
input_target = """                           {!isSelectedOpLocked && (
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
                           )}"""

select_replacement = """                           {!isSelectedOpLocked && (
                             <Select onValueChange={(val) => { addCompMutation.mutate({ mainOp: selectedOp as string, compOp: val }) }}>
                               <SelectTrigger className="h-6 w-32 text-[10px] bg-background">
                                 <SelectValue placeholder="Adicionar OP..." />
                               </SelectTrigger>
                               <SelectContent>
                                 {ops.map((o: any) => o.op_num).filter((num: string) => num !== selectedOp && !complementares.includes(num)).map((num: string) => (
                                   <SelectItem key={num} value={num} className="text-[10px]">{num}</SelectItem>
                                 ))}
                               </SelectContent>
                             </Select>
                           )}"""

if input_target in c:
    c = c.replace(input_target, select_replacement)
else:
    print("Could not find input_target")

with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Patched Op.tsx for UI V5")
