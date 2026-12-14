import re
import sys

with open('src/pages/Engenharia.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add Filter icon to imports
content = content.replace(
    'import { ArrowLeft, Cpu, Eye, Link2, Plus, Save, Trash2, GripVertical, BookOpen, Loader2, RefreshCw, Settings2, ShieldAlert, Users, Lock, ScrollText, Clock } from "lucide-react";',
    'import { ArrowLeft, Cpu, Eye, Link2, Plus, Save, Trash2, GripVertical, BookOpen, Loader2, RefreshCw, Settings2, ShieldAlert, Users, Lock, ScrollText, Clock, Filter } from "lucide-react";'
)

# 2. Inject NomenclaturasTableContent component before UsersTableContent
nomenclaturas_comp = """
function NomenclaturasTableContent() {
  const queryClient = useQueryClient();
  const [newMascara, setNewMascara] = useState("");
  const [newDescricao, setNewDescricao] = useState("");

  const { data: nomenclaturas, isLoading } = useQuery({
    queryKey: ["nomenclaturas_list"],
    queryFn: async () => {
      const res = await fetch("/api/nomenclaturas");
      if (!res.ok) throw new Error("Erro ao buscar nomenclaturas");
      return res.json();
    }
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!newMascara) throw new Error("Máscara é obrigatória");
      const res = await fetch("/api/nomenclaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mascara: newMascara, descricao: newDescricao })
      });
      if (!res.ok) throw new Error("Erro ao adicionar");
    },
    onSuccess: () => {
      toast.success("Nomenclatura adicionada!");
      setNewMascara("");
      setNewDescricao("");
      queryClient.invalidateQueries({ queryKey: ["nomenclaturas_list"] });
    },
    onError: (err: any) => toast.error(err.message)
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/nomenclaturas/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir");
    },
    onSuccess: () => {
      toast.success("Nomenclatura excluída!");
      queryClient.invalidateQueries({ queryKey: ["nomenclaturas_list"] });
    },
    onError: (err: any) => toast.error(err.message)
  });

  return (
    <>
      <div className="flex gap-2 p-4 bg-muted/20 border-b border-border">
        <Input placeholder="Máscara GLOB (Ex: [A-I][0-9][0-9]Z[0-9][0-9][0-9][0-9][0-9][0-9][0-9][DS])" value={newMascara} onChange={e => setNewMascara(e.target.value)} className="flex-1" />
        <Input placeholder="Descrição (Opcional)" value={newDescricao} onChange={e => setNewDescricao(e.target.value)} className="flex-1" />
        <Button onClick={() => addMutation.mutate()} disabled={addMutation.isPending}><Plus className="h-4 w-4 mr-2" /> Adicionar</Button>
      </div>
      <Table>
        <TableHeader className="bg-muted/30">
          <TableRow>
            <TableHead>Máscara (Padrão de Busca SQLite)</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead className="w-[100px] text-center">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow><TableCell colSpan={3} className="text-center p-8 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin mx-auto" />Carregando...</TableCell></TableRow>
          ) : !nomenclaturas || nomenclaturas.length === 0 ? (
            <TableRow><TableCell colSpan={3} className="text-center p-8 text-muted-foreground">Nenhuma regra cadastrada.</TableCell></TableRow>
          ) : (
            nomenclaturas.map((n: any) => (
              <TableRow key={n.id}>
                <TableCell className="font-mono font-medium">{n.mascara}</TableCell>
                <TableCell>{n.descricao}</TableCell>
                <TableCell className="text-center">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => { if (confirm("Excluir esta regra?")) deleteMutation.mutate(n.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </>
  );
}

function UsersTableContent() {"""

content = content.replace('function UsersTableContent() {', nomenclaturas_comp)

# 3. Add TabsTrigger
content = content.replace(
    '<TabsTrigger value="users"><Users className="mr-2 h-3.5 w-3.5" />Usuários</TabsTrigger>',
    '<TabsTrigger value="nomenclaturas"><Filter className="mr-2 h-3.5 w-3.5" />Filtro Dashboard</TabsTrigger>\n            <TabsTrigger value="users"><Users className="mr-2 h-3.5 w-3.5" />Usuários</TabsTrigger>'
)

# 4. Add TabsContent
nomenclaturas_tab_content = """          {/* NOMENCLATURAS */}
          <TabsContent value="nomenclaturas" className="space-y-4">
            <Card className="gradient-card border-border p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Filter className="h-5 w-5 text-primary" />
                  <h3 className="text-lg font-semibold uppercase tracking-wider text-foreground">
                    Filtro Dashboard (Nomenclaturas Válidas)
                  </h3>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-6">
                Cadastre as regras de numeração de série que o sistema deve considerar como "Produção" oficial no Dashboard de Ensaios. Medidores que não baterem com as máscaras abaixo (ou não tiverem 12 caracteres) cairão na aba "Ensaios Diversos". O padrão de busca é o GLOB do SQLite.
              </p>
              
              <div className="rounded-md border border-border overflow-hidden bg-card/50">
                <NomenclaturasTableContent />
              </div>
            </Card>
          </TabsContent>

          {/* USUÁRIOS */}"""

content = content.replace('          {/* USUÁRIOS */}', nomenclaturas_tab_content)

with open('src/pages/Engenharia.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Engenharia.tsx atualizado com NomenclaturasTableContent.")
