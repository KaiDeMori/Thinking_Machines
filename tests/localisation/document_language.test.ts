import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  apply_document_language,
  language_tag_for_locale,
  locale_id_for_document_language,
} from "@src/localisation/document_language";

describe("document_language — language_tag_for_locale", () => {
  it('answers "en" for "english"', () => {
    expect(language_tag_for_locale("english")).toBe("en");
  });

  it('answers "de" for "deutsch"', () => {
    expect(language_tag_for_locale("deutsch")).toBe("de");
  });

  it('answers "es" for "espanol"', () => {
    expect(language_tag_for_locale("espanol")).toBe("es");
  });
});

describe("document_language — locale_id_for_document_language", () => {
  afterEach(() => {
    document.documentElement.lang = "";
  });

  it('with the document language "de-AT", answers "deutsch"', () => {
    document.documentElement.lang = "de-AT";
    expect(locale_id_for_document_language()).toBe("deutsch");
  });

  it('with the document language "", answers "english"', () => {
    document.documentElement.lang = "";
    expect(locale_id_for_document_language()).toBe("english");
  });

  it('with the document language "fr", answers "english"', () => {
    document.documentElement.lang = "fr";
    expect(locale_id_for_document_language()).toBe("english");
  });
});

describe("document_language — apply_document_language", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    document.documentElement.lang = "";
  });

  it('with the language entry holding "espanol", sets the document\'s lang to "es"', () => {
    window.localStorage.setItem("otis_dio_language", "espanol");
    apply_document_language();
    expect(document.documentElement.lang).toBe("es");
  });
});
