import { read_stored_OpenAI_API_key } from "./storage/technical_config_storage";

/**
 * The features that exist only while a key is stored, each with the key it requires. Every interface
 * element of such a feature reads this map and never a key store, so the feature's elements appear and
 * disappear with its key from one place, and no element stands in for a missing key.
 */
export const key_dependent_features = ["read_aloud"] as const;
export type Key_dependent_feature = (typeof key_dependent_features)[number];

const required_key_of: Record<Key_dependent_feature, () => string | null> = {
  read_aloud: read_stored_OpenAI_API_key,
};

export function is_feature_available(feature: Key_dependent_feature): boolean {
  return required_key_of[feature]() !== null;
}
