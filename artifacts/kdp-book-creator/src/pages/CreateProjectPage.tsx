import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, RefreshCw, Check, Download, Lightbulb, FileText, Tag, Image, List, Share2 } from "lucide-react";
import { useProject, useGenerateOutlines, useGenerateStory, useGenerateMetadata, useGenerateChapters, useGenerateCovers } from "@/hooks/custom/useProject";
import { projectService, type OutlineOption, type Chapter, type CoverConcept } from "@/services/api";
import { StepProgress } from "@/components/shared/StepProgress";
import { LoadingState, ErrorState } from "@/components/shared/LoadingState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STEP_ORDER = ["idea", "outlines", "story", "metadata", "chapters", "cover", "export"];

export default function CreateProjectPage() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const navigate = useNavigate();

  const { project, loading, error, update, refetch } = useProject(projectId);
  const genOutlines = useGenerateOutlines();
  const genStory = useGenerateStory();
  const genMetadata = useGenerateMetadata();
  const genChapters = useGenerateChapters();
  const genCovers = useGenerateCovers();

  const [activeStep, setActiveStep] = useState<string>("idea");
  const [outlines, setOutlines] = useState<OutlineOption[]>([]);
  const [selectedOutline, setSelectedOutline] = useState<OutlineOption | null>(null);
  const [story, setStory] = useState("");
  const [titleOptions, setTitleOptions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [covers, setCovers] = useState<CoverConcept[]>([]);
  const [selectedCover, setSelectedCover] = useState<CoverConcept | null>(null);
  const [exportContent, setExportContent] = useState("");
  const [exportFilename, setExportFilename] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  useEffect(() => {
    if (project) {
      setActiveStep(project.step ?? "idea");
      if (project.outlines && outlines.length === 0) {
        try { setOutlines(JSON.parse(project.outlines)); } catch {}
      }
      if (project.selectedOutline && !selectedOutline) {
        try { setSelectedOutline(JSON.parse(project.selectedOutline)); } catch {}
      }
      if (project.story && !story) setStory(project.story);
      if (project.title && !selectedTitle) setSelectedTitle(project.title);
      if (project.subtitle && !subtitle) setSubtitle(project.subtitle);
      if (project.keywords && keywords.length === 0) {
        setKeywords(project.keywords.split(",").map((k) => k.trim()).filter(Boolean));
      }
      if (project.description && !description) setDescription(project.description);
      if (project.chapters && chapters.length === 0) {
        try { setChapters(JSON.parse(project.chapters)); } catch {}
      }
    }
  }, [project]);

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const stepIdx = STEP_ORDER.indexOf(activeStep);
  const isGenerating = genOutlines.loading || genStory.loading || genMetadata.loading || genChapters.loading || genCovers.loading;

  const goToStep = async (step: string) => {
    setActiveStep(step);
    setStepError(null);
    try { await update({ step }); } catch {}
  };

  const handleGenerateOutlines = async () => {
    if (!project) return;
    setStepError(null);
    try {
      const result = await genOutlines.generate({ idea: project.idea, genre: project.genre, projectId });
      setOutlines(result);
      await update({ outlines: JSON.stringify(result), step: "outlines" });
      setActiveStep("outlines");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to generate outlines");
    }
  };

  const handleGenerateStory = async () => {
    if (!selectedOutline) { setStepError("Please select an outline first."); return; }
    setStepError(null);
    try {
      const result = await genStory.generate({
        outline: JSON.stringify(selectedOutline),
        idea: project?.idea ?? "",
        projectId,
      });
      setStory(result.story);
      await update({ story: result.story, selectedOutline: JSON.stringify(selectedOutline), step: "story" });
      setActiveStep("story");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to generate story");
    }
  };

  const handleGenerateMetadata = async () => {
    if (!project) return;
    setStepError(null);
    try {
      const result = await genMetadata.generate({
        idea: project.idea,
        outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
        genre: project.genre,
        projectId,
      });
      setTitleOptions(result.titles);
      setSelectedTitle(result.titles[0] ?? "");
      setSubtitle(result.subtitle);
      setKeywords(result.keywords);
      setDescription(result.description);
      await update({ keywords: result.keywords.join(", "), description: result.description, subtitle: result.subtitle, step: "metadata" });
      setActiveStep("metadata");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to generate metadata");
    }
  };

  const handleGenerateChapters = async () => {
    if (!project) return;
    setStepError(null);
    try {
      const result = await genChapters.generate({
        outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
        idea: project.idea,
        chapterCount: 10,
        projectId,
      });
      setChapters(result);
      await update({ chapters: JSON.stringify(result), step: "chapters" });
      setActiveStep("chapters");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to generate chapters");
    }
  };

  const handleGenerateCovers = async () => {
    if (!project) return;
    setStepError(null);
    try {
      const result = await genCovers.generate({
        title: selectedTitle || project.title || project.idea,
        genre: project.genre,
        outline: selectedOutline ? JSON.stringify(selectedOutline) : project.selectedOutline ?? project.idea,
        projectId,
      });
      setCovers(result);
      await update({ coverPrompt: result[0]?.imagePrompt ?? null, step: "cover" });
      setActiveStep("cover");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to generate cover concepts");
    }
  };

  const handleSaveStory = async () => {
    try { await update({ story }); showToast("Story saved"); } catch { showToast("Failed to save", "err"); }
  };

  const handleSaveMetadata = async () => {
    try {
      await update({ title: selectedTitle, subtitle, keywords: keywords.join(", "), description });
      showToast("Metadata saved");
    } catch { showToast("Failed to save", "err"); }
  };

  const handleApplyCover = async (concept: CoverConcept) => {
    setSelectedCover(concept);
    try { await update({ coverPrompt: concept.imagePrompt }); showToast(`"${concept.style}" applied`); } catch {}
  };

  const handleExport = async () => {
    if (!project) return;
    setStepError(null);
    try {
      const result = await projectService.export(project.id, "markdown");
      setExportContent(result.content);
      setExportFilename(result.filename);
      await update({ step: "export" });
      setActiveStep("export");
    } catch (e) {
      setStepError(e instanceof Error ? e.message : "Failed to export");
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

  if (loading) return <LoadingState message="Loading your project..." />;
  if (error || !project) return <ErrorState message={error ?? "Project not found"} onRetry={refetch} />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className={`fixed top-4 right-4 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg ${
            toast.type === "ok" ? "bg-primary text-primary-foreground" : "bg-destructive text-destructive-foreground"
          }`}
        >
          {toast.msg}
        </motion.div>
      )}

      <div className="mb-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground text-sm transition-colors mb-4"
        >
          <ChevronLeft className="h-4 w-4" /> All Projects
        </button>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl font-bold">{project.title ?? "Untitled Book"}</h1>
            <div className="flex items-center gap-2 mt-1">
              {project.genre && <Badge variant="secondary">{project.genre}</Badge>}
              <span className="text-muted-foreground text-sm line-clamp-1 max-w-md">{project.idea}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-8">
        <StepProgress currentStep={activeStep} onStepClick={(step) => setActiveStep(step)} />
      </div>

      {stepError && (
        <div className="mb-6 px-4 py-3 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm">
          {stepError}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={activeStep}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.22 }}
        >
          {activeStep === "idea" && (
            <IdeaStep project={project} onGenerate={handleGenerateOutlines} loading={genOutlines.loading} />
          )}
          {activeStep === "outlines" && (
            <OutlinesStep
              outlines={outlines}
              selected={selectedOutline}
              onSelect={setSelectedOutline}
              onGenerate={handleGenerateOutlines}
              onNext={() => handleGenerateStory()}
              loading={genOutlines.loading || genStory.loading}
            />
          )}
          {activeStep === "story" && (
            <StoryStep
              story={story}
              onStoryChange={setStory}
              onGenerate={handleGenerateStory}
              onSave={handleSaveStory}
              loading={genStory.loading}
              selectedOutline={selectedOutline}
            />
          )}
          {activeStep === "metadata" && (
            <MetadataStep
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
              loading={genMetadata.loading}
            />
          )}
          {activeStep === "chapters" && (
            <ChaptersStep
              chapters={chapters}
              onGenerate={handleGenerateChapters}
              loading={genChapters.loading}
            />
          )}
          {activeStep === "cover" && (
            <CoverStep
              covers={covers}
              selected={selectedCover}
              onSelect={handleApplyCover}
              onGenerate={handleGenerateCovers}
              loading={genCovers.loading}
            />
          )}
          {activeStep === "export" && (
            <ExportStep
              content={exportContent}
              filename={exportFilename}
              onExport={handleExport}
              onDownload={handleDownload}
              loading={false}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex justify-between mt-8 pt-6 border-t border-border">
        <Button
          variant="outline"
          onClick={() => setActiveStep(STEP_ORDER[stepIdx - 1])}
          disabled={stepIdx === 0 || isGenerating}
          className="gap-2"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        {activeStep !== "export" && (
          <Button
            onClick={() => {
              const next = STEP_ORDER[stepIdx + 1];
              if (next) setActiveStep(next);
            }}
            disabled={stepIdx >= STEP_ORDER.length - 1 || isGenerating}
            className="gap-2"
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

function IdeaStep({ project, onGenerate, loading }: { project: { idea: string; genre?: string | null }; onGenerate: () => void; loading: boolean }) {
  if (loading) return <LoadingState message="Generating your story outlines..." />;
  return (
    <div className="max-w-2xl">
      <div className="bg-card border border-card-border rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Lightbulb className="h-5 w-5 text-primary" />
          <h2 className="font-serif font-semibold text-lg">Your Book Idea</h2>
        </div>
        <p className="text-foreground text-base leading-relaxed">{project.idea}</p>
        {project.genre && <Badge variant="secondary" className="mt-3">{project.genre}</Badge>}
      </div>
      <p className="text-muted-foreground text-sm mb-6">
        The AI will generate 3 distinct story outlines based on your idea. You'll pick the direction that resonates most.
      </p>
      <Button onClick={onGenerate} disabled={loading} size="lg" className="gap-2">
        <Lightbulb className="h-4 w-4" /> Generate Story Outlines
      </Button>
    </div>
  );
}

function OutlinesStep({ outlines, selected, onSelect, onGenerate, onNext, loading }: {
  outlines: OutlineOption[];
  selected: OutlineOption | null;
  onSelect: (o: OutlineOption) => void;
  onGenerate: () => void;
  onNext: () => void;
  loading: boolean;
}) {
  if (loading) return <LoadingState message={outlines.length ? "Writing your story..." : "Generating outlines..."} />;
  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-5">
        <p className="text-muted-foreground text-sm">Select the outline that best fits your vision.</p>
        <Button variant="outline" size="sm" onClick={onGenerate} disabled={loading} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Regenerate
        </Button>
      </div>
      {outlines.length === 0 ? (
        <div className="text-center py-14 bg-card border border-card-border rounded-2xl">
          <p className="text-muted-foreground mb-4">No outlines yet</p>
          <Button onClick={onGenerate}>Generate Outlines</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {outlines.map((o) => (
            <motion.button
              key={o.id}
              onClick={() => onSelect(o)}
              className={`w-full text-left rounded-2xl border-2 p-5 transition-all ${
                selected?.id === o.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40"
              }`}
              whileHover={{ scale: 1.003 }}
              whileTap={{ scale: 0.999 }}
            >
              <div className="flex items-start gap-4">
                <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center ${
                  selected?.id === o.id ? "border-primary bg-primary" : "border-border"
                }`}>
                  {selected?.id === o.id && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <h3 className="font-serif font-semibold mb-2">{o.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed mb-3">{o.summary}</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span><strong>Genre:</strong> {o.genre}</span>
                    <span><strong>Tone:</strong> {o.tone}</span>
                    <span><strong>Protagonist:</strong> {o.mainCharacter}</span>
                    <span><strong>Conflict:</strong> {o.conflict}</span>
                  </div>
                </div>
              </div>
            </motion.button>
          ))}
          {selected && (
            <Button onClick={onNext} size="lg" className="gap-2 mt-2">
              Generate Story <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function StoryStep({ story, onStoryChange, onGenerate, onSave, loading, selectedOutline }: {
  story: string;
  onStoryChange: (s: string) => void;
  onGenerate: () => void;
  onSave: () => void;
  loading: boolean;
  selectedOutline: OutlineOption | null;
}) {
  if (loading) return <LoadingState message="Writing your story..." />;
  const wc = story.split(/\s+/).filter(Boolean).length;
  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3 mb-4">
        <Button variant="outline" size="sm" onClick={onGenerate} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> {story ? "Regenerate" : "Generate Story"}
        </Button>
        {story && (
          <Button size="sm" onClick={onSave} className="gap-1.5">
            <Check className="h-3.5 w-3.5" /> Save
          </Button>
        )}
        {story && <span className="ml-auto text-xs text-muted-foreground">{wc.toLocaleString()} words</span>}
      </div>
      {!story ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-2xl">
          <FileText className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-4">
            {selectedOutline ? `Generate the story for "${selectedOutline.title}"` : "Select an outline and generate your story"}
          </p>
          <Button onClick={onGenerate} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Generate Story
          </Button>
        </div>
      ) : (
        <textarea
          value={story}
          onChange={(e) => onStoryChange(e.target.value)}
          className="w-full min-h-[60vh] px-5 py-4 rounded-2xl border border-input bg-card font-serif text-base leading-loose resize-none focus:outline-none focus:ring-2 focus:ring-ring"
        />
      )}
    </div>
  );
}

function MetadataStep({ titleOptions, selectedTitle, subtitle, keywords, description, onTitleChange, onSubtitleChange, onDescriptionChange, onKeywordsChange, onGenerate, onSave, loading }: {
  titleOptions: string[]; selectedTitle: string; subtitle: string; keywords: string[]; description: string;
  onTitleChange: (t: string) => void; onSubtitleChange: (s: string) => void;
  onDescriptionChange: (d: string) => void; onKeywordsChange: (k: string[]) => void;
  onGenerate: () => void; onSave: () => void; loading: boolean;
}) {
  if (loading) return <LoadingState message="Optimizing your KDP metadata..." />;
  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex gap-3">
        <Button variant="outline" size="sm" onClick={onGenerate} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> {titleOptions.length ? "Regenerate" : "Generate Metadata"}
        </Button>
        {titleOptions.length > 0 && (
          <Button size="sm" onClick={onSave} className="gap-1.5">
            <Check className="h-3.5 w-3.5" /> Save Metadata
          </Button>
        )}
      </div>
      {!titleOptions.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-2xl">
          <Tag className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-4">Generate titles, keywords, and a book description optimized for Amazon KDP</p>
          <Button onClick={onGenerate} className="gap-2"><Tag className="h-4 w-4" /> Generate Metadata</Button>
        </div>
      ) : (
        <>
          <SectionCard title="Title Options">
            <div className="space-y-2">
              {titleOptions.map((t) => (
                <button key={t} onClick={() => onTitleChange(t)}
                  className={`w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all ${
                    selectedTitle === t ? "border-primary bg-primary/5 font-medium" : "border-border hover:border-primary/40"
                  }`}>{t}</button>
              ))}
            </div>
          </SectionCard>
          <SectionCard title="Subtitle">
            <textarea value={subtitle} onChange={(e) => onSubtitleChange(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring" rows={2} />
          </SectionCard>
          <SectionCard title="Keywords (7 for KDP)">
            <div className="flex flex-wrap gap-2 mb-2">
              {keywords.map((kw, i) => (
                <button key={i} onClick={() => onKeywordsChange(keywords.filter((_, j) => j !== i))}
                  className="px-3 py-1 bg-accent rounded-full text-xs hover:bg-destructive/10 hover:text-destructive transition-colors">
                  {kw} ×
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Click a keyword to remove it</p>
          </SectionCard>
          <SectionCard title="Book Description / Blurb">
            <textarea value={description} onChange={(e) => onDescriptionChange(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring" rows={6} />
            <p className="text-xs text-muted-foreground mt-1">{description.split(/\s+/).filter(Boolean).length} words</p>
          </SectionCard>
        </>
      )}
    </div>
  );
}

function ChaptersStep({ chapters, onGenerate, loading }: { chapters: Chapter[]; onGenerate: () => void; loading: boolean }) {
  if (loading) return <LoadingState message="Building your chapter structure..." />;
  const total = chapters.reduce((s, c) => s + c.wordCountTarget, 0);
  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-5">
        {chapters.length > 0 && (
          <p className="text-muted-foreground text-sm">{chapters.length} chapters · {total.toLocaleString()} target words</p>
        )}
        <Button variant="outline" size="sm" onClick={onGenerate} className="gap-1.5 ml-auto">
          <RefreshCw className="h-3.5 w-3.5" /> {chapters.length ? "Regenerate" : "Generate Chapters"}
        </Button>
      </div>
      {!chapters.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-2xl">
          <List className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-4">Generate a 10-chapter breakdown with summaries and key events</p>
          <Button onClick={onGenerate} className="gap-2"><List className="h-4 w-4" /> Generate Chapters</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {chapters.map((ch, i) => (
            <motion.div key={ch.number} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className="bg-card border border-card-border rounded-xl p-4">
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold font-serif flex-shrink-0">
                  {ch.number}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-serif font-semibold">{ch.title}</h3>
                    <span className="text-xs text-muted-foreground">~{ch.wordCountTarget.toLocaleString()} words</span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-2">{ch.summary}</p>
                  {ch.keyEvents?.length > 0 && (
                    <ul className="space-y-0.5">
                      {ch.keyEvents.map((ev, j) => (
                        <li key={j} className="text-xs text-muted-foreground flex gap-1.5">
                          <span className="text-primary">·</span>{ev}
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

function CoverStep({ covers, selected, onSelect, onGenerate, loading }: {
  covers: CoverConcept[]; selected: CoverConcept | null; onSelect: (c: CoverConcept) => void; onGenerate: () => void; loading: boolean;
}) {
  if (loading) return <LoadingState message="Designing cover concepts..." />;
  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-5">
        <p className="text-muted-foreground text-sm">Choose a cover design direction for your book.</p>
        <Button variant="outline" size="sm" onClick={onGenerate} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> {covers.length ? "Regenerate" : "Generate Concepts"}
        </Button>
      </div>
      {!covers.length ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-2xl">
          <Image className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-4">Generate 3 professional cover design concepts</p>
          <Button onClick={onGenerate} className="gap-2"><Image className="h-4 w-4" /> Generate Cover Concepts</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {covers.map((c) => (
            <div key={c.id} className={`border-2 rounded-2xl p-5 bg-card transition-all ${selected?.id === c.id ? "border-primary" : "border-border"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-serif font-semibold">{c.style}</h3>
                    {selected?.id === c.id && <Badge>Applied</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed mb-3">{c.description}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mb-3">
                    <span><strong>Colors:</strong> {c.colorPalette}</span>
                    <span><strong>Typography:</strong> {c.typography}</span>
                  </div>
                  <div className="bg-muted/50 rounded-xl p-3 text-xs text-muted-foreground italic">
                    <strong className="not-italic text-foreground">Image concept: </strong>{c.imagePrompt}
                  </div>
                </div>
                <Button size="sm" variant={selected?.id === c.id ? "default" : "outline"} onClick={() => onSelect(c)} className="flex-shrink-0">
                  {selected?.id === c.id ? <><Check className="h-3.5 w-3.5 mr-1" />Applied</> : "Apply"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ExportStep({ content, filename, onExport, onDownload, loading }: {
  content: string; filename: string; onExport: () => void; onDownload: () => void; loading: boolean;
}) {
  if (loading) return <LoadingState message="Preparing your book export..." />;
  return (
    <div className="max-w-3xl">
      {!content ? (
        <div className="text-center py-16 bg-card border border-card-border rounded-2xl">
          <Share2 className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <h3 className="font-serif font-semibold text-lg mb-2">Ready to Export</h3>
          <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
            Export your complete book — story, metadata, chapters, and cover concepts — as a formatted Markdown file.
          </p>
          <Button onClick={onExport} size="lg" className="gap-2">
            <Share2 className="h-4 w-4" /> Prepare Export
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif font-semibold">Your Book is Ready</h3>
              <p className="text-xs text-muted-foreground">{filename}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onExport} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
              <Button onClick={onDownload} className="gap-2">
                <Download className="h-4 w-4" /> Download
              </Button>
            </div>
          </div>
          <pre className="bg-card border border-card-border rounded-2xl p-6 font-mono text-xs leading-relaxed text-foreground overflow-auto max-h-[60vh] whitespace-pre-wrap">
            {content}
          </pre>
        </>
      )}
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-card border border-card-border rounded-2xl p-5">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">{title}</h3>
      {children}
    </div>
  );
}
