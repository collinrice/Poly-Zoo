/**
 * Who gets along with whom. Friends can share a home, where the ground suits both at once.
 * Where both use the same paint, whoever loves its special form also wants the most of it, so one number says it all.
 */
export const PAIRS: [string, string][] = [
  ['dolphin', 'otter'], ['dolphin', 'seal'], ['otter', 'redpanda'],
  ['zebra', 'giraffe'], ['zebra', 'emu'], ['zebra', 'lion'], ['zebra', 'triceratops'],
  ['flamingo', 'hippo'], ['flamingo', 'unicorn'], ['giraffe', 'elephant'], ['lion', 'kangaroo'],
  // Capybaras get along with nearly everyone.
  ['capybara', 'flamingo'], ['capybara', 'toucan'], ['capybara', 'tiger'], ['capybara', 'crocodile'], ['capybara', 'hippo'],
  ['toucan', 'gorilla'], ['toucan', 'koala'], ['gorilla', 'tiger'], ['gorilla', 'panda'],
  ['penguin', 'seal'], ['penguin', 'polarbear'], ['redpanda', 'panda'], ['redpanda', 'snowleopard'],
  ['emu', 'kangaroo'], ['emu', 'koala'],
]
export const friendsOf = (species: string): string[] => PAIRS.flatMap(([a, b]) => (a === species ? [b] : b === species ? [a] : []))
