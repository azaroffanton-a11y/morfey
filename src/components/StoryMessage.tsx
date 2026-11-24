import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemoryText } from "./MemoryText";
import type { MemoryTerm } from "@/lib/journal";
export function StoryMessage({ text, terms }: { text: string; terms: MemoryTerm[] }) {
  const [expanded, setExpanded] = useState(false);
  const reduced = useReducedMotion();
  return (
    <div className="story-text-message">
      <motion.div
        initial={false}
        animate={{ height: expanded ? "auto" : 230 }}
        transition={{ duration: reduced ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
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
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Свернуть" : "Раскрыть"}
        {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </Button>
    </div>
  );
}
