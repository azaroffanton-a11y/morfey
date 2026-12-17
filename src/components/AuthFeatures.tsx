import { useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import storiesArt from "@/assets/auth-feature-stories.webp";
import dialogueArt from "@/assets/auth-feature-dialogue.webp";
import parentArt from "@/assets/auth-feature-parent.webp";

const features = [
  {
    id: "stories",
    art: storiesArt,
    title: "Сказки каждый вечер",
    text: "Качественные сказки каждый день по лучшим сценарным канонам Pixar и Disney: глубокая персонализация через интересы ребёнка и достоверность через факты из его жизни.",
  },
  {
    id: "dialogue",
    art: dialogueArt,
    title: "Живой разговор",
    text: "Морфей разговаривает с ребёнком, узнаёт его самые заветные желания и мечты и вплетает их в сказки, которых он по-настоящему ждёт каждый вечер.",
  },
  {
    id: "parent",
    art: parentArt,
    title: "Родительский контроль",
    text: "Вы видите все беседы и сказки и сами управляете волшебным миром ребёнка: задаёте направление сказки и её главные события, которые переплетаются с его настоящей жизнью.",
  },
] as const;

const sparks = [0, 1, 2, 3, 4];

/** Swipeable feature slides with dots; the visitor turns them, nothing advances on a timer. */
export function AuthFeatures() {
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  function show(index: number) {
    const node = track.current;
    if (!node) return;
    node.scrollTo({ left: index * node.clientWidth, behavior: reduced ? "auto" : "smooth" });
  }
  return (
    <section className="auth-features" aria-label="Возможности" aria-roledescription="карусель">
      <div
        ref={track}
        className="auth-features-track"
        onScroll={(event) => {
          const node = event.currentTarget;
          if (!node.clientWidth) return;
          const index = Math.round(node.scrollLeft / node.clientWidth);
          setActive(Math.max(0, Math.min(features.length - 1, index)));
        }}
      >
        {features.map((feature, index) => (
          <article
            key={feature.id}
            className="auth-feature"
            aria-roledescription="слайд"
            aria-label={`${index + 1} из ${features.length}`}
          >
            <div className={`auth-art auth-art-${feature.id}`} aria-hidden="true">
              <span className="auth-art-halo" />
              <img
                src={feature.art}
                alt=""
                width={640}
                height={640}
                loading={index === 0 ? "eager" : "lazy"}
                fetchPriority={index === 0 ? "high" : "auto"}
                draggable={false}
              />
              {feature.id === "dialogue" && <span className="auth-art-orb" />}
              {sparks.map((spark) => (
                <span key={spark} className="auth-art-spark" />
              ))}
            </div>
            <h2 className="journal-section-title">{feature.title}</h2>
            <p className="journal-section-note">{feature.text}</p>
          </article>
        ))}
      </div>
      <div className="auth-features-dots">
        {features.map((feature, index) => (
          <button
            key={feature.id}
            type="button"
            className="auth-features-dot"
            aria-label={`Показать: ${feature.title}`}
            aria-current={index === active ? "true" : undefined}
            onClick={() => show(index)}
          >
            <span />
          </button>
        ))}
      </div>
    </section>
  );
}
