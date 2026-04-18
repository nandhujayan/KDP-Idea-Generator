import { useState, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, ChevronLeft, RefreshCw, ChevronRight, Check, Download,
  Lightbulb, FileText, BookMarked, Tag, Image, List, Share2,
} from "lucide-react";
import {
  useGetProject,
  useUpdateProject,
  useGenerateOutlines,
  useGenerateStory,
  useGenerateMetadata,
  useGenerateCoverConcepts,
  useGenerateChapters,
  useExportProject,
  getGetProjectQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const STEPS = [
  { key: "idea", label: "Idea", icon: Lightbulb },
  { key: "outlines", label: "Outlines", icon: BookOpen },
  { key: "story", label: "Story", icon: FileText },
  { key: "metadata", label: "Metadata", icon: Tag },
  { key: "cover", label: "Cover", icon: Image },
  { key: "chapters", label: "Chapters", icon: List },
  { key: "export", label: "Export", icon: Share2 },
];

const STEP_ORDER = STEPS.map((s) => s.key);

interface OutlineOption {
  id: string;
  title: string;
  summary: string;
  genre: string;
  tone: string;
  mainCharacter: string;
  conflict: string;
}

interface Chapter {
  number: number;
  title: string;
  summary: string;
  keyEvents: string[];
  wordCountTarget: number;
}

interface CoverConcept {
  id: string;
  style: string;
  description: string;
  imagePrompt: string;
  colorPalette: string;
  typography: string;
}

function LoadingBook({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-4">
      <motion.div
        animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
        transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
      >
        <BookOpen className="h-12 w-12 text-primary" />
      </motion.div>
      <div className="text-center">
        <p className="text-muted-foreground font-medium">{label}</p>
        <div className="flex gap-1 justify-center mt-3">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full bg-primary"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.3 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [outlines, setOutlines] = useState<OutlineOption[]>([]);
  const [selectedOutline, setSelectedOutline] = useState<OutlineOption | null>(null);
  const [story, setStory] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [titleOptions, setTitleOptions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [coverConcepts, setCoverConcepts] = useState<CoverConcept[]>([]);
  const [selectedCover, setSelectedCover] = useState<CoverConcept | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [exportContent, setExportContent] = useState("");
  const [exportFilename, setExportFilename] = useState("");

  const { data: project, isLoading } = useGetProject(projectId, {
    query: {
      enabled: !!projectId,
      queryKey: getGetProjectQueryKey(projectId),
      onSuccess: (data: {
        step: string;
        outlines?: string | null;
        selectedOutline?: string | null;
        story?: string | null;
        title?: string | null;
        subtitle?: string | null;
        keywords?: string | null;
        description?: string | null;
        chapters?: string | null;
      }) => {
        if (!currentStep) setCurrentStep(data.step);
        if (data.outlines && outlines.length === 0) {
          try { setOutlines(JSON.parse(data.outlines)); } catch {}
        }
        if (data.selectedOutline && !selectedOutline) {
          try { setSelectedOutline(JSON.parse(data.selectedOutline)); } catch {
            setSelectedOutline({ id: "saved", title: "Saved outline", summary: data.selectedOutline, genre: "", tone: "", mainCharacter: "", conflict: "" });
          }
        }
        if (data.story && !story) setStory(data.story);
        if (data.title && !selectedTitle) setSelectedTitle(data.title);
        if (data.subtitle && !subtitle) setSubtitle(data.subtitle);
        if (data.keywords && keywords.length === 0) setKeywords(data.keywords.split(",").map((k: string) => k.trim()).filter(Boolean));
        if (data.description && !description) setDescription(data.description);
        if (data.chapters && chapters.length === 0) {
          try { setChapters(JSON.parse(data.chapters)); } catch {}
        }
      },
    },
  });

  const updateProject = useUpdateProject();
  const generateOutlines = useGenerateOutlines();
  const generateStory = useGenerateStory();
  const generateMetadata = useGenerateMetadata();
  const generateCoverConcepts = useGenerateCoverConcepts();
  const generateChapters = useGenerateChapters();
  const exportQuery = useExportProject(projectId, { format: "markdown" }, {
    query: {
      enabled: false,
      queryKey: [`export-${projectId}`],
      onSuccess: (data: { content: string; filename: string }) => {
        setExportContent(data.content);
        setExportFilename(data.filename);
      },
    },
  });

  const invalidateProject = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
  }, [queryClient, projectId]);

  const goToStep = useCallback(async (step: string) => {
    setCurrentStep(step);
    await updateProject.mutateAsync({ id: projectId, data: { step } });
    invalidateProject();
  }, [projectId, updateProject, invalidateProject]);

  const activeStep = currentStep ?? project?.step ?? "idea";
  const stepIndex = STEP_ORDER.indexOf(activeStep);

  const canGoNext = stepIndex < STEP_ORDER.length - 1;
  const canGoPrev = stepIndex > 0;

  const handleGenerateOutlines = async () => {
    if (!project) return;
    try {
      const result = await generateOutlines.mutateAsync({
        data: { idea: project.idea, genre: project.genre ?? null, projectId },
      });
      setOutlines(result.outlines as OutlineOption[]);
      setCurrentStep("outlines");
      invalidateProject();
    } catch {
      toast({ title: "Failed to generate outlines", variant: "destructive" });
    }
  };

  const handleGenerateStory = async () => {
    if (!selectedOutline) { toast({ title: "Select an outline first", variant: "destructive" }); return; }
    try {
      const result = await generateStory.mutateAsync({
        data: { outline: JSON.stringify(selectedOutline), idea: project?.idea ?? "", projectId },
      });
      setStory(result.story);
      setWordCount(result.wordCount);
      setCurrentStep("story");
      invalidateProject();
    } catch {
      toast({ title: "Failed to generate story", variant: "destructive" });
    }
  };

  const handleGenerateMetadata = async () => {
    if (!project) return;
    try {
      const result = await generateMetadata.mutateAsync({
        data: {
          idea: project.idea,
          outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
          genre: project.genre ?? null,
          projectId,
        },
      });
      setTitleOptions(result.titles);
      setSelectedTitle(result.titles[0] ?? "");
      setSubtitle(result.subtitle);
      setKeywords(result.keywords);
      setDescription(result.description);
      setCurrentStep("metadata");
      invalidateProject();
    } catch {
      toast({ title: "Failed to generate metadata", variant: "destructive" });
    }
  };

  const handleGenerateCover = async () => {
    if (!project) return;
    try {
      const result = await generateCoverConcepts.mutateAsync({
        data: {
          title: selectedTitle || project.title || project.idea,
          genre: project.genre ?? null,
          outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
          projectId,
        },
      });
      setCoverConcepts(result.concepts as CoverConcept[]);
      setCurrentStep("cover");
      invalidateProject();
    } catch {
      toast({ title: "Failed to generate cover concepts", variant: "destructive" });
    }
  };

  const handleGenerateChapters = async () => {
    if (!project) return;
    try {
      const result = await generateChapters.mutateAsync({
        data: {
          outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
          idea: project.idea,
          chapterCount: 10,
          projectId,
        },
      });
      setChapters(result.chapters as Chapter[]);
      setCurrentStep("chapters");
      invalidateProject();
    } catch {
      toast({ title: "Failed to generate chapters", variant: "destructive" });
    }
  };

  const handleSaveMetadata = async () => {
    try {
      await updateProject.mutateAsync({
        id: projectId,
        data: {
          title: selectedTitle,
          subtitle,
          keywords: keywords.join(", "),
          description,
        },
      });
      invalidateProject();
      toast({ title: "Metadata saved" });
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    }
  };

  const handleSaveStory = async () => {
    try {
      await updateProject.mutateAsync({ id: projectId, data: { story } });
      invalidateProject();
      toast({ title: "Story saved" });
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    }
  };

  const handleApplyCover = async (concept: CoverConcept) => {
    setSelectedCover(concept);
    try {
      await updateProject.mutateAsync({
        id: projectId,
        data: { coverPrompt: concept.imagePrompt },
      });
      invalidateProject();
      toast({ title: `Cover concept "${concept.style}" applied` });
    } catch {
      toast({ title: "Failed to apply cover", variant: "destructive" });
    }
  };

  const handleExport = async () => {
    try {
      const result = await exportQuery.refetch();
      if (result.data) {
        setExportContent(result.data.content);
        setExportFilename(result.data.filename);
        await goToStep("export");
      }
    } catch {
      toast({ title: "Failed to export", variant: "destructive" });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFilename || "my-book.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return <LoadingBook label="Loading your project..." />;
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Project not found</p>
          <Button variant="outline" className="mt-4" onClick={() => setLocation("/")}>
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  const isGenerating =
    generateOutlines.isPending ||
    generateStory.isPending ||
    generateMetadata.isPending ||
    generateCoverConcepts.isPending ||
    generateChapters.isPending ||
    exportQuery.isFetching;

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-56 border-r border-border bg-sidebar flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/")}
            className="gap-2 text-sidebar-foreground hover:text-sidebar-primary w-full justify-start"
          >
            <ChevronLeft className="h-4 w-4" />
            All Projects
          </Button>
        </div>
        <div className="p-4 border-b border-border">
          <h2 className="font-serif font-semibold text-sidebar-foreground text-sm line-clamp-2">
            {project.title ?? "Untitled Book"}
          </h2>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{project.idea}</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {STEPS.map((step, idx) => {
            const isActive = activeStep === step.key;
            const isDone = STEP_ORDER.indexOf(step.key) < stepIndex;
            return (
              <button
                key={step.key}
                onClick={() => setCurrentStep(step.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 text-left ${
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                    : isDone
                    ? "text-sidebar-foreground hover:bg-sidebar-accent"
                    : "text-muted-foreground hover:bg-sidebar-accent"
                }`}
              >
                <div className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
                  isActive ? "border-sidebar-primary-foreground" : isDone ? "border-primary bg-primary" : "border-border"
                }`}>
                  {isDone ? (
                    <Check className="h-3 w-3 text-white" />
                  ) : (
                    <span className="text-[10px] font-bold">{idx + 1}</span>
                  )}
                </div>
                <step.icon className="h-4 w-4 flex-shrink-0" />
                {step.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-border">
          <div className="bg-muted rounded-lg h-1.5 mb-1">
            <motion.div
              className="bg-primary rounded-lg h-1.5"
              animate={{ width: `${Math.round((stepIndex / (STEP_ORDER.length - 1)) * 100)}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Step {stepIndex + 1} of {STEP_ORDER.length}
          </p>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-border px-8 py-4 flex items-center justify-between bg-card">
          <div>
            <h1 className="font-serif text-xl font-semibold text-foreground">
              {STEPS[stepIndex]?.label}
            </h1>
            {project.genre && (
              <Badge variant="outline" className="text-xs mt-0.5">{project.genre}</Badge>
            )}
          </div>
          <div className="flex gap-2">
            {canGoPrev && (
              <Button variant="outline" size="sm" onClick={() => setCurrentStep(STEP_ORDER[stepIndex - 1])} className="gap-1">
                <ChevronLeft className="h-3.5 w-3.5" /> Back
              </Button>
            )}
            {canGoNext && activeStep !== "export" && (
              <Button size="sm" onClick={() => goToStep(STEP_ORDER[stepIndex + 1])} className="gap-1">
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              {activeStep === "idea" && (
                <StepIdea
                  project={project}
                  onGenerate={handleGenerateOutlines}
                  isGenerating={generateOutlines.isPending}
                />
              )}
              {activeStep === "outlines" && (
                <StepOutlines
                  outlines={outlines}
                  selected={selectedOutline}
                  onSelect={setSelectedOutline}
                  onGenerate={handleGenerateOutlines}
                  onNext={() => goToStep("story")}
                  isGenerating={generateOutlines.isPending}
                  project={project}
                />
              )}
              {activeStep === "story" && (
                <StepStory
                  story={story}
                  wordCount={wordCount}
                  onStoryChange={setStory}
                  onGenerate={handleGenerateStory}
                  onSave={handleSaveStory}
                  isGenerating={generateStory.isPending}
                  selectedOutline={selectedOutline}
                />
              )}
              {activeStep === "metadata" && (
                <StepMetadata
                  titleOptions={titleOptions}
                  selectedTitle={selectedTitle}
                  subtitle={subtitle}
                  keywords={keywords}
                  description={description}
                  onTitleChange={setSelectedTitle}
                  onSubtitleChange={setSubtitle}
                  onDescriptionChange={setDescription}
                  onKeywordsChange={setKeywords}
                  onGenerate={handleGenerateMetadata}
                  onSave={handleSaveMetadata}
                  isGenerating={generateMetadata.isPending}
                />
              )}
              {activeStep === "cover" && (
                <StepCover
                  concepts={coverConcepts}
                  selected={selectedCover}
                  onSelect={handleApplyCover}
                  onGenerate={handleGenerateCover}
                  isGenerating={generateCoverConcepts.isPending}
                />
              )}
              {activeStep === "chapters" && (
                <StepChapters
                  chapters={chapters}
                  onGenerate={handleGenerateChapters}
                  isGenerating={generateChapters.isPending}
                />
              )}
              {activeStep === "export" && (
                <StepExport
                  content={exportContent}
                  filename={exportFilename}
                  onExport={handleExport}
                  onDownload={handleDownload}
                  isLoading={exportQuery.isFetching}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function StepIdea({ project, onGenerate, isGenerating }: {
  project: { idea: string; genre?: string | null };
  onGenerate: () => void;
  isGenerating: boolean;
}) {
  return (
    <div className="max-w-2xl">
      <div className="bg-card border border-card-border rounded-xl p-6 mb-6">
        <h2 className="font-serif text-lg font-semibold mb-3">Your Idea</h2>
        <p className="text-foreground text-base leading-relaxed">{project.idea}</p>
        {project.genre && (
          <Badge variant="secondary" className="mt-3">{project.genre}</Badge>
        )}
      </div>
      <p className="text-muted-foreground text-sm mb-6">
        Ready to generate story outlines? The AI will create 3 distinct direction options based on your idea.
      </p>
      <Button onClick={onGenerate} disabled={isGenerating} size="lg" className="gap-2">
        {isGenerating ? (
          <><motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}><RefreshCw className="h-4 w-4" /></motion.div> Generating Outlines...</>
        ) : (
          <><Lightbulb className="h-4 w-4" /> Generate Story Outlines</>
        )}
      </Button>
    </div>
  );
}

function StepOutlines({ outlines, selected, onSelect, onGenerate, onNext, isGenerating, project }: {
  outlines: OutlineOption[];
  selected: OutlineOption | null;
  onSelect: (o: OutlineOption) => void;
  onGenerate: () => void;
  onNext: () => void;
  isGenerating: boolean;
  project: { idea: string; genre?: string | null };
}) {
  if (isGenerating) return <LoadingBook label="Crafting your story outlines..." />;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <p className="text-muted-foreground text-sm">Select the outline that resonates most with your vision.</p>
        <Button variant="outline" size="sm" onClick={onGenerate} disabled={isGenerating} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Regenerate
        </Button>
      </div>
      {outlines.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground mb-4">No outlines yet</p>
          <Button onClick={onGenerate} className="gap-2">
            <Lightbulb className="h-4 w-4" /> Generate Outlines
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 mb-6">
            {outlines.map((outline) => (
              <motion.button
                key={outline.id}
                onClick={() => onSelect(outline)}
                className={`text-left w-full rounded-xl border-2 p-5 transition-all ${
                  selected?.id === outline.id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/40"
                }`}
                whileHover={{ scale: 1.005 }}
                whileTap={{ scale: 0.998 }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-serif font-semibold text-foreground">{outline.title}</h3>
                      {selected?.id === outline.id && (
                        <Badge className="text-xs">Selected</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground text-sm mb-3 leading-relaxed">{outline.summary}</p>
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                      <span><strong>Genre:</strong> {outline.genre}</span>
                      <span><strong>Tone:</strong> {outline.tone}</span>
                      <span><strong>Protagonist:</strong> {outline.mainCharacter}</span>
                      <span><strong>Conflict:</strong> {outline.conflict}</span>
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center ${
                    selected?.id === outline.id ? "border-primary bg-primary" : "border-border"
                  }`}>
                    {selected?.id === outline.id && <Check className="h-3 w-3 text-white" />}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
          {selected && (
            <Button onClick={onNext} size="lg" className="gap-2">
              Continue to Story <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function StepStory({ story, wordCount, onStoryChange, onGenerate, onSave, isGenerating, selectedOutline }: {
  story: string;
  wordCount: number;
  onStoryChange: (s: string) => void;
  onGenerate: () => void;
  onSave: () => void;
  isGenerating: boolean;
  selectedOutline: OutlineOption | null;
}) {
  if (isGenerating) return <LoadingBook label="Writing your story..." />;

  const currentWordCount = story.split(/\s+/).filter(Boolean).length;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Button onClick={onGenerate} disabled={isGenerating} variant="outline" size="sm" className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> {story ? "Regenerate" : "Generate Story"}
          </Button>
          {story && (
            <Button onClick={onSave} size="sm" className="gap-1.5">
              <Check className="h-3.5 w-3.5" /> Save
            </Button>
          )}
        </div>
        {story && (
          <span className="text-xs text-muted-foreground">
            {currentWordCount.toLocaleString()} words
          </span>
        )}
      </div>

      {!story ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-xl">
          <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground mb-4">
            {selectedOutline ? `Generate your story based on "${selectedOutline.title}"` : "Generate a story from your selected outline"}
          </p>
          <Button onClick={onGenerate} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Generate Story
          </Button>
        </div>
      ) : (
        <Textarea
          value={story}
          onChange={(e) => onStoryChange(e.target.value)}
          className="min-h-[60vh] font-serif text-base leading-relaxed resize-none bg-card"
          placeholder="Your story will appear here..."
        />
      )}
    </div>
  );
}

function StepMetadata({ titleOptions, selectedTitle, subtitle, keywords, description, onTitleChange, onSubtitleChange, onDescriptionChange, onKeywordsChange, onGenerate, onSave, isGenerating }: {
  titleOptions: string[];
  selectedTitle: string;
  subtitle: string;
  keywords: string[];
  description: string;
  onTitleChange: (t: string) => void;
  onSubtitleChange: (s: string) => void;
  onDescriptionChange: (d: string) => void;
  onKeywordsChange: (k: string[]) => void;
  onGenerate: () => void;
  onSave: () => void;
  isGenerating: boolean;
}) {
  if (isGenerating) return <LoadingBook label="Optimizing your KDP metadata..." />;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Button onClick={onGenerate} variant="outline" size="sm" className="gap-1.5" disabled={isGenerating}>
          <RefreshCw className="h-3.5 w-3.5" /> {titleOptions.length ? "Regenerate" : "Generate Metadata"}
        </Button>
        {titleOptions.length > 0 && (
          <Button onClick={onSave} size="sm" className="gap-1.5">
            <Check className="h-3.5 w-3.5" /> Save Metadata
          </Button>
        )}
      </div>

      {!titleOptions.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-xl">
          <Tag className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground mb-4">Generate KDP-optimized titles, keywords, and description</p>
          <Button onClick={onGenerate} className="gap-2">
            <Tag className="h-4 w-4" /> Generate Metadata
          </Button>
        </div>
      ) : (
        <>
          <div className="bg-card border border-card-border rounded-xl p-5">
            <h3 className="font-serif font-semibold mb-3 text-sm uppercase tracking-wide text-muted-foreground">Title Options</h3>
            <div className="space-y-2">
              {titleOptions.map((title) => (
                <button
                  key={title}
                  onClick={() => onTitleChange(title)}
                  className={`w-full text-left px-4 py-2.5 rounded-lg text-sm border transition-all ${
                    selectedTitle === title
                      ? "border-primary bg-primary/5 text-foreground font-medium"
                      : "border-border hover:border-primary/40 text-muted-foreground"
                  }`}
                >
                  {title}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-card border border-card-border rounded-xl p-5">
            <h3 className="font-serif font-semibold mb-3 text-sm uppercase tracking-wide text-muted-foreground">Subtitle</h3>
            <Textarea
              value={subtitle}
              onChange={(e) => onSubtitleChange(e.target.value)}
              className="resize-none bg-background text-sm"
              rows={2}
            />
          </div>

          <div className="bg-card border border-card-border rounded-xl p-5">
            <h3 className="font-serif font-semibold mb-3 text-sm uppercase tracking-wide text-muted-foreground">
              Keywords <span className="text-xs font-normal">(7 for KDP)</span>
            </h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {keywords.map((kw, i) => (
                <button
                  key={i}
                  onClick={() => onKeywordsChange(keywords.filter((_, j) => j !== i))}
                  className="px-3 py-1 bg-accent text-accent-foreground rounded-full text-xs hover:bg-destructive/10 hover:text-destructive transition-colors"
                >
                  {kw} ×
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Click a keyword to remove it</p>
          </div>

          <div className="bg-card border border-card-border rounded-xl p-5">
            <h3 className="font-serif font-semibold mb-3 text-sm uppercase tracking-wide text-muted-foreground">Book Description / Blurb</h3>
            <Textarea
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="resize-none bg-background text-sm leading-relaxed"
              rows={6}
            />
            <p className="text-xs text-muted-foreground mt-2">{description.split(/\s+/).filter(Boolean).length} words</p>
          </div>
        </>
      )}
    </div>
  );
}

function StepCover({ concepts, selected, onSelect, onGenerate, isGenerating }: {
  concepts: CoverConcept[];
  selected: CoverConcept | null;
  onSelect: (c: CoverConcept) => void;
  onGenerate: () => void;
  isGenerating: boolean;
}) {
  if (isGenerating) return <LoadingBook label="Designing cover concepts..." />;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <p className="text-muted-foreground text-sm">Choose a cover design direction for your book.</p>
        <Button variant="outline" size="sm" onClick={onGenerate} disabled={isGenerating} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> {concepts.length ? "Regenerate" : "Generate Concepts"}
        </Button>
      </div>

      {!concepts.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-xl">
          <Image className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground mb-4">Generate professional cover design concepts</p>
          <Button onClick={onGenerate} className="gap-2">
            <Image className="h-4 w-4" /> Generate Cover Concepts
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {concepts.map((concept) => (
            <motion.div
              key={concept.id}
              className={`border-2 rounded-xl p-5 bg-card transition-all ${
                selected?.id === concept.id ? "border-primary" : "border-border"
              }`}
              whileHover={{ scale: 1.005 }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-serif font-semibold">{concept.style}</h3>
                    {selected?.id === concept.id && <Badge>Applied</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{concept.description}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-3">
                    <span><strong>Colors:</strong> {concept.colorPalette}</span>
                    <span><strong>Typography:</strong> {concept.typography}</span>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground italic">
                    <strong className="not-italic text-foreground">Image concept:</strong> {concept.imagePrompt}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={selected?.id === concept.id ? "default" : "outline"}
                  onClick={() => onSelect(concept)}
                  className="flex-shrink-0"
                >
                  {selected?.id === concept.id ? <><Check className="h-3.5 w-3.5 mr-1" /> Applied</> : "Apply"}
                </Button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function StepChapters({ chapters, onGenerate, isGenerating }: {
  chapters: Chapter[];
  onGenerate: () => void;
  isGenerating: boolean;
}) {
  if (isGenerating) return <LoadingBook label="Building your chapter structure..." />;

  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCountTarget, 0);

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        {chapters.length > 0 && (
          <p className="text-muted-foreground text-sm">
            {chapters.length} chapters · {totalWords.toLocaleString()} target words
          </p>
        )}
        <Button variant="outline" size="sm" onClick={onGenerate} disabled={isGenerating} className="gap-1.5 ml-auto">
          <RefreshCw className="h-3.5 w-3.5" /> {chapters.length ? "Regenerate" : "Generate Chapters"}
        </Button>
      </div>

      {!chapters.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-xl">
          <List className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground mb-4">Generate a detailed chapter-by-chapter breakdown</p>
          <Button onClick={onGenerate} className="gap-2">
            <List className="h-4 w-4" /> Generate Chapters
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {chapters.map((ch, i) => (
            <motion.div
              key={ch.number}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="bg-card border border-card-border rounded-xl p-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold font-serif flex-shrink-0">
                  {ch.number}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-serif font-semibold text-foreground">{ch.title}</h3>
                    <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                      ~{ch.wordCountTarget.toLocaleString()} words
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2 leading-relaxed">{ch.summary}</p>
                  {ch.keyEvents?.length > 0 && (
                    <ul className="space-y-0.5">
                      {ch.keyEvents.map((event, j) => (
                        <li key={j} className="text-xs text-muted-foreground flex items-start gap-1.5">
                          <span className="text-primary mt-0.5">·</span>
                          {event}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function StepExport({ content, filename, onExport, onDownload, isLoading }: {
  content: string;
  filename: string;
  onExport: () => void;
  onDownload: () => void;
  isLoading: boolean;
}) {
  if (isLoading) return <LoadingBook label="Preparing your book export..." />;

  return (
    <div className="max-w-3xl">
      {!content ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-xl">
          <Share2 className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
          <h3 className="font-serif font-semibold mb-2">Ready to Export</h3>
          <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
            Export your complete book with story, metadata, and chapter breakdown as a formatted file.
          </p>
          <Button onClick={onExport} size="lg" className="gap-2">
            <Share2 className="h-4 w-4" /> Prepare Export
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif font-semibold text-foreground">Your Book is Ready</h3>
              <p className="text-xs text-muted-foreground">{filename}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onExport} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" /> Regenerate
              </Button>
              <Button onClick={onDownload} className="gap-2">
                <Download className="h-4 w-4" /> Download
              </Button>
            </div>
          </div>
          <div className="bg-card border border-card-border rounded-xl p-6 font-mono text-xs leading-relaxed text-foreground overflow-auto max-h-[60vh] whitespace-pre-wrap">
            {content}
          </div>
        </>
      )}
    </div>
  );
}
