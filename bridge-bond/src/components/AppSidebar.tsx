import React, { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { clearAuthSession } from "@/components/RequireAuth";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Table2,
  Settings,
  Activity,
  LogOut,
  ListOrdered,
  HelpCircle,
  Database,
  PackageCheck,
  PackageSearch,
  Timer,
  Gauge,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Tv
} from "lucide-react";
import { INDICADORES_HIERARQUIA } from "@/config/indicadoresConfig";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { useLanguage } from "@/i18n/LanguageContext";

interface ItemMenu {
  titleKey: string;
  url: string;
  icon: any;
  isConsultas?: boolean;
  isMonitores?: boolean;
}

const items: ItemMenu[] = [
  { titleKey: "menu.dashboard", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "menu.monitores", url: "/monitor", icon: Tv, isMonitores: true },
  { titleKey: "menu.indicadores", url: "/indicadores", icon: BarChart3 },
  { titleKey: "menu.op", url: "/op", icon: ListOrdered },
  { titleKey: "menu.fluxo_ensaios", url: "/paradas", icon: Timer },
  { titleKey: "menu.ensaios", url: "/ensaios", icon: Table2 },
  { titleKey: "menu.diario_producao", url: "/diario-producao", icon: Activity },
  { titleKey: "menu.consultas", url: "/consulta-serial", icon: Database, isConsultas: true },
  { titleKey: "menu.embalagem", url: "/embalagem", icon: PackageCheck },
  { titleKey: "menu.embalagem_inspecao", url: "/inspecao", icon: PackageSearch },
  { titleKey: "menu.ajuda", url: "/ajuda", icon: HelpCircle },
];

