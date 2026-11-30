import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { UIMessage, ChatStatus } from "ai";
import {
  ArrowUp,
  ArrowRight,
  Paperclip,
  Mic,
  Telescope,
  ChevronDown,
  Copy,
  Download,
  ShieldCheck,
  Plus,
  UserRound,
  LockKeyhole,
  Check,
  FileText,
  X,
  Bot,
  Presentation,
  Palette,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { CHAT_MODELS, FREE_CHAT_MODEL } from "@/lib/chat-models";
import { getAvailableChatModels } from "@/lib/ai-config.functions";
import { downloadWordDocument } from "@/lib/word-export";
import { extractSlides, type SlideDraft } from "@/lib/powerpoint-export";
import { SlideExportDialog } from "./slide-export-dialog";
import { CreativeWorkspace } from "./creative-workspace";
import { ProjectWorkspace } from "./project-workspace";
import { parseVisualDraft,type VisualDraft } from "@/lib/creative-visual";
import { parseProjectPlan,type Project } from "@/lib/project-plan";
import type { PptThemeId } from "@/lib/agent-templates";
import { AgentTemplateGallery } from "./agent-template-gallery";
import { AGENT_STAGES, type AgentStage } from "@/lib/research-agent";
import { AGENT_MODES, AGENTS, resolveAgent, taskMessage, type AgentMode, type Specialist } from "@/lib/agent-orchestrator";
import { DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES, documentMime, validChatDocument, documentMessage, type ChatDocument } from "@/lib/chat-documents";
import { stagePrompt, takePrompt, clearStagedPrompt } from "@/lib/pending-chat";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputHeader,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  ConversationDownload,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageAction,
} from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { useAccount } from "./account-context";
import { AccountDialog } from "./account-dialog";
import { IconButton } from "./app-shell";
import { ModuleGrid } from "./module-grid";
import { createConversation, loadConversation, getFreeUsage } from "@/lib/chat.functions";
import { FreeSessionMeter } from "./free-session-meter";
import { creditState, CREDIT_EXHAUSTED_MESSAGE, CREDIT_UNAVAILABLE_MESSAGE } from "@/lib/free-usage";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
const logo={url:"/favicon.png"}; // Local fallback until the original mascot PNG is exported.
export function ChatWorkspace({ id, initialMode = "auto" }: { id?: string; initialMode?: AgentMode }) {
  const { user } = useAccount();
  return <ChatWorkspaceView key={`${user?.id ?? "guest"}:${id ?? "new"}:${initialMode}`} id={id} initialMode={initialMode} />;
}
function ChatWorkspaceView({ id, initialMode }: { id?: string; initialMode: AgentMode }) {
  const { user, account } = useAccount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createConversation);
  const load = useServerFn(loadConversation);
  const loadUsage = useServerFn(getFreeUsage);
  const loadModels=useServerFn(getAvailableChatModels);
  const modelQuery=useQuery({queryKey:["available-ai-models",user?.id],queryFn:()=>loadModels(),enabled:!!user,retry:1,refetchOnWindowFocus:true,refetchInterval:60000});
  const [selectedModel,setSelectedModel]=useState<string>(FREE_CHAT_MODEL);
  const modelOptions=modelQuery.data??[{id:FREE_CHAT_MODEL,label:"GPT-4o",tier:"Free" as const,available:false}];
  const selectedLabel=modelOptions.find(m=>m.id===selectedModel)?.label??selectedModel;
  const lockedCatalog=CHAT_MODELS.filter(m=>m.tier==="Premium").map(m=>({...m,available:false}));

  const { data: usage, isError: usageError, isFetching: usageChecking, refetch: retryUsage } = useQuery({
    queryKey: ["free-usage", user?.id], queryFn: () => loadUsage(), enabled: !!user, refetchInterval: 30_000, retry: 1,
  });
  const credits = creditState(!!user,usage,usageError);
  const creditBlocked = credits === "loading" || credits === "unavailable" || credits === "exhausted";
  const lastCreditState = useRef(credits);
  useEffect(() => {
    if (credits === "exhausted" && (lastCreditState.current === "available" || lastCreditState.current === "low")) toast.error("Kredit Anda habis", { id: "kendai-credits-exhausted", description: CREDIT_EXHAUSTED_MESSAGE });
    lastCreditState.current = credits;
  }, [credits]);
  const [auth, setAuth] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [agentMode, setAgentMode] = useState<AgentMode>(initialMode);
  const [pptTheme, setPptTheme] = useState<PptThemeId>("kendai");
  const [visualDraft,setVisualDraft]=useState<VisualDraft|null>(null);
  const [projectDraft,setProjectDraft]=useState<Project|null>(null);
  const [exportSlides, setExportSlides] = useState<{slides:SlideDraft[];userTask:string} | null>(null);
  const [activeAgent, setActiveAgent] = useState<Specialist | null>(null);
  const [agentPlan, setAgentPlan] = useState<string[]>([]);
  const [planFallback, setPlanFallback] = useState(false);
  const suggestedAgent = resolveAgent(agentMode, prompt);
  const [agentTopic, setAgentTopic] = useState("");
  const [agentStage, setAgentStage] = useState<AgentStage | null>(null);
  const [agentCount, setAgentCount] = useState<number | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [error, setError] = useState("");
  const [document, setDocument] = useState<ChatDocument>();
  const [documentBusy, setDocumentBusy] = useState(false);
  const [attachmentNotice, setAttachmentNotice] = useState(false);
  const documentInput = useRef<HTMLInputElement>(null);
  const fileGeneration = useRef(0);
  const working = status === "submitted" || status === "streaming";
  useEffect(() => () => { fileGeneration.current++; }, []);
  async function chooseDocument(file?: File) {
    if (!file || working || documentBusy) return;
    if (!user) { setAuth(true); return; }
    if (!documentMime(file.name) || !file.size || file.size > MAX_DOCUMENT_BYTES) {
      toast.error("Pilih PDF, DOCX, TXT, MD, atau CSV berukuran maksimal 2 MB.");
      return;
    }
    const generation = ++fileGeneration.current;
    setDocumentBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let raw = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) {
        raw += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      }
      const candidate = { filename: file.name, base64: btoa(raw) };
      if (!validChatDocument(candidate)) throw new Error("Format tidak valid");
      if (generation === fileGeneration.current) setDocument(candidate);
    } catch {
      if (generation === fileGeneration.current) toast.error("Lampiran tidak dapat dibaca atau format tidak valid.");
    } finally {
      if (generation === fileGeneration.current) setDocumentBusy(false);
    }
  }
  const textarea = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const started = useRef(false);
  const { data: conversation, error: loadError } = useQuery({
    queryKey: ["conversation", id, user?.id],
    queryFn: () => load({ data: { id: id ?? "" } }),
    enabled: !!id && !!user,
    retry: false,
  });
  useEffect(() => {
    if (conversation)
      setMessages(
        conversation.messages.map((m) => ({
          id: m.id,
          role: m.role === "user" ? "user" : "assistant",
          parts: [{ type: "text", text: m.content }],
        })),
      );
  }, [conversation]);
  useEffect(() => {
    textarea.current?.focus();
    return () => abort.current?.abort();
  }, []);
  async function send(text: string, conversationId?: string, attached?: ChatDocument, topic?: string, mode: AgentMode = "chat", model: string = FREE_CHAT_MODEL) {
    if (!text.trim() || status === "streaming" || status === "submitted") return;
    if (!user) {
      setAuth(true);
      return;
    }
    setError("");
    setAgentStage(null);
    setAgentCount(null);
    setActiveAgent(null);
    setAgentPlan([]);
    setPlanFallback(false);
    setStatus("submitted");
    const userMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: documentMessage(taskMessage(text, mode, topic), attached) }],
    };
    const assistantId = crypto.randomUUID();
    setMessages((previous) => [...previous, userMessage]);
    setPrompt("");
    textarea.current?.focus();
    const control = new AbortController();
    abort.current = control;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Silakan masuk kembali.");
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ prompt: text, model, agentMode: mode, ...(conversationId ? { conversationId } : {}), ...(attached ? { document: attached } : {}), ...(topic ? { agentTopic: topic } : {}) }),
        signal: control.signal,
      });
      void queryClient.invalidateQueries({ queryKey: ["free-usage", user.id] });
      if (!response.ok) {
        setMessages(previous => previous.filter(m => m.id !== userMessage.id));
        const body = await response.json();
        if (body.code === "CREDITS_EXHAUSTED") toast.error("Kredit Anda habis", { id: "kendai-credits-exhausted", description: CREDIT_EXHAUSTED_MESSAGE });
        else if (body.code === "CREDITS_UNAVAILABLE") toast.error("Saldo kredit tidak tersedia", { description: CREDIT_UNAVAILABLE_MESSAGE });
        throw new Error(typeof body.error === "string" ? body.error : "AI belum tersedia.");
      }
      if (!response.body) throw new Error("Respons tidak tersedia.");
      setMessages((previous) => [
        ...previous,
        { id: assistantId, role: "assistant", parts: [{ type: "text", text: "" }] },
      ]);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let end = buffer.indexOf("\n\n");
        while (end !== -1) {
          const frame = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          for (const line of frame.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const event = JSON.parse(line.slice(6));
            if (event.type === "agent" && AGENT_STAGES.some(stage => stage.id === event.stage)) {
              setAgentStage(event.stage as AgentStage);
              if (typeof event.count === "number") setAgentCount(event.count);
              if (typeof event.specialist === "string" && Object.prototype.hasOwnProperty.call(AGENTS, event.specialist)) setActiveAgent(event.specialist as Specialist);
              if (Array.isArray(event.plan)) { setAgentPlan(event.plan.filter((step: unknown): step is string => typeof step === "string").slice(0,5)); setPlanFallback(event.fallback === true); }
            }
            if (event.type === "delta") {
              setStatus("streaming");
              setMessages((previous) =>
                previous.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        parts: [
                          {
                            type: "text",
                            text:
                              m.parts
                                .filter((p) => p.type === "text")
                                .map((p) => p.text)
                                .join("") + event.text,
                          },
                        ],
                      }
                    : m,
                ),
              );
            }
            if (event.type === "error") throw new Error(event.message);
            if (event.type === "done") finished = true;
          }
          end = buffer.indexOf("\n\n");
        }
      }
      if (!finished) throw new Error("Respons terputus. Hasil ini belum lengkap.");
      setDocument(undefined);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (e) {
      if (!control.signal.aborted) {
        setError(e instanceof Error ? e.message : "Permintaan belum berhasil.");
        setPrompt(text);
        if (attached) setDocument(attached);
      }
    } finally {
      void queryClient.invalidateQueries({ queryKey: ["free-usage", user.id] });
      setStatus("ready");
      textarea.current?.focus();
      abort.current = null;
    }
  }
  useEffect(() => {
    if (!id || !user || started.current || !conversation) return;
    const pending = takePrompt(user.id, id);
    if (pending) {
      started.current = true;
      setDocument(pending.document);
      setAgentMode(pending.agentMode ?? (pending.agentTopic ? "research" : "chat"));
      setAgentTopic(pending.agentTopic ?? "");
      setPptTheme(pending.pptTheme ?? "kendai");
      setSelectedModel(pending.model??FREE_CHAT_MODEL);
      void send(pending.text, id, pending.document, pending.agentTopic, pending.agentMode ?? (pending.agentTopic ? "research" : "chat"),pending.model??FREE_CHAT_MODEL);
    }
  }, [id, user, conversation]);
  useEffect(() => {
    if (!user) {
      setMessages([]);
      setDocument(undefined);
      clearStagedPrompt();
      abort.current?.abort();
    }
  }, [user]);
  async function submit(text: string) {
    if (working || documentBusy || !text.trim()) return;
    if (!user) {
      setAuth(true);
      return;
    }
    if(modelQuery.isError||modelQuery.isPending||!modelOptions.some(m=>m.id===selectedModel&&m.available)){setError("Model belum tersedia. Perbarui daftar model atau pilih model Free yang aktif.");void modelQuery.refetch();return;}
    if (creditBlocked) {
      const message = credits === "exhausted" ? CREDIT_EXHAUSTED_MESSAGE : credits === "loading" ? "Saldo kredit sedang diperiksa." : CREDIT_UNAVAILABLE_MESSAGE;
      setError(message);
      return;
    }
    const agent = resolveAgent(agentMode, text);
    const topic = agent === "research" ? agentTopic.trim() : undefined;
    if (agent === "research" && (!topic || topic.length < 3)) { setError("Isi topik pencarian publik Agent (minimal 3 karakter)."); return; }
    if (id) {
      await send(text, id, document, topic, agentMode,selectedModel);
      return;
    }
    try {
      setStatus("submitted");
      const created = await create({ data: { prompt: text } });
      stagePrompt(user.id, created.id, text, document, topic, agentMode, pptTheme,selectedModel);
      await navigate({ to: "/chat/$id", params: { id: created.id } });
    } catch {
      setStatus("ready");
      clearStagedPrompt();
      toast.error("Percakapan belum berhasil dibuat.");
    }
  }
  const active = !!id;
  const galleryAgent = agentMode === "chat" ? "chat" : agentMode === "auto" ? (prompt.trim() ? suggestedAgent : activeAgent) : suggestedAgent;
  const name = account?.profile.full_name?.split(" ")[0];
  return (
    <main className="workspace">
      {active ? (
        <>
          <div className="section-heading">
            <div>
              <h2>{conversation?.title ?? "Percakapan KendAI"}</h2>
              <p>AI Chat · Akademik</p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/">
                <Plus className="size-3" />
                Baru
              </Link>
            </Button>
          </div>
          {loadError && (
            <p role="alert" className="text-sm text-destructive">
              Percakapan tidak ditemukan atau tidak dapat diakses.
            </p>
          )}
          {!user && <Button onClick={() => setAuth(true)}>Masuk untuk membuka percakapan</Button>}
          <Conversation className="chat-thread">
            <ConversationContent>
              {messages.map((m,messageIndex) => (
                <Message key={m.id} from={m.role}>
                  <div className="chat-sender flex items-center gap-2">
                    {m.role === "assistant" ? (
                      <img src={logo.url} alt="" className="size-7 object-contain" />
                    ) : (
                      <UserRound className="size-4" />
                    )}
                    {m.role === "assistant" ? "KendAI" : "Anda"}
                  </div>
                  <MessageContent className="chat-body">
                    {m.parts.map((part, index) =>
                      part.type === "text" ? (
                        <MessageResponse
                          key={index}
                          isAnimating={status === "streaming" && m.role === "assistant"}
                        >
                          {part.text}
                        </MessageResponse>
                      ) : null,
                    )}
                  </MessageContent>
                  {m.role === "assistant" && status === "ready" && m.parts.some(p => p.type === "text" && p.text.trim()) && (
                    <div className="flex items-center gap-1">
                    <MessageAction
                      tooltip="Salin jawaban"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(
                            m.parts
                              .filter((p) => p.type === "text")
                              .map((p) => p.text)
                              .join(""),
                          )
                          .then(() => toast.success("Jawaban disalin."));
                      }}
                    >
                      <Copy className="size-3" />
                    </MessageAction>
                    <MessageAction tooltip="Unduh draf Word (.docx)" onClick={() => {
                      try { downloadWordDocument(m.parts.filter(p => p.type === "text").map(p => p.text).join("")); }
                      catch { toast.error("Dokumen belum dapat dibuat."); }
                    }}><FileText className="size-3" /></MessageAction>
                    {parseVisualDraft(m.parts.filter(p=>p.type==="text").map(p=>p.text).join(""))&&<MessageAction tooltip="Buka editor visual" onClick={()=>setVisualDraft(parseVisualDraft(m.parts.filter(p=>p.type==="text").map(p=>p.text).join("")))}><Palette className="size-3"/></MessageAction>}
                    {parseProjectPlan(m.parts.filter(p=>p.type==="text").map(p=>p.text).join(""))&&<MessageAction tooltip="Buka perencana proyek" onClick={()=>setProjectDraft(parseProjectPlan(m.parts.filter(p=>p.type==="text").map(p=>p.text).join("")))}><CalendarDays className="size-3"/></MessageAction>}
                    {extractSlides(m.parts.filter(p => p.type === "text").map(p => p.text).join("")).length > 0 && <MessageAction tooltip="Unduh presentasi PowerPoint (.pptx)" onClick={() => {
                      const task = messages.slice(0,messageIndex).reverse().find(previous=>previous.role==="user");
                      setExportSlides({slides:extractSlides(m.parts.filter(p => p.type === "text").map(p => p.text).join("")),userTask:task?.parts.filter(p=>p.type==="text").map(p=>p.text).join("")??""});
                    }}><Presentation className="size-3" /></MessageAction>}
                    </div>
                  )}
                </Message>
              ))}
              {status === "submitted" && <Shimmer>Menyiapkan jawaban akademik…</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton />
            {messages.length > 0 && status === "ready" && (
              <ConversationDownload
                messages={messages}
                filename="kendai-percakapan.md"
                aria-label="Unduh percakapan"
              />
            )}
          </Conversation>
        </>
      ) : (
        <>
          <section className="welcome">
            <div className="mascot-scene">
              <span className="mascot-orbit" />
              <img src={logo.url} alt="KendAI" />
            </div>
            <span className="welcome-eyebrow">
              <span className="status-dot" />
              <span className="welcome-typewriter">
                <span className="sr-only">Your Academic Intelligence Partner</span>
                <span className="welcome-typewriter-text" aria-hidden="true">
                  {Array.from("Your Academic Intelligence Partner").map((char, i) => (
                    <span className="welcome-typewriter-char" key={i}>{char}</span>
                  ))}
                </span>
              </span>
            </span>
            <h1>
              Selamat datang{name ? `, ${name}` : " di"}{" "}
              <span className="brand-gradient">{name ? "KendAI" : "KendAI"}</span>
              <span className="text-primary">.</span>
            </h1>
            <p>
              Apa yang ingin Anda teliti, pelajari, atau ciptakan hari ini?
              <br />
              <span className="text-muted-foreground">
                Satu ruang untuk ide, riset, dan karya terbaik Anda.
              </span>
            </p>
          </section>
        </>
      )}
      {user && <FreeSessionMeter usage={usage} unavailable={usageError} checking={usageChecking} onRetry={()=>{setError("");void retryUsage();}} />}
      <input ref={documentInput} type="file" accept={DOCUMENT_ACCEPT} className="hidden" aria-label="Pilih dokumen akademik" onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; void chooseDocument(file); }} />
      {agentStage && <div className="kendai-agent-progress" role="status"><Bot className="size-4 text-primary shrink-0" /><div><strong>{activeAgent ? AGENTS[activeAgent].label : "KendAI Agent"} · {AGENT_STAGES.find(stage => stage.id === agentStage)?.label}</strong>{agentCount !== null && <span> · {agentCount} metadata ditemukan</span>}{!working && agentStage !== "complete" && <span> · belum selesai</span>}{agentPlan.length > 0 && <details className="mt-2"><summary className="cursor-pointer">{planFallback ? "Rencana template" : "Rencana tugas"}</summary><ol className="list-decimal pl-4 space-y-1 mt-1">{agentPlan.map((step,i)=><li key={i}>{step}</li>)}</ol></details>}</div></div>}
      <PromptInput className="kendai-composer" onSubmit={({ text }) => submit(text)}>
        {suggestedAgent === "research" && <PromptInputHeader className="kendai-agent-panel"><label className="field w-full">Topik pencarian publik<input aria-label="Topik pencarian publik Agent" maxLength={180} placeholder="Misalnya: AI dalam pendidikan hukum" value={agentTopic} disabled={working} onChange={e => setAgentTopic(e.target.value)} /></label><p className="text-[10px] text-muted-foreground">Topik ini dikirim ke penyedia AI yang dikonfigurasi KendAI dan kata kunci hasil perencanaan dikirim ke Crossref. Jangan masukkan informasi rahasia. Maksimal dua pencarian per tugas.</p></PromptInputHeader>}
        {document && <PromptInputHeader className="kendai-attachment-header">
          <div className="kendai-attachment-chip"><FileText className="size-4 shrink-0 text-primary" /><span className="min-w-0 truncate">{document.filename}</span><Button type="button" size="icon-xs" variant="ghost" aria-label="Hapus lampiran" disabled={working} onClick={() => setDocument(undefined)}><X className="size-3" /></Button></div>
          <span className="text-[10px] text-muted-foreground">Lampiran hanya untuk pesan ini.</span>
          {!working && <div className="flex flex-wrap gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setPrompt("Ringkas dokumen terlampir. Sebutkan temuan utama, batasan, dan bagian yang tidak dapat dibaca.")}>Ringkas</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPrompt("Analisis tujuan, metode, hasil, dan keterbatasan dokumen terlampir. Jangan mengarang informasi yang tidak tersedia.")}>Analisis akademik</Button>
          </div>}
        </PromptInputHeader>}
        <PromptInputTextarea
          ref={textarea}
          aria-label="Pesan untuk KendAI"
          placeholder={
            active
              ? "Lanjutkan percakapan Anda…"
              : "Tanyakan apa saja, atau mulai dari ide penelitian Anda…"
          }
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          maxLength={12000}
        />
        <PromptInputFooter className="composer-bottom">
          <div className="composer-tools">
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Lampirkan dokumen" title="Lampirkan PDF, DOCX, atau teks" disabled={working || documentBusy} onClick={() => user ? setAttachmentNotice(true) : setAuth(true)}>
              <Paperclip className="size-4 text-muted-foreground" />
            </Button>
            <IconButton
              label="Input suara — segera hadir"
              onClick={() => toast.info("Input suara belum diaktifkan.")}
            >
              <Mic className="size-4 text-muted-foreground" />
            </IconButton>
            <span className="h-4 w-px bg-border mx-1" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="composer-model-trigger" aria-label="Pilih mode AI" disabled={working || documentBusy}>
                  {agentMode === "auto" ? "Auto Agent" : agentMode === "chat" ? "AI Chat" : AGENTS[agentMode].label}
                  <ChevronDown className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="bottom" sideOffset={8} avoidCollisions={false} className="min-w-44 max-h-[min(320px,45vh)] overflow-y-auto">
                <DropdownMenuLabel className="text-[11px]">Pilih mode AI</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {AGENT_MODES.map(mode => (
                  <DropdownMenuItem key={mode} className="gap-2 text-[11px]" onSelect={() => setAgentMode(mode)}>
                    <span className="size-3 shrink-0">{agentMode === mode && <Check className="size-3 text-primary" />}</span>
                    <span className="flex-1">{mode === "auto" ? "Auto Agent" : mode === "chat" ? "AI Chat" : mode === "slides" ? "Slides Agent · PPTX" : AGENTS[mode].label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="desktop-only text-[10px] text-muted-foreground"
              disabled={working || documentBusy}
              onClick={() => void navigate({ to: "/modules/$module", params: { module: "research" } })}
            >
              <Telescope className="size-3" />
              Deep Research
            </Button>
          </div>
          <div className="flex gap-3 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="composer-model-trigger" aria-label="Pilih model AI" disabled={status === "streaming" || status === "submitted"}>
                  <span className="max-w-32 truncate">{selectedLabel}</span> <span className="model-free-label">Free</span><ChevronDown className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="bottom" sideOffset={8} avoidCollisions={false} className="composer-model-menu min-w-52 max-h-[min(320px,45vh)] overflow-y-auto">
                <DropdownMenuLabel className="text-[11px]">Pilih model AI</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {[...modelOptions,...lockedCatalog].map((model) => (
                  <DropdownMenuItem key={model.id} disabled={!model.available} onSelect={()=>setSelectedModel(model.id)} className="gap-2 text-[11px]">
                    {model.available ? <Check className={"size-3 "+(selectedModel===model.id?"text-primary":"opacity-0")} /> : <LockKeyhole className="size-3" />}
                    <span className="flex-1">{model.label}</span>
                    <span className={model.tier === "Free" ? "model-free-label" : "text-[10px] text-muted-foreground"}>{model.tier}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {user&&<DropdownMenuItem onSelect={()=>void modelQuery.refetch()}>Muat ulang model</DropdownMenuItem>}
                <DropdownMenuLabel className="text-[10px] font-normal text-muted-foreground">Model Premium memerlukan langganan aktif.<br />Aktivasi langganan belum tersedia.</DropdownMenuLabel>
              </DropdownMenuContent>
            </DropdownMenu>
            <PromptInputSubmit
              status={status}
              aria-label={
                status === "submitted" || status === "streaming"
                  ? "Hentikan jawaban"
                  : "Kirim pesan"
              }
              disabled={documentBusy || ((!prompt.trim() || creditBlocked || (suggestedAgent === "research" && agentTopic.trim().length < 3)) && status === "ready")}
              onStop={() => abort.current?.abort()}
            >
              {status === "streaming" || status === "submitted" ? undefined : (
                <ArrowUp className="size-4" />
              )}
            </PromptInputSubmit>
          </div>
        </PromptInputFooter>
      </PromptInput>
      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}
      <p className="composer-note">
        KendAI dapat membuat kesalahan. Selalu tinjau informasi dan referensi akademik.
      </p>
      {galleryAgent && <AgentTemplateGallery agent={galleryAgent} theme={pptTheme} onTheme={setPptTheme} disabled={working || documentBusy} onStarter={starter => { setPrompt(previous => previous.trim() ? (previous + "\n\n" + starter).slice(0,12000) : starter); textarea.current?.focus(); }} />}
      {!active && (
        <>
          <div className="prompt-chips">
            {[
              {
                label: "Temukan ide penelitian",
                text: "Bantu saya menemukan ide penelitian untuk bidang hukum.",
              },
              {
                label: "Susun kerangka artikel",
                text: "Bantu saya menyusun kerangka artikel ilmiah.",
              },
              {
                label: "Rancang materi kuliah",
                text: "Bantu saya merancang materi kuliah pengantar hukum.",
              },
            ].map((c) => (
              <Button
                key={c.label}
                variant="outline"
                className="prompt-chip"
                onClick={() => {
                  setPrompt(c.text);
                  textarea.current?.focus();
                }}
              >
                {c.label}
                <ArrowUp className="size-3 rotate-45" />
              </Button>
            ))}
          </div>
          <section>
            <div className="section-heading">
              <div>
                <h2>Jelajahi AI Agent KendAI</h2>
                <p>Tim agent spesialis untuk setiap langkah perjalanan akademik Anda.</p>
              </div>
              <Button asChild variant="link" className="text-[11px] px-0">
                <Link to="/modules">
                  Semua agent
                  <ArrowRight className="size-3" />
                </Link>
              </Button>
            </div>
            <ModuleGrid />
          </section>
        </>
      )}
      <footer className="workspace-footer">
        <span>Research Smarter. Create Better. Teach Beyond.</span>
        <span className="flex gap-1.5 items-center">
          <ShieldCheck className="size-3" />
          Integritas akademik, selalu.
        </span>
      </footer>
      <Dialog open={attachmentNotice} onOpenChange={setAttachmentNotice}>
        <DialogContent>
          <DialogTitle>Lampirkan dokumen akademik</DialogTitle>
          <DialogDescription>PDF, DOCX, TXT, MD, atau CSV · satu file maksimal 2 MB. Saat Anda mengirim pesan, isi file diteruskan ke penyedia AI yang dikonfigurasi KendAI untuk analisis. KendAI menyimpan nama lampiran dan percakapan, bukan file aslinya. Jangan unggah data rahasia tanpa izin.</DialogDescription>
          <Button type="button" onClick={() => { setAttachmentNotice(false); documentInput.current?.click(); }}>Setuju dan pilih dokumen</Button>
        </DialogContent>
      </Dialog>
      {visualDraft&&<Dialog open onOpenChange={open=>{if(!open)setVisualDraft(null);}}><DialogContent className="w-[min(95vw,960px)] sm:max-w-[960px] max-h-[90vh] overflow-y-auto"><DialogTitle>Editor visual KendAI</DialogTitle><DialogDescription>Sunting dan ekspor desain dari draf AI. Perubahan tidak tersimpan ke chat.</DialogDescription><CreativeWorkspace initial={visualDraft}/></DialogContent></Dialog>}
      {projectDraft&&<Dialog open onOpenChange={open=>{if(!open)setProjectDraft(null);}}><DialogContent className="w-[min(95vw,800px)] sm:max-w-[800px] max-h-[90vh] overflow-y-auto"><DialogTitle>Perencana proyek KendAI</DialogTitle><DialogDescription>Tinjau jadwal usulan dan simpan proyek sebelum menutup editor.</DialogDescription><ProjectWorkspace initial={projectDraft}/></DialogContent></Dialog>}
      {exportSlides && <SlideExportDialog slides={exportSlides.slides} userTask={exportSlides.userTask} theme={pptTheme} onClose={()=>setExportSlides(null)} />}
      <AccountDialog open={auth} onOpenChange={setAuth} />
    </main>
  );
}
