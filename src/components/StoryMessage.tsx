import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemoryText } from "./MemoryText";
import type { MemoryTerm } from "@/lib/journal";
export function StoryMessage({ text, terms }: { text: string; terms: MemoryTerm[] }) {
  const [expanded, setExpanded] = useState(false);
  const reduced = useReducedMotion();
  const contentId = useId();
  return (
    <div className="story-text-message">
      <motion.div
        initial={false}
        id={contentId}
        animate={{ height: expanded ? "auto" : 156 }}
        transition={{ duration: reduced ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
        className={`story-prose ${expanded ? "" : "story-prose-collapsed"}`}
      >
        <p className="whitespace-pre-wrap">
          <MemoryText text={text} terms={terms} />
        </p>
      </motion.div>
      <Button
        variant="ghost"
        className="story-expand"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Свернуть" : "Раскрыть"}
        {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </Button>
    </div>
  );
}
