// One text boundary for Morfey output. Do not trim streamed deltas: a space may
// belong to the next word. Digits, punctuation and Markdown are not emoji.
export function withoutEmoji(text: string): string {
  return text
    .replace(/[0-9#*]\uFE0F?\u20E3/gu, "")
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3\u{E0020}-\u{E007F}]/gu, "");
}

// Complete text only; retain paragraphs and leave already plain prose untouched.
export function plainMorfeyText(text: string): string {
  const plain = withoutEmoji(text);
  return plain === text ? text : plain.replace(/[ \t]{2,}/gu, " ").replace(/[ \t]+$/gm, "");
}