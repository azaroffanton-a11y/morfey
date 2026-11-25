import { beforeEach, describe, expect, it, vi } from "vitest";
import { extractStoryMetadata } from "./story-metadata.server";
const mocks = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateChatCompletion: mocks.generate }));
const metadata = {
  summary: "Поиск ключа",
  genre: "приключение",
  mood: "calm",
  art: "forest",
  returningCharacterIds: [],
  newCharacters: [{ name: "Бип", kind: "робот", description: "Друг", speechStyle: "Коротко" }],
  location: { name: "Тайный лес", description: "Сказочный" },
  linkedLocationIds: [],
  usedArtifactIds: [],
  newArtifact: { name: "Золотой ключ", description: "Открывает дверь", icon: "key" },
  openThread: "",
  resolvedThreadStoryIds: [],
};
beforeEach(() => vi.resetAllMocks());
describe("inexpensive story metadata", () => {
  it("extracts friends, locations and artifacts through Flash Lite without changing prose", async () => {
    mocks.generate.mockResolvedValue({
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(metadata) } }],
    });
    expect(await extractStoryMetadata("канон", "Бип нашёл Золотой ключ в Тайном лесу")).toEqual(
      metadata,
    );
    expect(mocks.generate).toHaveBeenCalledWith(
      expect.objectContaining({ model: "google/gemini-3.1-flash-lite", max_tokens: 16000 }),
      {},
    );
  });
  it("rejects incomplete metadata without replaying the model request", async () => {
    mocks.generate.mockResolvedValue({
      choices: [{ finish_reason: "length", message: { content: JSON.stringify(metadata) } }],
    });
    await expect(extractStoryMetadata("канон", "сказка")).rejects.toThrow("incomplete");
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("extracts semantic sound anchors inside the same inexpensive request", async () => {
    const sceneSounds = [{ scene: 0, cues: [{ kind: "pages", anchor: "Страницы зашелестели" }] }];
    mocks.generate.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify({ ...metadata, sceneSounds }) },
        },
      ],
    });
    const result = await extractStoryMetadata("канон", "## Книга\nСтраницы зашелестели.");
    expect(result.sceneSounds).toEqual(sceneSounds);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
  it("drops unsupported optional sounds without losing valid story metadata", async () => {
    mocks.generate.mockResolvedValue({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              ...metadata,
              sceneSounds: [{ scene: 0, cues: [{ kind: "explosion", anchor: "Грохот" }] }],
            }),
          },
        },
      ],
    });
    expect((await extractStoryMetadata("канон", "сказка")).sceneSounds).toEqual([]);
    expect(mocks.generate).toHaveBeenCalledTimes(1);
  });
});
