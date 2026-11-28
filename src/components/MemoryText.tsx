import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { highlightMemory, type MemoryTerm } from "@/lib/journal";
import { UserRound, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function MemoryText({ text, terms }: { text: string; terms: MemoryTerm[] }) {
  return (
    <>
      {highlightMemory(text, terms).map((part, index) =>
        part.category ? (
          <Popover key={index}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                className={`memory-highlight memory-highlight-${part.category}`}
                aria-label={`${part.category === "fact" ? "Факт" : "Интерес"}: ${part.text}`}
                title={part.category === "fact" ? "Факт" : "Интерес"}
              >
                {part.text}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className={`memory-detail memory-detail-${part.category}`}
              side="top"
              sideOffset={10}
              collisionPadding={20}
            >
              <span className="memory-detail-label">
                {part.category === "fact" ? <UserRound size={14} /> : <Sparkles size={14} />}
                {part.category === "fact" ? "Факт" : "Интерес"}
              </span>
              <p>{part.text}</p>
            </PopoverContent>
          </Popover>
        ) : part.kind ? (
          <mark key={index} className={`memory-highlight memory-highlight-${part.kind}`}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

export function highlightChildren(children: ReactNode, terms: MemoryTerm[]): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string") return <MemoryText text={child} terms={terms} />;
    if (isValidElement<{ children?: ReactNode }>(child) && child.props.children)
      return cloneElement(child, {}, highlightChildren(child.props.children, terms));
    return child;
  });
}
