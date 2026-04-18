import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Plus, Clock, ArrowRight, Trash2, BarChart3, BookMarked, FileText } from "lucide-react";
import {
  useListProjects,
  useCreateProject,
  useDeleteProject,
  useGetProjectStats,
  getListProjectsQueryKey,
  getGetProjectStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

const GENRES = [
  "Fiction", "Non-Fiction", "Fantasy", "Romance", "Mystery", "Thriller",
  "Science Fiction", "Historical Fiction", "Biography", "Self-Help",
  "Children's", "Young Adult", "Horror", "Literary Fiction", "Adventure",
];

const STEP_LABELS: Record<string, string> = {
  idea: "Idea",
  outlines: "Outlines",
  story: "Story",
  metadata: "Metadata",
  cover: "Cover",
  chapters: "Chapters",
  export: "Complete",
};

const STEP_ORDER = ["idea", "outlines", "story", "metadata", "cover", "chapters", "export"];

function getStepProgress(step: string): number {
  const idx = STEP_ORDER.indexOf(step);
  return idx === -1 ? 0 : Math.round((idx / (STEP_ORDER.length - 1)) * 100);
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [idea, setIdea] = useState("");
  const [genre, setGenre] = useState("");
  const [creating, setCreating] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects = [], isLoading: loadingProjects } = useListProjects();
  const { data: stats } = useGetProjectStats();
  const createProject = useCreateProject();
  const deleteProject = useDeleteProject();

  const handleCreate = async () => {
    if (!idea.trim()) {
      toast({ title: "Enter your book idea to get started", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const project = await createProject.mutateAsync({
        data: { idea: idea.trim(), genre: genre || null },
      });
      await queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      setLocation(`/projects/${project.id}`);
    } catch {
      toast({ title: "Failed to create project", variant: "destructive" });
      setCreating(false);
    }
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteProject.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetProjectStatsQueryKey() });
      toast({ title: "Project deleted" });
    } catch {
      toast({ title: "Failed to delete project", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-12"
        >
          <div className="flex items-center gap-3 mb-2">
            <BookOpen className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-serif font-bold text-foreground">KDP Book Creator</h1>
          </div>
          <p className="text-muted-foreground text-lg ml-11">
            Turn a single idea into a complete, publishable book
          </p>
        </motion.div>

        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10"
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
                transition={{ delay: 0.1 + i * 0.05 }}
                className="bg-card border border-card-border rounded-xl p-4 flex items-center gap-3"
              >
                <s.icon className="h-5 w-5 text-primary flex-shrink-0" />
                <div>
                  <div className="text-2xl font-bold font-serif text-foreground">{s.value}</div>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="bg-card border border-card-border rounded-2xl p-8 mb-12 shadow-sm"
        >
          <h2 className="text-xl font-serif font-semibold text-foreground mb-1">
            Start a New Book
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Describe your book idea. The more specific you are, the better the results.
          </p>
          <Textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="A story about a lighthouse keeper who discovers an ancient manuscript that rewrites history..."
            className="min-h-[100px] text-base resize-none mb-4 bg-background"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.metaKey) handleCreate();
            }}
          />
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <Select value={genre} onValueChange={setGenre}>
              <SelectTrigger className="w-full sm:w-48 bg-background">
                <SelectValue placeholder="Select genre" />
              </SelectTrigger>
              <SelectContent>
                {GENRES.map((g) => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleCreate}
              disabled={creating || !idea.trim()}
              className="w-full sm:w-auto sm:ml-auto gap-2 text-base py-5 px-8"
              size="lg"
            >
              {creating ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  >
                    <BookOpen className="h-4 w-4" />
                  </motion.div>
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Book
                </>
              )}
            </Button>
          </div>
        </motion.div>

        <div>
          <h2 className="text-xl font-serif font-semibold text-foreground mb-6">Your Projects</h2>

          {loadingProjects ? (
            <div className="grid gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-card border border-card-border rounded-xl animate-pulse" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-16 text-muted-foreground"
            >
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-serif">No projects yet</p>
              <p className="text-sm mt-1">Enter your idea above to create your first book</p>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid gap-4"
            >
              <AnimatePresence>
                {projects.map((project, i) => {
                  const progress = getStepProgress(project.step);
                  return (
                    <motion.div
                      key={project.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => setLocation(`/projects/${project.id}`)}
                      className="bg-card border border-card-border rounded-xl p-5 cursor-pointer hover:shadow-md transition-all duration-200 group relative"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-serif font-semibold text-foreground truncate">
                              {project.title ?? "Untitled Book"}
                            </h3>
                            <Badge variant="outline" className="text-xs flex-shrink-0">
                              {STEP_LABELS[project.step] ?? project.step}
                            </Badge>
                            {project.genre && (
                              <Badge variant="secondary" className="text-xs flex-shrink-0">
                                {project.genre}
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                            {project.idea}
                          </p>
                          <div className="flex items-center gap-3">
                            <div className="flex-1 bg-muted rounded-full h-1.5 max-w-[200px]">
                              <motion.div
                                className="bg-primary rounded-full h-1.5"
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                transition={{ duration: 0.8, delay: 0.2 + i * 0.05 }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">{progress}%</span>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {new Date(project.updatedAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => handleDelete(project.id, e)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
