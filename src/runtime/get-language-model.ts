import { readConfig } from "../config";
import { createLanguageModel, type LanguageModel } from "../model/language-model";

let model: LanguageModel | undefined;
let loadedKey = "";

export function getLanguageModel(): LanguageModel {
  const config = readConfig();
  if (!model || loadedKey !== config.modelKey) {
    loadedKey = config.modelKey;
    model = createLanguageModel({ baseUrl: config.modelBaseUrl, apiKey: config.modelKey });
  }
  return model;
}
