import { motion, useReducedMotion } from "motion/react";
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
    text: "Сфера разговаривает с ребёнком, узнаёт его самые заветные желания и мечты и вплетает их в сказки, которых он по-настоящему ждёт каждый вечер.",
  },
  {
    id: "parent",
    art: parentArt,
    title: "Родительский контроль",
    text: "Вы видите все беседы и сказки и сами управляете волшебным миром ребёнка: задаёте направление сказки и её главные события, которые переплетаются с его настоящей жизнью.",
  },
] as const;

const sparks = [0, 1, 2, 3, 4];

export function AuthFeatures() {
  const reduced = useReducedMotion();
  return (
    <section className="auth-features" aria-label="Возможности">
      {features.map((feature) => (
        <motion.article
          key={feature.id}
          className="auth-feature"
          initial={{ opacity: 0, y: reduced ? 0 : 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ type: "spring", stiffness: 120, damping: 22 }}
        >
          <div className={`auth-art auth-art-${feature.id}`} aria-hidden="true">
            <span className="auth-art-halo" />
            <img src={feature.art} alt="" width={640} height={640} loading="lazy" />
            {feature.id === "dialogue" && <span className="auth-art-orb" />}
            {sparks.map((spark) => (
              <span key={spark} className="auth-art-spark" />
            ))}
          </div>
          <h2 className="journal-section-title">{feature.title}</h2>
          <p className="journal-section-note">{feature.text}</p>
        </motion.article>
      ))}
    </section>
  );
}
