import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Plus, Trash2, ArrowRight, Clock, BarChart3, FileText, BookMarked,
} from "lucide-react";
import { projectService, type Project, type ProjectStats } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STEP_LABELS: Record<string, string> = {
  idea: "Idea", outlines: "Outlines", story: "Story", metadata: "Metadata",
  cover: "Cover", chapters: "Chapters", export: "Complete",
};
const STEP_ORDER = ["idea", "outlines", "story", "metadata", "cover", "chapters", "export"];
const GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Romance", "Mystery", "Thriller",
  "Science Fiction", "Historical Fiction", "Biography", "Self-Help",
  "Children's", "Young Adult", "Horror", "Literary Fiction", "Adventure",
];

function getProgress(step: string): number {
  const idx = STEP_ORDER.indexOf(step);
  return idx === -1 ? 0 : Math.round((idx / (STEP_ORDER.length - 1)) * 100);
}

export default function HomePage() {
  const navigate = useNavigate();
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      projectService.list(),
      projectService.stats(),
    ]).then(([p, s]) => {
      setProjects(p);
      setStats(s);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleCreate = async () => {
    if (!idea.trim()) { setError("Please enter a book idea."); return; }
    setCreating(true);
    setError(null);
    try {
      const project = await projectService.create({ idea: idea.trim(), genre: genre || null });
      navigate(`/create/${project.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create project");
      setCreating(false);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await projectService.delete(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      const s = await projectService.stats();
      setStats(s);
    } catch {}
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
        <h1 className="text-4xl font-serif font-bold text-foreground mb-2">Your Book Studio</h1>
        <p className="text-muted-foreground text-lg">Turn a single idea into a complete, publishable Amazon KDP book</p>
      </motion.div>

      {stats && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10"
        >
          {[
            { label: "Total Projects", value: stats.totalProjects, icon: BookMarked },
            { label: "Completed", value: stats.completedProjects, icon: FileText },
            { label: "In Progress", value: stats.inProgressProjects, icon: BarChart3 },
            { label: "Words Written", value: stats.totalWords.toLocaleString(), icon: BookOpen },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.12 + i * 0.06 }}
              className="bg-card border border-card-border rounded-xl p-4 flex items-center gap-3"
            >
              <s.icon className="h-5 w-5 text-primary flex-shrink-0" />
              <div>
                <p className="text-2xl font-bold font-serif">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-card border border-card-border rounded-2xl p-6 sm:p-8 mb-12 shadow-sm"
      >
        <h2 className="text-xl font-serif font-semibold mb-1">Start a New Book</h2>
        <p className="text-muted-foreground text-sm mb-5">
          Describe your idea. The AI will generate outlines, story, metadata, chapters, and cover concepts.
        </p>

        {error && (
          <div className="mb-4 px-4 py-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
            {error}
          </div>
        )}

        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="A time-traveling historian accidentally erases a crucial event, setting off a chain reaction that threatens to unravel modern civilization..."
          className="w-full min-h-[100px] px-4 py-3 rounded-xl border border-input bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground"
          onKeyDown={(e) => { if (e.key === "Enter" && e.metaKey) handleCreate(); }}
        />

        <div className="flex flex-col sm:flex-row gap-3 mt-4 items-start sm:items-center">
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="w-full sm:w-52 px-3 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Select genre (optional)</option>
            {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <Button
            onClick={handleCreate}
            disabled={creating || !idea.trim()}
            size="lg"
            className="w-full sm:w-auto sm:ml-auto gap-2 text-base"
          >
            {creating ? (
              <>
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>
                  <BookOpen className="h-4 w-4" />
                </motion.div>
                Creating Project...
              </>
            ) : (
              <><Plus className="h-4 w-4" /> Create Book</>
            )}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Tip: Press Cmd+Enter to create</p>
      </motion.div>

      <div>
        <h2 className="text-xl font-serif font-semibold mb-5">Your Projects</h2>
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 bg-card border border-card-border rounded-xl animate-pulse" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-25" />
            <p className="text-lg font-serif">No projects yet</p>
            <p className="text-sm mt-1">Create your first book above to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {projects.map((p, i) => {
                const progress = getProgress(p.step);
                return (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => navigate(`/create/${p.id}`)}
                    className="bg-card border border-card-border rounded-xl p-5 cursor-pointer hover:shadow-md transition-all group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="font-serif font-semibold truncate">
                            {p.title ?? "Untitled Book"}
                          </h3>
                          <Badge variant="outline" className="text-xs">
                            {STEP_LABELS[p.step] ?? p.step}
                          </Badge>
                          {p.genre && <Badge variant="secondary" className="text-xs">{p.genre}</Badge>}
                        </div>
                        <p className="text-muted-foreground text-sm line-clamp-1 mb-3">{p.idea}</p>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 bg-muted rounded-full h-1.5 max-w-[180px]">
                            <motion.div
                              className="bg-primary rounded-full h-1.5"
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 0.7, delay: 0.2 + i * 0.04 }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">{progress}%</span>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {new Date(p.updatedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => handleDelete(p.id, e)}
                          className="p-2 rounded-lg text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
