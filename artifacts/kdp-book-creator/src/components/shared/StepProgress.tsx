import { Check } from "lucide-react";

const STEPS = [
  { key: "idea", label: "Idea" },
  { key: "outlines", label: "Outlines" },
  { key: "story", label: "Story" },
  { key: "metadata", label: "Metadata" },
  { key: "chapters", label: "Chapters" },
  { key: "cover", label: "Cover" },
  { key: "export", label: "Export" },
];

const STEP_ORDER = STEPS.map((s) => s.key);

interface StepProgressProps {
  currentStep: string;
  onStepClick?: (step: string) => void;
}

export function StepProgress({ currentStep, onStepClick }: StepProgressProps) {
  const currentIdx = STEP_ORDER.indexOf(currentStep);

  return (
    <div className="w-full py-4 px-2">
      <div className="flex items-center justify-between relative">
        <div
          className="absolute top-4 left-0 right-0 h-0.5 bg-border"
          style={{ zIndex: 0 }}
        />
        <div
          className="absolute top-4 left-0 h-0.5 bg-primary transition-all duration-500"
          style={{
            width: `${(currentIdx / (STEPS.length - 1)) * 100}%`,
            zIndex: 0,
          }}
        />
        {STEPS.map((step, idx) => {
          const isDone = idx < currentIdx;
          const isActive = idx === currentIdx;
          return (
            <button
              key={step.key}
              onClick={() => onStepClick?.(step.key)}
              className="flex flex-col items-center gap-1.5 relative z-10 group"
              style={{ minWidth: 0 }}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 text-xs font-bold transition-all duration-200 ${
                  isDone
                    ? "bg-primary border-primary text-primary-foreground"
                    : isActive
                    ? "bg-background border-primary text-primary shadow-sm"
                    : "bg-background border-border text-muted-foreground"
                } ${onStepClick ? "cursor-pointer group-hover:border-primary/60" : ""}`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : <span>{idx + 1}</span>}
              </div>
              <span
                className={`text-[10px] font-medium hidden sm:block ${
                  isActive ? "text-primary" : isDone ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {step.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
