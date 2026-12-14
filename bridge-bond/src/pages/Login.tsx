import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import wallpaper from "../../Wallpaper_Z.png"; // Forçar reload do cache

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = (document.getElementById('email') as HTMLInputElement).value;
    const pass = (document.getElementById('password') as HTMLInputElement).value;

    setLoading(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password: pass })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao fazer login");
      }

      localStorage.setItem('isAuthenticated', 'true');
      localStorage.setItem('currentUser', data.user.username);
      localStorage.setItem('currentPass', pass);
      localStorage.setItem('userRole', data.user.role);
      localStorage.setItem('userCanEdit', String(data.user.can_edit));

      toast.success("Login efetuado com sucesso!");
      const fromPath = (location.state as { from?: string } | null)?.from;
      const safeDest = fromPath && fromPath !== "/login" && fromPath !== "/" ? fromPath : "/dashboard";
      navigate(safeDest, { replace: true });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-6">
      {/* Imagem de Fundo - Usando a nova imagem Wallpaper.png sem gradiente */}
      <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${wallpaper})` }} />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="Logo" className="mb-4 h-14 w-14" />
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gradient">Laboratório de Medidores de Água</h1>
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-2xl relative z-10">
          <h2 className="mb-1 text-xl font-semibold text-foreground">Acesso operacional</h2>
          <p className="mb-6 text-sm text-muted-foreground">
            Entre com suas credenciais corporativas
          </p>

          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs uppercase tracking-wider text-muted-foreground">
                Usuário
              </Label>
              <Input
                id="email"
                type="text"
                className="h-11 bg-background/50"
                autoComplete="off"
                onInput={(e) => e.currentTarget.value = e.currentTarget.value.toUpperCase()}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">
                Senha
              </Label>
              <Input
                id="password"
                type="password"
                className="h-11 bg-background/50"
                autoComplete="new-password"
                required
              />
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full gradient-primary text-primary-foreground hover:opacity-90 shadow-glow">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}
              {loading ? "Validando..." : "Entrar no painel"}
            </Button>
          </form>

          <div className="mt-6 flex flex-col gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground">
            <div className="flex justify-between items-center text-xs text-muted-foreground/60 border-t border-border/50 pt-3">
              <span>{"v16.49.0 - " + (import.meta.env.VITE_APP_ENV_NAME || "Principal")}</span>
              <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></div>341.000+ ensaios online</span>
            </div>
            <div className="text-center italic opacity-60">
              Desenvolvido por Fabio Martins - <a href="mailto:fabiocmartins@outlook.com" className="hover:underline">@Solvix</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
