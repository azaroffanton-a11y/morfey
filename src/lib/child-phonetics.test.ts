import { describe, expect, it } from "vitest";
import {
  namePronunciation,
  nameStressForms,
  resolveChildGender,
  withoutStressMarks,
} from "./child-phonetics";

describe("how a child's name is stressed in every case", () => {
  it("keeps the stress on the stem of a declined short form", () => {
    const forms = nameStressForms("Антон");
    expect(forms.get("антоша")).toBe("ант+оша");
    expect(forms.get("антоши")).toBe("ант+оши");
    expect(forms.get("антоше")).toBe("ант+оше");
    expect(forms.get("антошу")).toBe("ант+ошу");
    expect(forms.get("антошей")).toBe("ант+ошей");
    expect(forms.get("антона")).toBe("ант+она");
    expect(forms.get("антоном")).toBe("ант+оном");
    expect(forms.get("антош")).toBe("ант+ош");
  });
  it("finds the family from a short form or a profile typed without ё", () => {
    expect(nameStressForms("Антоша").get("антону")).toBe("ант+ону");
    expect(nameStressForms("Артем").get("тёмы")).toBe("тёмы");
    expect(nameStressForms(" маша ").get("марии")).toBe("мар+ии");
  });
  it("declines each kind of name by its own pattern", () => {
    expect(nameStressForms("Мария").get("марией")).toBe("мар+ией");
    expect(nameStressForms("Наталья").get("натальи")).toBe("нат+альи");
    expect(nameStressForms("Сергей").get("сергею")).toBe("серг+ею");
    expect(nameStressForms("Дмитрий").get("дмитрии")).toBe("дм+итрии");
    expect(nameStressForms("Игорь").get("игоря")).toBe("+игоря");
    expect(nameStressForms("Ольга").get("ольги")).toBe("+ольги");
    expect(nameStressForms("Любовь").get("любови")).toBe("люб+ови");
    expect(nameStressForms("Никита").get("никиты")).toBe("ник+иты");
  });
  it("moves the stress to the ending only where the language does", () => {
    expect(nameStressForms("Илья").get("ильи")).toBe("иль+и");
    expect(nameStressForms("Илья").get("ильёй")).toBe("ильёй");
    expect(nameStressForms("Лука").get("луку")).toBe("лук+у");
    expect(nameStressForms("Лев").get("льва")).toBe("льв+а");
    expect(nameStressForms("Пётр").get("петру")).toBe("петр+у");
    expect(nameStressForms("Павел").get("павла")).toBe("п+авла");
  });
  it("marks an unknown name only when its spelling makes the stress certain", () => {
    expect(nameStressForms("Алёка").get("алёки")).toBe("алёки");
    expect(nameStressForms("Ян").get("яна")).toBe("+яна");
    expect(nameStressForms("Велимир").size).toBe(0);
    expect(nameStressForms("").size).toBe(0);
    expect(namePronunciation("Велимир")).toBeNull();
  });
  it("tells a voice model how to spell the name, capitalised", () => {
    const note = namePronunciation("Антон") ?? "";
    expect(note).not.toContain("Ант+оши");
    expect(note).toContain("Ант+она");
    expect(namePronunciation("Ольга")).toContain("+Ольги");
  });
  it.each([
    ["Миша", "М+иша", "М+иши", "Миха"],
    ["Саша", "С+аша", "С+аши", "Алекс"],
    ["Лёша", "Лёша", "Лёши", "Алекс"],
  ])("keeps the live voice on the profile form %s", (name, own, declined, alias) => {
    const note = namePronunciation(name);
    expect(note?.split(", ")[0]).toBe(own);
    expect(note).toContain(declined);
    expect(note).not.toContain(alias);
  });
  it("never leaves a mark in stored text", () => {
    expect(withoutStressMarks("У Ант+оши новая находка.")).toBe("У Антоши новая находка.");
  });
});

describe("grammatical gender from the name", () => {
  it("follows the full name or an unambiguous short form", () => {
    expect(resolveChildGender("Антон")).toBe("male");
    expect(resolveChildGender("Антоша")).toBe("male");
    expect(resolveChildGender("Никита")).toBe("male");
    expect(resolveChildGender("Илья")).toBe("male");
    expect(resolveChildGender("Алиса")).toBe("female");
    expect(resolveChildGender("Любовь")).toBe("female");
  });
  it("does not guess a short form shared by a boy's and a girl's name", () => {
    expect(resolveChildGender("Саша")).toBeNull();
    expect(resolveChildGender("Женя")).toBeNull();
  });
  it("falls back to the regular endings for a name it does not know", () => {
    expect(resolveChildGender("Велимир")).toBe("male");
    expect(resolveChildGender("Аглая")).toBe("female");
    expect(resolveChildGender("Мишель")).toBeNull();
    expect(resolveChildGender("")).toBeNull();
  });
});
