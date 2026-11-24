import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import { highlightMemory, type MemoryTerm } from "@/lib/journal";

export function MemoryText({ text, terms }: { text: string; terms: MemoryTerm[] }) {
  return (
    <>
      {highlightMemory(text, terms).map((part, index) =>
        part.kind ? (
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
