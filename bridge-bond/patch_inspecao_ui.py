import sys

with open('src/pages/Inspecao.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

import_xlsx = "import * as XLSX from 'xlsx';"
if import_xlsx not in c:
    c = c.replace("import { AppLayout } from '@/components/AppLayout';", "import { AppLayout } from '@/components/AppLayout';\n" + import_xlsx)

export_funcs = """
  const downloadExcel = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      toast.warning("Nenhum dado para exportar.");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Relatorio");
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  const handleDownloadEnsaiados = async () => {
    try {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/export/ensaiados`);
      if (!res.ok) throw new Error("Erro ao baixar dados");
      const data = await res.json();
      downloadExcel(data, `Entrega_Ensaiados_INSP_${activeInspectionId}`);
      toast.success("Relatório de Ensaiados gerado!");
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDownloadInspecionados = async () => {
    try {
      const res = await fetch(`/api/inspecoes/${activeInspectionId}/export/inspecionados`);
      if (!res.ok) throw new Error("Erro ao baixar dados");
      const data = await res.json();
      downloadExcel(data, `Entrega_Inspecionados_INSP_${activeInspectionId}`);
      toast.success("Relatório de Inspecionados gerado!");
    } catch (err: any) {
      toast.error(err.message);
    }
  };
"""

if "handleDownloadEnsaiados" not in c:
    # Insert functions before return
    c = c.replace("return (\n    <AppLayout>", export_funcs + "\n  return (\n    <AppLayout>")

# Add buttons to the UI
# We need to find the finalization area.
target_ui = """                <Button 
                  className="w-full h-12 text-lg bg-green-600 hover:bg-green-700" 
                  disabled={!palletFinalQr.trim() || finalizarPalletMutation.isPending}
                  onClick={() => finalizarPalletMutation.mutate(palletFinalQr)}
                >
                  <Check className="mr-2 h-5 w-5" />
                  Salvar Pallet Final
                </Button>"""

replacement_ui = """                <Button 
                  className="w-full h-12 text-lg bg-green-600 hover:bg-green-700" 
                  disabled={!palletFinalQr.trim() || finalizarPalletMutation.isPending}
                  onClick={() => finalizarPalletMutation.mutate(palletFinalQr)}
                >
                  <Check className="mr-2 h-5 w-5" />
                  Salvar Pallet Final
                </Button>
                
                <div className="pt-8 border-t border-border mt-8 flex flex-col gap-4">
                  <h3 className="font-semibold text-lg text-foreground mb-2 flex items-center gap-2">
                    <Box className="h-5 w-5 text-primary" /> Relatórios Finais de Entrega
                  </h3>
                  <Button 
                    variant="outline" 
                    className="w-full h-10 border-green-600/30 text-green-600 hover:bg-green-600/10" 
                    onClick={handleDownloadEnsaiados}
                  >
                    Baixar Relatório (Entrega de Ensaiados)
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full h-10 border-blue-600/30 text-blue-600 hover:bg-blue-600/10" 
                    onClick={handleDownloadInspecionados}
                  >
                    Baixar Relatório (Entrega de Inspecionados - Amostra NQA)
                  </Button>
                </div>"""

if target_ui in c:
    c = c.replace(target_ui, replacement_ui)
    
with open('src/pages/Inspecao.tsx', 'w', encoding='utf-8') as f:
    f.write(c)
    print("Patched Inspecao.tsx with export buttons")