export function AppSidebar() {
  const { t, language } = useLanguage();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;
  const searchParams = new URLSearchParams(location.search);
  const currentKpi = searchParams.get("kpi") || "oee";

  // Submenus iniciam sempre MINIMIZADOS por padrão ao abrir o programa
  const [monitoresTreeOpen, setMonitoresTreeOpen] = useState(false);
  const [indicadoresTreeOpen, setIndicadoresTreeOpen] = useState(false);
  const [consultasTreeOpen, setConsultasTreeOpen] = useState(false);

  // Categorias de KPIs dentro de Indicadores iniciam minimizadas
  const [openKpiCategories, setOpenKpiCategories] = useState<Record<string, boolean>>({
    producao: false,
    qualidade: false,
    processo: false,
    manutencao: false
  });

  const getNavCls = (active: boolean) =>
    active
      ? "bg-sidebar-accent text-primary font-semibold border-l-2 border-primary"
      : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground";

  return (
    <Sidebar collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="p-4 flex justify-center">
        {collapsed && (
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg gradient-primary shadow-glow mx-auto">
            <Activity className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
        )}
      </SidebarHeader>

      {/* Conteúdo com barra de rolagem única, sutil e exclusiva para o menu */}
      <SidebarContent className="px-0 py-4 custom-sidebar-scroll">
        <SidebarGroup className="mt-[60%] px-0">
          <div className="bg-background/95 p-3 rounded-r-xl shadow-2xl w-[94%] border-y border-r border-border/50 sidebar-inner-container">
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => {
                  const active =
                    item.url === "/monitor"
                      ? pathname === "/monitor"
                      : pathname.startsWith(item.url);
                  const title = t(item.titleKey);

                  // 0. ÁRVORE EXPANSÍVEL/MINIMIZÁVEL PARA MONITORES (Monitor 1 padrão + Monitor 2)
                  if (item.isMonitores) {
                    const isMonitoresActive = pathname === "/monitor" || pathname === "/monitor-2";
                    const monitoresSubItems = [
                      { titleKey: "menu.monitor1", url: "/monitor" },
                      { titleKey: "menu.monitor2", url: "/monitor-2" },
                    ];

                    return (
                      <SidebarMenuItem key={item.titleKey} className="flex flex-col">
                        <div className="flex items-center justify-between w-full">
                          <SidebarMenuButton asChild className="h-10 flex-1 text-sm font-medium">
                            <NavLink
                              to="/monitor"
                              className={getNavCls(isMonitoresActive)}
                              onClick={() => {
                                setMonitoresTreeOpen((prev) => !prev);
                              }}
                            >
                              <item.icon className="h-4 w-4" />
                              {!collapsed && <span className="text-sm font-medium">{title}</span>}
                            </NavLink>
                          </SidebarMenuButton>
                          {!collapsed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setMonitoresTreeOpen((prev) => !prev);
                              }}
                              className="h-10 px-2 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                              title={monitoresTreeOpen ? "Minimizar Monitores" : "Expandir Monitores"}
                            >
                              {monitoresTreeOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </button>
                          )}
                        </div>

                        {!collapsed && monitoresTreeOpen && (
                          <div className="flex flex-col ml-3 pl-2 border-l border-primary/30 my-1 gap-1 animate-in fade-in duration-200">
                            {monitoresSubItems.map((sub) => {
                              const isSubActive = pathname === sub.url;
                              return (
                                <NavLink
                                  key={sub.url}
                                  to={sub.url}
                                  className={`flex items-center justify-between px-2.5 py-1.5 text-xs sm:text-[13px] font-medium rounded-md transition-all truncate ${
                                    isSubActive
                                      ? "bg-sidebar-accent text-primary font-bold border-l-2 border-primary shadow-xs"
                                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                                  }`}
                                >
                                  <span className="truncate">{t(sub.titleKey)}</span>
                                  {isSubActive && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary ml-1 shrink-0" />
                                  )}
                                </NavLink>
                              );
                            })}
                          </div>
                        )}
                      </SidebarMenuItem>
                    );
                  }

                  // 1. ÁRVORE EXPANSÍVEL/MINIMIZÁVEL PARA INDICADORES
                  if (item.url === '/indicadores') {
                    return (
                      <SidebarMenuItem key={item.titleKey} className="flex flex-col">
                        <div className="flex items-center justify-between w-full">
                          <SidebarMenuButton asChild className="h-10 flex-1 text-sm font-medium">
                            <NavLink
                              to="/indicadores"
                              className={getNavCls(active)}
                              onClick={() => {
                                setIndicadoresTreeOpen(prev => !prev);
                              }}
                            >
                              <item.icon className="h-4 w-4" />
                              {!collapsed && <span className="text-sm font-medium">{title}</span>}
                            </NavLink>
                          </SidebarMenuButton>
                          {!collapsed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setIndicadoresTreeOpen(prev => !prev);
                              }}
                              className="h-10 px-2 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                              title={indicadoresTreeOpen ? "Minimizar Indicadores" : "Expandir Indicadores"}
                            >
                              {indicadoresTreeOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </button>
                          )}
                        </div>

                        {/* Sub-itens da árvore hierárquica (Fonte proporcional ao menu principal) */}
                        {!collapsed && indicadoresTreeOpen && (
                          <div className="flex flex-col ml-2 pl-2 border-l border-primary/30 my-1 gap-1.5 animate-in fade-in duration-200">
                            {INDICADORES_HIERARQUIA.map((cat) => {
                              const isCatOpen = openKpiCategories[cat.id] === true;
                              const CatIcon = cat.icon;
                              const isEnglish = language === 'en';
                              const catTitle = isEnglish ? cat.tituloEn : cat.titulo;

                              return (
                                <div key={cat.id} className="flex flex-col">
                                  {/* Cabeçalho da Categoria com fonte legível */}
                                  <button
                                    type="button"
                                    onClick={() => setOpenKpiCategories(prev => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                                    className="flex items-center justify-between w-full px-2 py-1.5 text-xs sm:text-[13px] font-semibold text-slate-200 hover:text-white hover:bg-muted/50 rounded-md transition-colors group cursor-pointer"
                                  >
                                    <div className="flex items-center gap-2 truncate">
                                      <CatIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                                      <span className="truncate">{catTitle}</span>
                                    </div>
                                    {isCatOpen ? (
                                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                                    )}
                                  </button>

                                  {/* Itens KPIs da Categoria com fonte proporcional ao menu principal */}
                                  {isCatOpen && (
                                    <div className="flex flex-col ml-2.5 pl-2 border-l border-border/60 gap-1 my-1">
                                      {cat.itens.map(kpi => {
                                        const isKpiActive = pathname === '/indicadores' && (currentKpi === kpi.id || (!searchParams.get("kpi") && kpi.id === 'oee'));
                                        const kpiTitle = isEnglish ? kpi.tituloEn : kpi.titulo;

                                        return (
                                          <NavLink
                                            key={kpi.id}
                                            to={`/indicadores?kpi=${kpi.id}`}
                                            className={`flex items-center justify-between px-2.5 py-1.5 text-xs sm:text-[13px] font-medium rounded-md transition-all truncate ${isKpiActive
                                              ? "bg-sidebar-accent text-primary font-bold border-l-2 border-primary shadow-xs"
                                              : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                                              }`}
                                            title={kpi.desc}
                                          >
                                            <span className="truncate">{kpiTitle}</span>
                                            {isKpiActive && (
                                              <span className="w-1.5 h-1.5 rounded-full bg-primary ml-1 shrink-0" />
                                            )}
                                          </NavLink>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </SidebarMenuItem>
                    );
                  }

                  // 2. ÁRVORE EXPANSÍVEL/MINIMIZÁVEL PARA CONSULTAS (Agrupadas: Ensaio, Inspeção, Geral)
                  if (item.isConsultas) {
                    const isConsultasActive = pathname.startsWith('/consulta');
                    const consultasSubItems = [
                      { titleKey: "menu.consulta_ensaio", url: "/consulta-serial" },
                      { titleKey: "menu.consulta_inspecao", url: "/consulta-inspecao" },
                      { titleKey: "menu.consulta_geral", url: "/consulta-geral" }
                    ];

                    return (
                      <SidebarMenuItem key={item.titleKey} className="flex flex-col">
                        <div className="flex items-center justify-between w-full">
                          <SidebarMenuButton asChild className="h-10 flex-1 text-sm font-medium">
                            <NavLink
                              to="/consulta-serial"
                              className={getNavCls(isConsultasActive)}
                              onClick={() => {
                                setConsultasTreeOpen(prev => !prev);
                              }}
                            >
                              <item.icon className="h-4 w-4" />
                              {!collapsed && <span className="text-sm font-medium">{title}</span>}
                            </NavLink>
                          </SidebarMenuButton>
                          {!collapsed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setConsultasTreeOpen(prev => !prev);
                              }}
                              className="h-10 px-2 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                              title={consultasTreeOpen ? "Minimizar Consultas" : "Expandir Consultas"}
                            >
                              {consultasTreeOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </button>
                          )}
                        </div>

                        {/* Submenus agrupados de Consulta (Fonte proporcional ao menu principal) */}
                        {!collapsed && consultasTreeOpen && (
                          <div className="flex flex-col ml-3 pl-2 border-l border-primary/30 my-1 gap-1 animate-in fade-in duration-200">
                            {consultasSubItems.map(sub => {
                              const isSubActive = pathname === sub.url;
                              return (
                                <NavLink
                                  key={sub.url}
                                  to={sub.url}
                                  className={`flex items-center justify-between px-2.5 py-1.5 text-xs sm:text-[13px] font-medium rounded-md transition-all truncate ${isSubActive
                                      ? "bg-sidebar-accent text-primary font-bold border-l-2 border-primary shadow-xs"
                                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                                    }`}
                                >
                                  <span className="truncate">{t(sub.titleKey)}</span>
                                  {isSubActive && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary ml-1 shrink-0" />
                                  )}
                                </NavLink>
                              );
                            })}
                          </div>
                        )}
                      </SidebarMenuItem>
                    );
                  }

                  // 3. DEMAIS ITENS NORMAIS DO MENU
                  return (
                    <SidebarMenuItem key={item.titleKey}>
                      <SidebarMenuButton asChild className="h-10 text-sm font-medium">
                        <NavLink
                          to={item.url}
                          className={getNavCls(active)}
                          onClick={() => {
                            if (item.url === '/inspecao') {
                              window.dispatchEvent(new CustomEvent('reset_inspecao_view'));
                            }
                          }}
                        >
                          <item.icon className="h-4 w-4" />
                          {!collapsed && <span className="text-sm font-medium">{title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </div>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => {
                clearAuthSession();
                toast.info(language === "en" ? "Signed out successfully." : "Sessão encerrada com sucesso.");
                navigate("/login", { replace: true });
              }}
              className="h-10 text-muted-foreground hover:text-destructive text-sm font-medium cursor-pointer flex items-center justify-between w-full"
            >
              <div className="flex items-center gap-2">
                <LogOut className="h-4 w-4" />
                {!collapsed && <span className="text-sm font-medium">{t("menu.sair")}</span>}
              </div>
              {!collapsed && <span className="text-xs font-bold text-primary mr-2">{"v16.49.0 - " + (import.meta.env.VITE_APP_ENV_NAME || "Principal")}</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
