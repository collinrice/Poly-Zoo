/** Guests with a name and a favorite animal, who come back again and again. They have titles, so nobody takes them for an animal. */
export type RegularId = 'finch' | 'wren' | 'marlow' | 'bell' | 'basil' | 'frost' | 'juniper' | 'hobbs' | 'dot'
/** What someone always wears. Colors as in `Look`. */
export interface Outfit { shirt: number; pants: number; skin: number; hair: number; hat: number; body: 'shirt' | 'dress'; style: 'short' | 'long' | 'bun'; wears: 'cap' | 'sunhat' | '' }
export interface Regular {
  id: RegularId
  name: string
  /** The animal they come for. */
  species: string
  outfit: Outfit
  /** What they did on a visit, told in turn. */
  lines: [string, string, string]
}
/** Three love animals from the first land, and one an animal from each land that can follow. */
export const REGULARS: Regular[] = [
  { id: 'finch', name: 'Professor Finch', species: 'zebra', outfit: { shirt: 0x7b4a2d, pants: 0xc7a671, skin: 0xe5b283, hair: 0xd9d5cc, hat: 0, body: 'shirt', style: 'short', wears: '' }, lines: ['Counted every stripe, then lost count.', 'Drew all of them in a little notebook.', 'Is quite sure that one of them winked.'] },
  { id: 'wren', name: 'Nana Wren', species: 'otter', outfit: { shirt: 0xb487d8, pants: 0, skin: 0x8a5733, hair: 0xd9d5cc, hat: 0, body: 'dress', style: 'bun', wears: '' }, lines: ['Waved until an otter waved back.', 'Stayed for one more look. Then another.', 'Knitted a scarf in otter brown.'] },
  { id: 'marlow', name: 'Captain Marlow', species: 'dolphin', outfit: { shirt: 0xfbf6e9, pants: 0x40618f, skin: 0xbe7f53, hair: 0x33231a, hat: 0x2d3f6e, body: 'shirt', style: 'short', wears: 'cap' }, lines: ['Stood up front and got splashed. Twice.', 'Told the dolphins a very long sea story.', 'Saluted after every jump.'] },
  { id: 'bell', name: 'Coach Bell', species: 'giraffe', outfit: { shirt: 0xe9584f, pants: 0x4d4a57, skin: 0x633f28, hair: 0x33231a, hat: 0xe9584f, body: 'shirt', style: 'long', wears: 'cap' }, lines: ['Still wants a giraffe for the team.', 'Stood on tiptoe the whole time.', 'Cheered for a very long neck.'] },
  { id: 'basil', name: 'Chef Basil', species: 'toucan', outfit: { shirt: 0xf08b4a, pants: 0x3b7d7a, skin: 0xe5b283, hair: 0x9c5d2e, hat: 0xfff3d8, body: 'shirt', style: 'short', wears: 'sunhat' }, lines: ['Went home with ideas for a fruit salad.', 'Says they have the best colors in town.', 'Tried to whistle along.'] },
  { id: 'frost', name: 'Doctor Frost', species: 'penguin', outfit: { shirt: 0x3f9ec4, pants: 0x40618f, skin: 0xf6d3ad, hair: 0xe0b25c, hat: 0xfff3d8, body: 'shirt', style: 'long', wears: '' }, lines: ['Waddled all the way back to the gate.', 'Gave everyone a perfect check-up.', 'Wore a bow tie, just for them.'] },
  { id: 'juniper', name: 'Farmer Juniper', species: 'redpanda', outfit: { shirt: 0x5fae4a, pants: 0x40618f, skin: 0xf6d3ad, hair: 0xb9492c, hat: 0xf7c43c, body: 'shirt', style: 'long', wears: 'sunhat' }, lines: ['Found all of their nap spots.', 'Picked a favorite tail. It took a while.', 'Forgot the time, as always.'] },
  { id: 'hobbs', name: 'Baker Hobbs', species: 'capybara', outfit: { shirt: 0xf7c43c, pants: 0xa8573c, skin: 0x8a5733, hair: 0x5f3a22, hat: 0xfbf6e9, body: 'shirt', style: 'short', wears: 'cap' }, lines: ['Sat with them and did nothing at all.', 'Says they look like fresh bread rolls.', 'Went home as calm as a capybara.'] },
  { id: 'dot', name: 'Nurse Dot', species: 'koala', outfit: { shirt: 0xef8fae, pants: 0, skin: 0xbe7f53, hair: 0x5f3a22, hat: 0, body: 'dress', style: 'long', wears: '' }, lines: ['Whispered, so nobody would wake up.', 'Tiptoed past, and then tiptoed back.', 'Nearly fell asleep too.'] },
]
export const REGULAR_BY_ID = Object.fromEntries(REGULARS.map((r) => [r.id, r])) as Record<RegularId, Regular>
