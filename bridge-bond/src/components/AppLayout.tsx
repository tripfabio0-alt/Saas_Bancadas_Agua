import { ReactNode, useEffect, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Wifi, Bell, RefreshCw, Loader2 } from "lucide-react";
import { useIsMutating } from "@tanstack/react-query";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Settings, Lock, LogOut } from "lucide-react";
import { clearAuthSession } from "@/components/RequireAuth";
import { useNavigate, useLocation } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { BookOpen, HelpCircle } from "lucide-react";
import { startTutorial } from "@/help/tutorialService";
import { MODULES_DOC } from "@/help/helpData";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = localStorage.getItem("currentUser") || "FB";
  const userRole = localStorage.getItem("userRole") || "USER";
  const isAdmin = userRole === "ADMIN" || currentUser.toUpperCase() === "FABIO" || currentUser.toUpperCase() === "ADMIN" || currentUser.toUpperCase() === "ADM";
  const [lastSyncText, setLastSyncText] = useState<string>("Desconhecido");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminUser, setAdminUser] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [validating, setValidating] = useState(false);

  const handleSettingsClick = () => {
    if (isAdmin) {
      navigate("/engenharia");
    } else {
      setAdminModalOpen(true);
    }
  };

  // Disparo automático do tutorial interativo quando navega da Central de Ajuda para a tela correspondente
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const tourFromUrl = searchParams.get("startTour");
    const tourFromSession = sessionStorage.getItem("saas_active_tour");
    const targetTourId = tourFromUrl || tourFromSession;

    if (targetTourId && location.pathname !== "/ajuda") {
      if (tourFromUrl) {
        searchParams.delete("startTour");
        const newSearch = searchParams.toString();
        const newUrl = location.pathname + (newSearch ? `?${newSearch}` : "");
        window.history.replaceState(null, "", newUrl);
      }
      sessionStorage.removeItem("saas_active_tour");

      const timer = setTimeout(() => {
        startTutorial(targetTourId, language === "en" ? "en" : "pt", () => {
          toast.success(language === "en" ? "Tutorial completed!" : "Tutorial concluído!");
        });
      }, 700);

      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.search, language]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidating(true);
    try {
      const response = await fetch("/api/verify-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: adminUser, password: adminPass })
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || "Credenciais de administrador inválidas");
      }
      
      sessionStorage.setItem("tempAdmin", "true");
      setAdminModalOpen(false);
      navigate("/engenharia");
      toast.success("Acesso de administrador liberado temporariamente.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    const updateTime = () => {
      const saved = localStorage.getItem("last_sync_time");
      if (!saved) {
        setLastSyncText("Nunca");
        return;
      }
      const diff = Math.floor((Date.now() - new Date(saved).getTime()) / 60000);
      if (diff < 1) setLastSyncText("agora mesmo");
      else if (diff === 1) setLastSyncText("há 1 min");
      else setLastSyncText(`há ${diff} min`);
    };

    updateTime();
    const uiInterval = setInterval(updateTime, 60000);

    const checkSyncStatus = async () => {
      try {
        const res = await fetch('/api/sync-status');
        if (res.ok) {
          const data = await res.json();
          setIsSyncing(data.isSyncing);
        }
      } catch (err) {}
    };
    checkSyncStatus();
    const syncInterval = setInterval(checkSyncStatus, 5000);

    fetch('/api/system/status')
      .then(r => r.json())
      .then(d => { if (d.modoEmergencia) setIsEmergencyMode(true); })
      .catch(console.error);

    window.addEventListener("sync_updated", updateTime);
    
    return () => {
      clearInterval(uiInterval);
      clearInterval(syncInterval);
      window.removeEventListener("sync_updated", updateTime);
    };
  }, []);

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full bg-background overflow-hidden">
        <AppSidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          {isEmergencyMode && (
            <div className="flex-none bg-amber-500/90 text-amber-950 px-4 py-2 text-sm font-bold text-center flex items-center justify-center gap-2">
              <span className="text-xl">⚠️</span>
              {t("header.emergency_mode")}
            </div>
          )}
          <header className="flex-none sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
              <div className="hidden items-center gap-2 md:flex">
                <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  {t("header.title")}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Botões seletores de idioma: Quadrados pequenos PT e EN com bandeiras */}
              <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border/60">
                <button
                  type="button"
                  onClick={() => setLanguage('pt')}
                  className={`flex items-center justify-center gap-1 px-2 h-7 rounded text-[11px] font-bold tracking-tight transition-all cursor-pointer ${
                    language === 'pt'
                      ? 'bg-primary text-primary-foreground shadow-xs ring-1 ring-primary/40'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
                  }`}
                  title="Português (Brasil)"
                >
                  <span className="text-xs leading-none">🇧🇷</span>
                  <span>PT</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`flex items-center justify-center gap-1 px-2 h-7 rounded text-[11px] font-bold tracking-tight transition-all cursor-pointer ${
                    language === 'en'
                      ? 'bg-primary text-primary-foreground shadow-xs ring-1 ring-primary/40'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/80'
                  }`}
                  title="English (US)"
                >
                  <span className="text-xs leading-none">🇺🇸</span>
                  <span>EN</span>
                </button>
              </div>

              {/* Botão Contextual: Como funciona esta tela? (Driver.js) */}
              <button
                type="button"
                onClick={() => {
                  if (location.pathname === "/ajuda") {
                    toast.info(language === 'en' ? "Select any module below to start its guided tour." : "Selecione qualquer módulo abaixo para iniciar o tutorial guiado.");
                    return;
                  }
                  const matchedModule = MODULES_DOC.find(m => location.pathname.startsWith(m.route) && m.route !== '/') || MODULES_DOC[0];
                  startTutorial(matchedModule.id, language === 'en' ? 'en' : 'pt', () => {
                    toast.success(language === 'en' ? "Tutorial completed!" : "Tutorial concluído!");
                  });
                }}
                className="flex items-center gap-1.5 px-2.5 h-7 rounded-lg text-xs font-semibold bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-all cursor-pointer shadow-xs"
                title={language === 'en' ? "How does this screen work? (Interactive Guided Tour)" : "Como funciona esta tela? (Tutorial Interativo)"}
              >
                <HelpCircle className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="hidden sm:inline">
                  {language === 'en' ? "How it works" : "Como funciona esta tela?"}
                </span>
              </button>

              {/* Balão do Usuário */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full gradient-primary text-xs font-bold text-primary-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background">
                    {currentUser.substring(0, 2).toUpperCase()}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 bg-card-elevated border-border">
                  <DropdownMenuItem onClick={() => navigate('/ajuda')} className="cursor-pointer text-foreground hover:bg-secondary">
                    <BookOpen className="mr-2 h-4 w-4" />
                    <span>{language === 'en' ? "Help Center" : "Central de Ajuda"}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSettingsClick} className="cursor-pointer text-foreground hover:bg-secondary">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>{t("header.settings")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      clearAuthSession();
                      toast.info(language === "en" ? "Signed out successfully." : "Sessão encerrada com sucesso.");
                      navigate("/login", { replace: true });
                    }}
                    className="cursor-pointer text-destructive hover:bg-secondary"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>{t("menu.sair")}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 min-w-0 flex flex-col overflow-y-auto">{children}</main>
        </div>
      </div>

      <Dialog open={adminModalOpen} onOpenChange={(open) => {
        if (open) { setAdminUser(""); setAdminPass(""); }
        setAdminModalOpen(open);
      }}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Autenticação Administrativa
            </DialogTitle>
            <DialogDescription>
              A área de configurações requer privilégios de Administrador. Insira as credenciais de um administrador (ex: ADM) para continuar.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdminAuth} className="space-y-4 py-4" autoComplete="off">
            <div className="space-y-2">
              <Label htmlFor="admin-user">Usuário Administrador</Label>
              <Input
                id="admin-user"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value.toUpperCase())}
                placeholder="ADM"
                className="bg-background/50"
                autoComplete="off"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-pass">Senha</Label>
              <Input
                id="admin-pass"
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                className="bg-background/50"
                autoComplete="new-password"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setAdminModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={validating} className="gradient-primary">
                {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {validating ? "Validando..." : "Autenticar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
