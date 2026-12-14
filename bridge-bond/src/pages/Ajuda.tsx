import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  BookOpen,
  Search,
  Play,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  ArrowRight,
  ExternalLink,
  RotateCcw,
  Layers,
  Activity,
  Sliders,
  AlertTriangle,
  FileSpreadsheet,
  Workflow,
  Compass,
  History,
  ShieldCheck,
  Check,
  X,
  Calculator,
  Timer,
  Clock,
  Gauge,
  Percent,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { 
  MODULES_DOC, 
  GLOSSARY_TERMS, 
  FAQS_LIST, 
  CHANGELOG_HISTORY, 
  ModuleDoc,
  INSTRUCAO_TRABALHO_INDICADORES 
} from "@/help/helpData";
import { startTutorial, getCompletedTutorials, resetTutorialsProgress } from "@/help/tutorialService";
import { toast } from "sonner";

export default function Ajuda() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [kpiCategoryFilter, setKpiCategoryFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<string>("modules");
  const [completedList, setCompletedList] = useState<string[]>(() => getCompletedTutorials());

  // Navega para a tela em questão e inicia o tutorial interativo guiado diretamente nela
  const handleLaunchTutorial = (moduleId: string) => {
    const mod = MODULES_DOC.find((m) => m.id === moduleId);
    if (!mod) return;

    sessionStorage.setItem("saas_active_tour", mod.id);
    toast.info(
      isEn
        ? `Opening ${mod.title.en} to start interactive tour...`
        : `Abrindo ${mod.title.pt} para iniciar o tutorial interativo...`
    );
    navigate(`${mod.route}?startTour=${mod.id}`);
  };

  const handleResetProgress = () => {
    resetTutorialsProgress();
    setCompletedList([]);
    toast.success(isEn ? "Tutorials progress reset successfully." : "Progresso dos tutoriais reiniciado com sucesso.");
  };

  // Filtragem de Módulos
  const filteredModules = useMemo(() => {
    return MODULES_DOC.filter((mod) => {
      const matchCat = selectedCategory === "all" || mod.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchCat;

      const title = mod.title[isEn ? "en" : "pt"].toLowerCase();
      const subtitle = mod.subtitle[isEn ? "en" : "pt"].toLowerCase();
      const obj = mod.objective[isEn ? "en" : "pt"].toLowerCase();
      const matchFeatures = mod.features.some(
        (f) =>
          f.title[isEn ? "en" : "pt"].toLowerCase().includes(q) ||
          f.desc[isEn ? "en" : "pt"].toLowerCase().includes(q)
      );
      const matchFields = mod.fields.some(
        (f) =>
          f.name[isEn ? "en" : "pt"].toLowerCase().includes(q) ||
          f.desc[isEn ? "en" : "pt"].toLowerCase().includes(q)
      );

      return matchCat && (title.includes(q) || subtitle.includes(q) || obj.includes(q) || matchFeatures || matchFields);
    });
  }, [searchQuery, selectedCategory, isEn]);

  // Filtragem de Glossário
  const filteredGlossary = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.definition[isEn ? "en" : "pt"].toLowerCase().includes(q) ||
        item.context[isEn ? "en" : "pt"].toLowerCase().includes(q)
    );
  }, [searchQuery, isEn]);

  // Filtragem de FAQ
  const filteredFaqs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return FAQS_LIST;
    return FAQS_LIST.filter(
      (item) =>
        item.question[isEn ? "en" : "pt"].toLowerCase().includes(q) ||
        item.answer[isEn ? "en" : "pt"].toLowerCase().includes(q)
    );
  }, [searchQuery, isEn]);

  const categories = [
    { id: "all", label: { pt: "Todos os Módulos", en: "All Modules" } },
    { id: "producao", label: { pt: "Gestão de Produção", en: "Production Management" } },
    { id: "laboratorio", label: { pt: "Laboratório & Ensaios", en: "Laboratory & Tests" } },
    { id: "qualidade", label: { pt: "Qualidade & NQA", en: "Quality & AQL" } },
    { id: "consultas", label: { pt: "Consultas & Rastreio", en: "Queries & Tracking" } },
    { id: "configuracao", label: { pt: "Configurações", en: "Settings" } }
  ];

  return (
    <AppLayout>
      <div className="flex-1 p-6 overflow-y-auto space-y-6 max-w-7xl mx-auto w-full">
        {/* ========================================================= */}
        {/* HERO HEADER PRINCIPAL COM PESQUISA INTELIGENTE             */}
        {/* ========================================================= */}
        <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-card via-card-elevated to-background p-6 md:p-8 shadow-xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? "Interactive Smart Help Center" : "Central de Ajuda Inteligente & Interativa"}</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
                <BookOpen className="w-9 h-9 text-primary" />
                {isEn ? "Help Center & User Guide" : "Central de Ajuda & Guia de Uso"}
              </h1>
              <p className="text-muted-foreground text-sm md:text-base max-w-2xl leading-relaxed">
                {isEn
                  ? "Explore complete technical manuals, step-by-step Driver.js interactive tours, regulatory standards (AQL 2.5), and answers to common questions."
                  : "Explore manuais técnicos completos, tutoriais interativos guiados passo a passo com Driver.js, normas metrológicas (NQA 2.5) e tire dúvidas operacionais."}
              </p>
            </div>

            {/* Badges de Destaque */}
            <div className="flex flex-wrap md:flex-col gap-2 shrink-0">
              <div className="px-3 py-1.5 rounded-lg bg-card/80 border border-border/80 flex items-center gap-2 text-xs font-semibold">
                <Layers className="w-4 h-4 text-primary" />
                <span>{MODULES_DOC.length} {isEn ? "Documented Modules" : "Módulos Documentados"}</span>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-card/80 border border-border/80 flex items-center gap-2 text-xs font-semibold">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span>{isEn ? "Driver.js Guided Tours" : "Tutoriais Guiados Driver.js"}</span>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-card/80 border border-border/80 flex items-center gap-2 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>{isEn ? "100% Bilingual PT / EN" : "100% Bilíngue PT / EN"}</span>
              </div>
            </div>
          </div>

          {/* BARRA DE PESQUISA INTELIGENTE */}
          <div className="relative mt-6 z-10">
            <div className="relative flex items-center">
              <Search className="absolute left-4 w-5 h-5 text-muted-foreground" />
              <Input
                type="text"
                placeholder={
                  isEn
                    ? "Search documentation, screens, buttons, fields, AQL rules, or glossary terms..."
                    : "Pesquisar documentação, telas, botões, campos, regras NQA ou termos do glossário..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 pr-10 h-12 text-sm bg-background/80 border-primary/40 focus-visible:ring-primary shadow-inner rounded-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* NAVEGAÇÃO POR ABAS                                         */}
        {/* ========================================================= */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
          <TabsList className="bg-card/70 border border-border/80 p-1 rounded-xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 h-auto gap-1">
            <TabsTrigger value="modules" className="py-2.5 text-xs sm:text-sm font-semibold gap-2">
              <Layers className="w-4 h-4" />
              <span>{isEn ? "Modules & Screens" : "Módulos & Telas"}</span>
            </TabsTrigger>
            <TabsTrigger value="calculos" className="py-2.5 text-xs sm:text-sm font-semibold gap-2 border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-all">
              <Calculator className="w-4 h-4" />
              <span>{isEn ? "Work Instruction (SOP)" : "Instrução de Trabalho & Cálculos"}</span>
            </TabsTrigger>
            <TabsTrigger value="tours" className="py-2.5 text-xs sm:text-sm font-semibold gap-2">
              <Compass className="w-4 h-4" />
              <span>{isEn ? "Interactive Tours" : "Tutoriais Interativos"}</span>
              {completedList.length > 0 && (
                <Badge variant="secondary" className="text-[10px] h-5 px-1.5 ml-1">
                  {completedList.length}/{MODULES_DOC.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="faq" className="py-2.5 text-xs sm:text-sm font-semibold gap-2">
              <HelpCircle className="w-4 h-4" />
              <span>{isEn ? "FAQ" : "Perguntas Frequentes"}</span>
            </TabsTrigger>
            <TabsTrigger value="glossary" className="py-2.5 text-xs sm:text-sm font-semibold gap-2">
              <BookOpen className="w-4 h-4" />
              <span>{isEn ? "Glossary" : "Glossário"}</span>
            </TabsTrigger>
            <TabsTrigger value="changelog" className="py-2.5 text-xs sm:text-sm font-semibold gap-2">
              <History className="w-4 h-4" />
              <span>{isEn ? "Changelog" : "Novidades & Versões"}</span>
            </TabsTrigger>
          </TabsList>

          {/* ========================================================= */}
          {/* TAB 1: MÓDULOS E TELAS (DOCUMENTAÇÃO COMPLETA)            */}
          {/* ========================================================= */}
          <TabsContent value="modules" className="space-y-6 animate-in fade-in duration-300">
            {/* Filtros de Categoria */}
            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => (
                <Button
                  key={cat.id}
                  variant={selectedCategory === cat.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`h-8 text-xs font-semibold rounded-lg transition-all ${
                    selectedCategory === cat.id
                      ? "shadow-sm"
                      : "bg-card/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat.label[isEn ? "en" : "pt"]}
                </Button>
              ))}
              <span className="text-xs text-muted-foreground ml-auto">
                {filteredModules.length} {isEn ? "modules found" : "módulos encontrados"}
              </span>
            </div>

            {/* Lista de Módulos Detalhados */}
            <div className="space-y-6">
              {filteredModules.length === 0 ? (
                <div className="text-center py-16 border rounded-xl bg-card/30">
                  <Search className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                  <p className="text-sm font-semibold text-foreground">
                    {isEn ? "No module matching your search." : "Nenhum módulo encontrado para sua busca."}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {isEn ? "Try searching with different keywords." : "Tente buscar por outro termo ou limpe os filtros."}
                  </p>
                </div>
              ) : (
                filteredModules.map((mod: ModuleDoc) => {
                  const isCompleted = completedList.includes(mod.id);

                  return (
                    <Card key={mod.id} className="border-border/70 bg-card/80 backdrop-blur-sm shadow-sm overflow-hidden">
                      <CardHeader className="border-b border-border/40 pb-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-[11px] font-semibold border-primary/40 text-primary bg-primary/5">
                                {mod.badge[isEn ? "en" : "pt"]}
                              </Badge>
                              <Badge variant="secondary" className="font-mono text-[11px] text-muted-foreground">
                                {mod.route}
                              </Badge>
                              {isCompleted && (
                                <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-500/30 bg-emerald-500/10 gap-1">
                                  <Check className="w-3 h-3" /> {isEn ? "Tutorial Completed" : "Tutorial Concluído"}
                                </Badge>
                              )}
                            </div>
                            <CardTitle className="text-xl font-bold text-foreground">
                              {mod.title[isEn ? "en" : "pt"]}
                            </CardTitle>
                            <CardDescription className="text-sm">
                              {mod.subtitle[isEn ? "en" : "pt"]}
                            </CardDescription>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleLaunchTutorial(mod.id)}
                              className="gap-1.5 h-9 font-semibold text-xs shadow-sm bg-primary hover:bg-primary/90"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              {isEn ? "Interactive Tour" : "Tutorial Interativo"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(mod.route)}
                              className="gap-1.5 h-9 font-semibold text-xs"
                            >
                              <span>{isEn ? "Open Screen" : "Acessar Tela"}</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="pt-4 space-y-4">
                        {/* Seções em Accordion */}
                        <Accordion type="multiple" className="w-full space-y-2">
                          {/* 1. Objetivo & Propósito */}
                          <AccordionItem value="obj" className="border rounded-lg bg-background/40 px-3">
                            <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-primary hover:no-underline py-3">
                              <div className="flex items-center gap-2">
                                <Workflow className="w-4 h-4 text-primary" />
                                <span>{isEn ? "Main Objective & Purpose" : "Objetivo Principal & Propósito"}</span>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="text-xs text-muted-foreground leading-relaxed pt-1 pb-3">
                              {mod.objective[isEn ? "en" : "pt"]}
                            </AccordionContent>
                          </AccordionItem>

                          {/* 2. Funcionalidades */}
                          <AccordionItem value="feat" className="border rounded-lg bg-background/40 px-3">
                            <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-primary hover:no-underline py-3">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-primary" />
                                <span>{isEn ? "Key Features & Capabilities" : "Principais Funcionalidades & Recursos"} ({mod.features.length})</span>
                              </div>
                            </AccordionTrigger>
                            <AccordionContent className="pt-1 pb-3">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {mod.features.map((f, idx) => (
                                  <div key={idx} className="p-2.5 rounded-md border border-border/60 bg-card/50 space-y-1">
                                    <p className="font-semibold text-xs text-foreground">{f.title[isEn ? "en" : "pt"]}</p>
                                    <p className="text-[11px] text-muted-foreground">{f.desc[isEn ? "en" : "pt"]}</p>
                                  </div>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>

                          {/* 3. Campos e Entradas */}
                          {mod.fields.length > 0 && (
                            <AccordionItem value="fields" className="border rounded-lg bg-background/40 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-primary hover:no-underline py-3">
                                <div className="flex items-center gap-2">
                                  <Sliders className="w-4 h-4 text-primary" />
                                  <span>{isEn ? "Fields & Parameters" : "Campos & Parâmetros de Entrada"} ({mod.fields.length})</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3">
                                <div className="space-y-2">
                                  {mod.fields.map((f, idx) => (
                                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between p-2 rounded border border-border/50 text-xs gap-1">
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-foreground">{f.name[isEn ? "en" : "pt"]}</span>
                                        <Badge variant="outline" className="text-[10px] font-mono">{f.type}</Badge>
                                      </div>
                                      <span className="text-muted-foreground text-[11px]">{f.desc[isEn ? "en" : "pt"]}</span>
                                    </div>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          )}

                          {/* 4. Botões e Ações */}
                          {mod.buttons.length > 0 && (
                            <AccordionItem value="buttons" className="border rounded-lg bg-background/40 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-primary hover:no-underline py-3">
                                <div className="flex items-center gap-2">
                                  <Play className="w-4 h-4 text-primary" />
                                  <span>{isEn ? "Buttons & Actions" : "Botões & Ações Operacionais"} ({mod.buttons.length})</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {mod.buttons.map((b, idx) => (
                                    <div key={idx} className="p-2.5 rounded border border-border/50 bg-card/40 flex items-start justify-between gap-2 text-xs">
                                      <div>
                                        <p className="font-bold text-foreground">{b.label[isEn ? "en" : "pt"]}</p>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">{b.action[isEn ? "en" : "pt"]}</p>
                                      </div>
                                      {b.role && (
                                        <Badge variant="destructive" className="text-[9px] font-mono uppercase shrink-0">
                                          {b.role}
                                        </Badge>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          )}

                          {/* 5. Tabela e Colunas */}
                          {mod.tableColumns.length > 0 && (
                            <AccordionItem value="table" className="border rounded-lg bg-background/40 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-primary hover:no-underline py-3">
                                <div className="flex items-center gap-2">
                                  <FileSpreadsheet className="w-4 h-4 text-primary" />
                                  <span>{isEn ? "Data Table Columns" : "Colunas da Tabela de Dados"} ({mod.tableColumns.length})</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {mod.tableColumns.map((col, idx) => (
                                    <div key={idx} className="p-2 rounded border border-border/40 text-xs">
                                      <p className="font-semibold text-primary">{col.title[isEn ? "en" : "pt"]}</p>
                                      <p className="text-[11px] text-muted-foreground mt-0.5">{col.desc[isEn ? "en" : "pt"]}</p>
                                    </div>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          )}

                          {/* 6. Fluxo Recomendado */}
                          {mod.workflow.length > 0 && (
                            <AccordionItem value="workflow" className="border rounded-lg bg-background/40 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-emerald-400 hover:no-underline py-3">
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  <span>{isEn ? "Recommended Usage Workflow" : "Fluxo de Utilização Recomendado"}</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3">
                                <ol className="space-y-2 border-l-2 border-emerald-500/40 ml-2 pl-3">
                                  {mod.workflow.map((w, idx) => (
                                    <li key={idx} className="space-y-0.5 text-xs">
                                      <p className="font-bold text-foreground">
                                        {w.step}. {w.title[isEn ? "en" : "pt"]}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground">{w.desc[isEn ? "en" : "pt"]}</p>
                                    </li>
                                  ))}
                                </ol>
                              </AccordionContent>
                            </AccordionItem>
                          )}

                          {/* 7. Possíveis Erros */}
                          {mod.troubleshooting.length > 0 && (
                            <AccordionItem value="errors" className="border rounded-lg bg-background/40 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-amber-400 hover:no-underline py-3">
                                <div className="flex items-center gap-2">
                                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                                  <span>{isEn ? "Troubleshooting & Common Errors" : "Possíveis Erros & Orientações"}</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3">
                                <div className="space-y-2">
                                  {mod.troubleshooting.map((t, idx) => (
                                    <div key={idx} className="p-2.5 rounded bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
                                      <p className="font-bold text-amber-400">⚠️ {t.error[isEn ? "en" : "pt"]}</p>
                                      <p className="text-[11px] text-foreground/90 leading-relaxed">
                                        <strong>{isEn ? "Solution:" : "Como resolver:"}</strong> {t.solution[isEn ? "en" : "pt"]}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          )}

                          {/* 8. Adendo Técnico de Cálculo & Exemplo Prático */}
                          {mod.calculationAddendum && (
                            <AccordionItem value="calc-addendum" className="border border-sky-500/40 rounded-lg bg-sky-950/15 px-3">
                              <AccordionTrigger className="text-xs font-bold uppercase tracking-wider text-sky-400 hover:no-underline py-3">
                                <div className="flex items-center gap-2 text-left">
                                  <Calculator className="w-4 h-4 text-sky-400 shrink-0" />
                                  <span>{mod.calculationAddendum.title[isEn ? "en" : "pt"]}</span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-4 space-y-4">
                                <p className="text-xs text-foreground/90 leading-relaxed">
                                  {mod.calculationAddendum.summary[isEn ? "en" : "pt"]}
                                </p>

                                {/* Fórmulas Atuais */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                  {mod.calculationAddendum.formulas.map((fm, idx) => (
                                    <div key={idx} className="p-2.5 rounded-lg border border-sky-500/25 bg-card/70 space-y-1">
                                      <p className="text-[11px] font-bold text-sky-300 uppercase tracking-wide">
                                        {fm.label[isEn ? "en" : "pt"]}
                                      </p>
                                      <p className="text-xs font-mono font-semibold text-foreground bg-muted/60 px-2 py-1 rounded border border-border/50">
                                        {fm.formula}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {fm.note[isEn ? "en" : "pt"]}
                                      </p>
                                    </div>
                                  ))}
                                </div>

                                {/* Exemplo Prático Real */}
                                <div className="rounded-lg border border-border/70 bg-card/80 p-3 space-y-3">
                                  <div>
                                    <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                                      <Timer className="w-3.5 h-3.5" />
                                      {mod.calculationAddendum.exampleTitle[isEn ? "en" : "pt"]}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                                      {mod.calculationAddendum.exampleIntro[isEn ? "en" : "pt"]}
                                    </p>
                                  </div>

                                  <div className="overflow-x-auto rounded border border-border/60">
                                    <Table>
                                      <TableHeader>
                                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                                          <TableHead className="text-[11px] h-8 px-2 text-center">#</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-center">{isEn ? "Model" : "Modelo"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-center">{isEn ? "Start" : "Início"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-center">{isEn ? "End (Save)" : "Fim (Save)"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-right">{isEn ? "Theor." : "Teórico"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-right">{isEn ? "Actual" : "Prático"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2 text-right">{isEn ? "Stop" : "Parada"}</TableHead>
                                          <TableHead className="text-[11px] h-8 px-2">{isEn ? "Note" : "Observação"}</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {mod.calculationAddendum.exampleRows.map((row, rIdx) => (
                                          <TableRow key={rIdx} className={row.highlight ? "bg-amber-500/10 hover:bg-amber-500/15" : ""}>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono font-bold">{row.batch}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-center font-mono">{row.model}</TableCell>
                                            <TableCell className={`text-[11px] py-1.5 px-2 text-center font-mono ${row.highlight ? "text-amber-300 font-bold" : ""}`}>{row.start}</TableCell>
                                            <TableCell className={`text-[11px] py-1.5 px-2 text-center font-mono ${row.highlight ? "text-amber-300 font-bold" : ""}`}>{row.end}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-right font-mono text-sky-400">{row.theoric}</TableCell>
                                            <TableCell className="text-[11px] py-1.5 px-2 text-right font-mono">{row.actual}</TableCell>
                                            <TableCell className={`text-[11px] py-1.5 px-2 text-right font-mono ${row.stop !== "0 min" ? "text-red-400 font-bold" : "text-muted-foreground"}`}>{row.stop}</TableCell>
                                            <TableCell className="text-[10px] py-1.5 px-2 text-muted-foreground">
                                              {row.note ? row.note[isEn ? "en" : "pt"] : "—"}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                        <TableRow className="bg-muted/50 font-bold border-t-2 border-border">
                                          <TableCell colSpan={4} className="text-[11px] py-2 px-2 text-right uppercase">
                                            {isEn ? "Totals in Shift 2" : "Totais no 2º Turno"}
                                          </TableCell>
                                          <TableCell className="text-[11px] py-2 px-2 text-right font-mono text-sky-400">
                                            {mod.calculationAddendum.exampleTotals.theoric}
                                          </TableCell>
                                          <TableCell className="text-[11px] py-2 px-2 text-right font-mono">
                                            {mod.calculationAddendum.exampleTotals.actual}
                                          </TableCell>
                                          <TableCell className="text-[11px] py-2 px-2 text-right font-mono text-red-400">
                                            {mod.calculationAddendum.exampleTotals.stop}
                                          </TableCell>
                                          <TableCell className="text-[10px] py-2 px-2 text-muted-foreground">
                                            {isEn ? "Shift calendar = 540 min" : "Calendário do turno = 540 min"}
                                          </TableCell>
                                        </TableRow>
                                      </TableBody>
                                    </Table>
                                  </div>

                                  <div className="p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 leading-relaxed">
                                    <strong>{isEn ? "OEE Verification: " : "Conferência no OEE: "}</strong>
                                    {mod.calculationAddendum.exampleTotals.oeeNote[isEn ? "en" : "pt"]}
                                  </div>
                                </div>

                                {/* Notas para Ajustes Futuros */}
                                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 space-y-2">
                                  <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                                    <AlertCircle className="w-3.5 h-3.5" />
                                    {isEn ? "Notes for Future Calibration & Adjustments" : "Pontos Mapeados para Ajustes Futuros"}
                                  </p>
                                  <ul className="space-y-1.5 list-disc pl-4 text-[11px] text-foreground/90 leading-relaxed">
                                    {mod.calculationAddendum.futureNotes[isEn ? "en" : "pt"].map((note, nIdx) => (
                                      <li key={nIdx}>{note}</li>
                                    ))}
                                  </ul>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          )}
                        </Accordion>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          </TabsContent>

          {/* ========================================================= */}
          {/* TAB 2: TUTORIAIS INTERATIVOS (DRIVER.JS HUB)               */}
          {/* ========================================================= */}
          <TabsContent value="tours" className="space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-primary/30 bg-primary/5">
              <div>
                <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                  <Compass className="w-5 h-5 text-primary" />
                  {isEn ? "Interactive Guided Tours (Driver.js)" : "Tutoriais Guiados Passo a Passo (Driver.js)"}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isEn
                    ? "Interactive tours highlight real buttons, explain fields, and teach operational routines directly on screen."
                    : "Os tutoriais interativos destacam botões reais, explicam campos e ensinam rotinas operacionais sem interferir nos dados."}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetProgress}
                  className="h-8 text-xs font-semibold gap-1.5 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isEn ? "Reset Progress" : "Reiniciar Progresso"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MODULES_DOC.map((mod) => {
                const isCompleted = completedList.includes(mod.id);
                const stepsCount = mod.tourSteps.length;

                return (
                  <Card key={mod.id} className="border-border/70 bg-card/70 flex flex-col justify-between hover:border-primary/50 transition-all shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {mod.route}
                        </Badge>
                        {isCompleted ? (
                          <Badge className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-semibold gap-1">
                            <Check className="w-3 h-3" /> {isEn ? "Completed" : "Concluído"}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] font-semibold text-muted-foreground">
                            {isEn ? "Not completed" : "Pendente"}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base font-bold mt-2 text-foreground">
                        {mod.title[isEn ? "en" : "pt"]}
                      </CardTitle>
                      <CardDescription className="text-xs line-clamp-2 mt-1">
                        {mod.subtitle[isEn ? "en" : "pt"]}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="pt-0 space-y-3">
                      <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-3">
                        <span>{isEn ? "Guided steps:" : "Passos do tutorial:"}</span>
                        <span className="font-mono font-bold text-foreground">{stepsCount} {isEn ? "steps" : "passos"}</span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          onClick={() => handleLaunchTutorial(mod.id)}
                          className="flex-1 h-8 text-xs font-semibold gap-1.5 bg-primary hover:bg-primary/90"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {isCompleted
                            ? isEn ? "Restart Tour" : "Refazer Tutorial"
                            : isEn ? "Start Tour" : "Iniciar Tutorial"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(mod.route)}
                          className="h-8 px-2.5 text-xs"
                          title={isEn ? "Go to screen" : "Ir para a tela"}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* ========================================================= */}
          {/* TAB 3: PERGUNTAS FREQUENTES (FAQ)                         */}
          {/* ========================================================= */}
          <TabsContent value="faq" className="space-y-4 animate-in fade-in duration-300">
            <div className="p-4 rounded-xl border border-border/80 bg-card/60">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary" />
                {isEn ? "Frequently Asked Questions" : "Dúvidas e Perguntas Frequentes da Fábrica"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isEn
                  ? "Quick answers regarding metrological rules, AQL tolerances, laboratory sync, and operational alarms."
                  : "Respostas rápidas para regras metrológicas, tolerâncias NQA, sincronização laboratorial e alertas de chão de fábrica."}
              </p>
            </div>

            <Accordion type="single" collapsible className="space-y-3">
              {filteredFaqs.map((faq) => (
                <AccordionItem
                  key={faq.id}
                  value={faq.id}
                  className="border border-border/70 rounded-xl bg-card/80 px-4 overflow-hidden"
                >
                  <AccordionTrigger className="text-sm font-semibold text-foreground hover:text-primary py-4 hover:no-underline">
                    <div className="flex items-center gap-2.5 text-left">
                      <Badge variant="outline" className="text-[10px] shrink-0 font-medium border-primary/30 text-primary">
                        {faq.category}
                      </Badge>
                      <span>{faq.question[isEn ? "en" : "pt"]}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="text-xs text-muted-foreground leading-relaxed pb-4 pt-1 border-t border-border/40">
                    {faq.answer[isEn ? "en" : "pt"]}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </TabsContent>

          {/* ========================================================= */}
          {/* TAB 4: GLOSSÁRIO INDUSTRIAL                               */}
          {/* ========================================================= */}
          <TabsContent value="glossary" className="space-y-4 animate-in fade-in duration-300">
            <div className="p-4 rounded-xl border border-border/80 bg-card/60">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                {isEn ? "Industrial & Metrological Glossary" : "Glossário de Termos Industriais & Metrológicos"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isEn
                  ? "Standard terminology used across laboratory benches, quality inspection, and shop-floor manufacturing."
                  : "Terminologia oficial utilizada nas bancadas laboratoriais, qualidade e chão de fábrica."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGlossary.map((item, idx) => (
                <Card key={idx} className="border-border/70 bg-card/80 shadow-sm flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                        {item.category}
                      </Badge>
                    </div>
                    <CardTitle className="text-base font-bold text-foreground mt-1">
                      {item.term}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0 text-xs">
                    <p className="text-foreground/90 leading-relaxed font-normal">
                      {item.definition[isEn ? "en" : "pt"]}
                    </p>
                    <div className="p-2 rounded bg-muted/60 border border-border/40 text-[11px] text-muted-foreground">
                      <strong>{isEn ? "Context in SaaS:" : "No Sistema:"}</strong> {item.context[isEn ? "en" : "pt"]}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ========================================================= */}
          {/* TAB 5: HISTÓRICO DE NOVIDADES & VERSÕES (CHANGELOG)        */}
          {/* ========================================================= */}
          <TabsContent value="changelog" className="space-y-4 animate-in fade-in duration-300">
            <div className="p-4 rounded-xl border border-border/80 bg-card/60">
              <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                {isEn ? "Release Notes & Version History" : "Histórico de Novidades & Atualizações do SaaS"}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isEn
                  ? "Track improvements, performance optimizations, and new features deployed across versions."
                  : "Acompanhe as melhorias, otimizações de desempenho e novos recursos adicionados em cada versão."}
              </p>
            </div>

            <div className="space-y-4">
              {CHANGELOG_HISTORY.map((log) => (
                <Card key={log.version} className="border-border/70 bg-card/80 shadow-sm">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-primary text-primary-foreground font-bold font-mono text-xs">
                          {log.version}
                        </Badge>
                        <span className="text-xs text-muted-foreground font-mono">{log.date}</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ul className="space-y-1.5 text-xs text-muted-foreground">
                      {log.highlights[isEn ? "en" : "pt"].map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ========================================================= */}
          {/* TAB: INSTRUÇÃO DE TRABALHO & CÁLCULOS METROLÓGICOS (IT-MET-001) */}
          {/* ========================================================= */}
          <TabsContent value="calculos" className="space-y-6 animate-in fade-in duration-300">
            
            {/* CABEÇALHO FORMAL DO DOCUMENTO DE ENGENHARIA */}
            <Card className="border-primary/40 bg-card/90 shadow-lg backdrop-blur-md overflow-hidden">
              <CardHeader className="border-b border-border/40 pb-4 bg-primary/5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="bg-primary text-primary-foreground font-mono font-bold text-xs tracking-wider">
                        {INSTRUCAO_TRABALHO_INDICADORES.cabecalho.codigo}
                      </Badge>
                      <Badge variant="outline" className="border-primary/30 text-primary font-mono text-xs">
                        {INSTRUCAO_TRABALHO_INDICADORES.cabecalho.revisao}
                      </Badge>
                      <Badge variant="secondary" className="font-mono text-xs text-muted-foreground">
                        {INSTRUCAO_TRABALHO_INDICADORES.cabecalho.vigencia}
                      </Badge>
                    </div>
                    <CardTitle className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                      {isEn ? INSTRUCAO_TRABALHO_INDICADORES.cabecalho.titulo.en : INSTRUCAO_TRABALHO_INDICADORES.cabecalho.titulo.pt}
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-muted-foreground">
                      {isEn 
                        ? "Standard Metrological Operating Procedure for calculation of OEE, FPY, Productivity, Quality, Process, and Maintenance KPIs." 
                        : "Procedimento Operacional Padrão Metrológico para apuração e cálculo de OEE, FPY, Produtividade, Qualidade, Processo e Manutenção das bancadas de ensaio e embalagem."}
                    </CardDescription>
                  </div>

                  <div className="flex flex-col items-start md:items-end text-xs text-muted-foreground gap-1 bg-background/50 p-3 rounded-lg border border-border/60 shrink-0">
                    <div><span className="font-semibold text-foreground">{isEn ? "Elaboration:" : "Elaboração:"}</span> {INSTRUCAO_TRABALHO_INDICADORES.cabecalho.elaboracao}</div>
                    <div><span className="font-semibold text-foreground">{isEn ? "Scope:" : "Aplicação:"}</span> {INSTRUCAO_TRABALHO_INDICADORES.cabecalho.aplicacao}</div>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* SEÇÃO 1: REGRAS METROLÓGICAS E VARIÁVEIS DE ENTRADA */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              
              {/* Card 1.1: Horários dos Turnos */}
              <Card className="border-border/70 bg-card/80 shadow-sm flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <Clock className="w-4 h-4" />
                    <span>{isEn ? "Shift Schedules & Gross Capacity" : "Turnos de Trabalho & Capacidade Bruta"}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs flex-1">
                  {INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.turnos.map((t, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-background/60 border border-border/60 space-y-1">
                      <div className="flex items-center justify-between font-bold text-foreground">
                        <span>{t.turno}</span>
                        <Badge variant="outline" className="font-mono text-[10px] text-primary border-primary/30">
                          {t.duracaoBrutaMin} min ({Math.floor(t.duracaoBrutaMin/60)}h{String(t.duracaoBrutaMin%60).padStart(2,'0')}m)
                        </Badge>
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground">{t.horario}</div>
                      <p className="text-[11px] text-muted-foreground/90">{isEn ? t.descricao.en : t.descricao.pt}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Card 1.2: Modelos, Postos e Tempos Teóricos */}
              <Card className="border-border/70 bg-card/80 shadow-sm flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <Gauge className="w-4 h-4" />
                    <span>{isEn ? "Meter Models & Theoretical Times" : "Modelos, Postos & Tempos Teóricos"}</span>
                  </div>
                </CardHeader>
                <CardContent className="p-0 text-xs flex-1">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border/40 hover:bg-transparent">
                          <TableHead className="text-[10px] h-8 font-bold">Mod</TableHead>
                          <TableHead className="text-[10px] h-8 font-bold">Postos</TableHead>
                          <TableHead className="text-[10px] h-8 font-bold">Ensaio</TableHead>
                          <TableHead className="text-[10px] h-8 font-bold">Setup</TableHead>
                          <TableHead className="text-[10px] h-8 font-bold text-primary">Teórico Bat.</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.modelosParametros.map((m) => (
                          <TableRow key={m.modelo} className="border-border/40 hover:bg-muted/30">
                            <TableCell className="font-bold font-mono py-1.5 text-xs text-foreground">{m.modelo}</TableCell>
                            <TableCell className="font-mono py-1.5 text-xs">{m.postos} un</TableCell>
                            <TableCell className="font-mono py-1.5 text-xs text-muted-foreground">{m.tempoEnsaioMin}m</TableCell>
                            <TableCell className="font-mono py-1.5 text-xs text-muted-foreground">{m.tempoSetupMin}m</TableCell>
                            <TableCell className="font-mono py-1.5 text-xs font-bold text-primary">{m.tempoBateladaTeoricaMin} min</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Card 1.3: Regras de Negócio e Metrológicas Fundamentais */}
              <Card className="border-border/70 bg-card/80 shadow-sm flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isEn ? "Metrological Business Rules" : "Regras Metrológicas Cruciais"}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs flex-1">
                  <div className="p-2.5 rounded-lg bg-sky-950/20 border border-sky-500/30 space-y-1">
                    <span className="font-bold text-sky-400 block text-xs">
                      {isEn ? "1. Quality Audit (-I) as Planned Stop" : "1. Inspeção NQA (-I) como Parada Programada"}
                    </span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {isEn ? INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoInspecao.en : INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoInspecao.pt}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-500/30 space-y-1">
                    <span className="font-bold text-amber-400 block text-xs">
                      {isEn ? "2. Operator Count Rule" : "2. Regra da Quantidade de Operadores"}
                    </span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {isEn ? INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoOperadores.en : INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoOperadores.pt}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/30 space-y-1">
                    <span className="font-bold text-emerald-400 block text-xs">
                      {isEn ? "3. Stoppage Calculation Logic" : "3. Apuração de Paradas nos Gaps de Batelada"}
                    </span>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {isEn ? INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoParadas.en : INSTRUCAO_TRABALHO_INDICADORES.regrasGerais.tratamentoParadas.pt}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* SEÇÃO 2: ESTUDO DE CASO REAL PASSO A PASSO (OP 45052 NO DIA 26/11/2026) */}
            <Card className="border-border/80 bg-card/90 shadow-md">
              <CardHeader className="border-b border-border/40 pb-4 bg-muted/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-primary/20 text-primary border-primary/40 text-xs font-mono">
                        CASE STUDY • AUDITORIA REAL
                      </Badge>
                      <Badge variant="outline" className="text-xs font-mono">
                        26/11/2026
                      </Badge>
                    </div>
                    <CardTitle className="text-lg font-bold text-foreground mt-1">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.titulo}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.dadosEntrada.produto}
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <Badge variant="outline" className="border-border text-foreground font-mono text-xs">
                      OP {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.dadosEntrada.op}
                    </Badge>
                    <Badge variant="outline" className="border-border text-foreground font-mono text-xs">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.dadosEntrada.bancada}
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-6">
                
                {/* 4 Cards de Métricas Principais da OP */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-background/60 border border-border/60">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase">Disponibilidade</div>
                    <div className="text-2xl font-black text-sky-400 mt-1">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.disponibilidadePercentual}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">1.079 min / 1.098 min</div>
                  </div>

                  <div className="p-3 rounded-xl bg-background/60 border border-border/60">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase">Performance</div>
                    <div className="text-2xl font-black text-amber-400 mt-1">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.performancePercentual}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">1.064 min / 1.079 min</div>
                  </div>

                  <div className="p-3 rounded-xl bg-background/60 border border-border/60">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase">Qualidade</div>
                    <div className="text-2xl font-black text-emerald-400 mt-1">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.qualidadePercentual}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">204 aprovados / 226 total</div>
                  </div>

                  <div className="p-3 rounded-xl bg-primary/10 border border-primary/30">
                    <div className="text-[11px] font-semibold text-primary uppercase">OEE Geral da OP</div>
                    <div className="text-2xl font-black text-primary mt-1">
                      {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.oeePercentual}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">Disp × Perf × Qualid</div>
                  </div>
                </div>

                {/* Caixa de Esclarecimento Metrológico sobre o Erro de 04:02:00 vs 20 min */}
                <div className="p-4 rounded-xl bg-slate-900 border border-primary/40 space-y-2">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <CheckCircle className="w-5 h-5 shrink-0" />
                    <span>Esclarecimento Técnico Metrológico: Por que o OEE exibia 04:02:00 e agora exibe 00:19:00?</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isEn 
                      ? INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.explicacaoDivergenciaAnterior.en 
                      : INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.calculosFinais.explicacaoDivergenciaAnterior.pt}
                  </p>
                </div>

                {/* Tabela Cronológica das 19 Bateladas da OP 45052 */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>Cronologia das 19 Bateladas Realizadas na Bancada 4 (26/11/2026):</span>
                    <Badge variant="outline" className="text-[10px] font-mono text-primary">
                      Total Paradas Não Programadas: 19 minutos (00:19:00)
                    </Badge>
                  </div>
                  <div className="border border-border/60 rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow>
                          <TableHead className="h-8 text-[11px] font-bold">#</TableHead>
                          <TableHead className="h-8 text-[11px] font-bold">Horário (Save Time)</TableHead>
                          <TableHead className="h-8 text-[11px] font-bold">Intervalo Real (Gap)</TableHead>
                          <TableHead className="h-8 text-[11px] font-bold">Tempo Teórico (G1.6)</TableHead>
                          <TableHead className="h-8 text-[11px] font-bold text-primary">Parada Apurada</TableHead>
                          <TableHead className="h-8 text-[11px] font-bold">Status do Ciclo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {INSTRUCAO_TRABALHO_INDICADORES.estudoCasoOp45052.cronologiaBateladas.map((b) => (
                          <TableRow key={b.batelada} className={b.paradaMin > 0 ? "bg-amber-950/20 hover:bg-amber-950/30 font-medium" : "hover:bg-muted/30"}>
                            <TableCell className="font-mono text-xs py-1.5">{b.batelada}</TableCell>
                            <TableCell className="font-mono text-xs py-1.5 font-bold text-foreground">{b.saveTime}</TableCell>
                            <TableCell className="font-mono text-xs py-1.5">{b.gapMin > 0 ? `${b.gapMin} min` : "Início Turno"}</TableCell>
                            <TableCell className="font-mono text-xs py-1.5 text-muted-foreground">56 min (50+6)</TableCell>
                            <TableCell className={`font-mono text-xs py-1.5 font-bold ${b.paradaMin > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                              {b.paradaMin > 0 ? `${b.paradaMin} min` : "0 min"}
                            </TableCell>
                            <TableCell className="text-xs py-1.5 text-muted-foreground">{b.status}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Demonstração Matemática Passo a Passo */}
                <div className="p-4 rounded-xl bg-card border border-border/60 space-y-3">
                  <span className="font-bold text-sm text-foreground block">
                    {isEn ? "Mathematical Demonstration Step-by-Step:" : "Demonstração Matemática Passo a Passo dos 3 Pilares e OEE:"}
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-background/60 border border-border/40 space-y-1.5 font-mono">
                      <div className="font-bold text-sky-400">1. Disponibilidade (D):</div>
                      <div>Tempo Calendário = 558 min (T1) + 540 min (T2) = 1.098 min</div>
                      <div>Tempo Planejado = 1.098 min - 0 min (Programada) = 1.098 min</div>
                      <div>Tempo Produzido = 1.098 min - 19 min (Não Programada) = 1.079 min</div>
                      <div className="text-foreground font-bold">D = (1.079 / 1.098) × 100 = 98.27% ≈ 98.3%</div>
                    </div>

                    <div className="p-3 rounded-lg bg-background/60 border border-border/40 space-y-1.5 font-mono">
                      <div className="font-bold text-amber-400">2. Performance (P):</div>
                      <div>Tempo Teórico = 19 bateladas × 56 min = 1.064 minutos</div>
                      <div>Tempo Produzido Real = 1.079 minutos</div>
                      <div className="text-foreground font-bold">P = (1.064 / 1.079) × 100 = 98.61% ≈ 98.6%</div>
                    </div>

                    <div className="p-3 rounded-lg bg-background/60 border border-border/40 space-y-1.5 font-mono">
                      <div className="font-bold text-emerald-400">3. Qualidade (Q):</div>
                      <div>Total Testados na OP = 226 medidores</div>
                      <div>Total Aprovados de Primeira = 204 medidores</div>
                      <div className="text-foreground font-bold">Q = (204 / 226) × 100 = 90.27% ≈ 90.3%</div>
                    </div>

                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 space-y-1.5 font-mono">
                      <div className="font-bold text-primary">4. OEE Global Consolidado:</div>
                      <div>OEE = Disponibilidade × Performance × Qualidade</div>
                      <div>OEE = 0.9827 × 0.9861 × 0.9027</div>
                      <div className="text-primary font-black text-sm">OEE = 87.48% ≈ 87.5%</div>
                    </div>
                  </div>
                </div>

              </CardContent>
            </Card>

            {/* SEÇÃO 3: FORMULÁRIO E MANUAL PRÁTICO DE TODOS OS 17 INDICADORES */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {isEn ? "Complete KPI Catalog & Calculation Manual (17 Metrics)" : "Catálogo & Manual de Cálculo de Todos os 17 Indicadores Industriais"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {isEn 
                      ? "Formulas, business rules, input variables, and practical step-by-step examples for every metric." 
                      : "Fórmulas matemáticas exatas, regras metrológicas, variáveis computadas e exemplos práticos com números reais para cada indicador."}
                  </p>
                </div>

                {/* Filtro por Categoria de KPI */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "all", label: isEn ? "All (17)" : "Todos (17)" },
                    { id: "producao", label: isEn ? "Production (5)" : "Produção (5)" },
                    { id: "qualidade", label: isEn ? "Quality (4)" : "Qualidade (4)" },
                    { id: "processo", label: isEn ? "Process (4)" : "Processo (4)" },
                    { id: "manutencao", label: isEn ? "Maintenance (4)" : "Manutenção (4)" }
                  ].map((cat) => (
                    <Button
                      key={cat.id}
                      variant={kpiCategoryFilter === cat.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setKpiCategoryFilter(cat.id)}
                      className={`h-7 text-xs font-semibold rounded-md ${
                        kpiCategoryFilter === cat.id ? "shadow" : "bg-card/50 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {cat.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Lista dos Cards de Indicadores */}
              <div className="grid grid-cols-1 gap-4">
                {INSTRUCAO_TRABALHO_INDICADORES.indicadores
                  .filter((ind) => kpiCategoryFilter === "all" || ind.categoria === kpiCategoryFilter)
                  .map((ind) => (
                    <Card key={ind.id} className="border-border/70 bg-card/85 shadow-sm overflow-hidden hover:border-primary/40 transition-all">
                      <CardHeader className="p-4 pb-3 border-b border-border/40 bg-muted/10">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <Badge className="bg-primary/20 text-primary border-primary/30 font-mono font-bold text-xs">
                              {ind.sigla}
                            </Badge>
                            <CardTitle className="text-base font-bold text-foreground">
                              {isEn ? ind.titulo.en : ind.titulo.pt}
                            </CardTitle>
                            <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider">
                              {ind.categoria}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-xs">
                              <span className="text-muted-foreground">{isEn ? "Target: " : "Meta: "}</span>
                              <span className="font-bold text-emerald-400 font-mono">{ind.metaPadrao}</span>
                            </div>
                            <div className="text-xs">
                              <span className="text-muted-foreground">{isEn ? "Unit: " : "Unidade: "}</span>
                              <span className="font-mono text-foreground font-semibold">{ind.unidade}</span>
                            </div>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="p-4 space-y-4">
                        
                        {/* Bloco da Fórmula Matemática */}
                        <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                            {isEn ? "Formula:" : "Fórmula de Cálculo:"}
                          </span>
                          <span className="font-mono font-extrabold text-sm text-primary">
                            {ind.formula}
                          </span>
                        </div>

                        {/* Descrição da Regra Metrológica */}
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {isEn ? ind.descricaoRegra.en : ind.descricaoRegra.pt}
                        </p>

                        {/* Variáveis e Exemplo Prático */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                          
                          {/* Variáveis */}
                          <div className="space-y-1.5 p-3 rounded-lg bg-background/60 border border-border/50 text-xs">
                            <span className="font-bold text-foreground block text-[11px] uppercase tracking-wider">
                              {isEn ? "Input Variables:" : "Variáveis Computadas:"}
                            </span>
                            <ul className="space-y-1">
                              {ind.variaveisUtilizadas.map((v, i) => (
                                <li key={i} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                                  <span className="font-mono font-semibold text-primary shrink-0">• {v.nome}:</span>
                                  <span>{isEn ? v.significado.en : v.significado.pt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Exemplo Prático */}
                          <div className="space-y-2 p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs">
                            <span className="font-bold text-primary block text-[11px] uppercase tracking-wider">
                              {isEn ? "Practical Step-by-Step Example:" : "Exemplo Prático com Números Reais:"}
                            </span>
                            <p className="text-[11px] text-muted-foreground italic">
                              {isEn ? ind.exemploPratico.cenario.en : ind.exemploPratico.cenario.pt}
                            </p>
                            <div className="font-mono text-[11px] space-y-0.5 text-foreground bg-slate-950/80 p-2 rounded border border-slate-800">
                              {ind.exemploPratico.calculoPassoAPasso.map((p, idx) => (
                                <div key={idx}>{p}</div>
                              ))}
                            </div>
                            <div className="font-bold text-xs text-primary pt-0.5">
                              {ind.exemploPratico.resultado}
                            </div>
                          </div>

                        </div>

                      </CardContent>
                    </Card>
                  ))}
              </div>
            </div>

          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
