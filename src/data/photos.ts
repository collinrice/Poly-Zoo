/** Moments worth a picture. The album has a place for each. */
export type PhotoId = 'flip' | 'nap' | 'tumble' | 'hug' | 'laps' | 'shy' | 'hello' | 'baby' | 'gold' | 'splash' | 'pals' | 'herd' | 'ball' | 'slide' | 'falls' | 'tunnel' | 'lights' | 'secret'
export interface PhotoDef { id: PhotoId; title: string; /** Where to look for it. */ hint: string }
export const PHOTOS: PhotoDef[] = [
  { id: 'baby', title: 'So little!', hint: 'A new baby' },
  { id: 'nap', title: 'Nap time', hint: 'A sleepyhead' },
  { id: 'hug', title: 'Best buds', hint: 'A cuddler and a friend' },
  { id: 'flip', title: 'Backflip!', hint: 'A happy show-off' },
  { id: 'tumble', title: 'Roly-poly', hint: 'A happy goofball' },
  { id: 'laps', title: 'Too fast!', hint: 'A zoomer' },
  { id: 'shy', title: 'Peekaboo', hint: 'A shy one' },
  { id: 'hello', title: 'Nice to meet you', hint: 'A curious one' },
  { id: 'splash', title: 'Splash!', hint: 'A dolphin' },
  { id: 'gold', title: 'Good as gold', hint: 'A golden animal' },
  { id: 'pals', title: 'Odd couple', hint: 'Friends who share a home' },
  { id: 'herd', title: 'The whole gang', hint: 'A great herd' },
  { id: 'ball', title: 'Nice catch', hint: 'A ball to play with' },
  { id: 'slide', title: 'Wheee!', hint: 'A slide' },
  { id: 'falls', title: 'Shower time', hint: 'A waterfall' },
  { id: 'tunnel', title: 'Eye to eye', hint: 'A glass tunnel' },
  { id: 'lights', title: 'Under the lanterns', hint: 'A lantern night' },
  { id: 'secret', title: 'It is real!', hint: 'A secret animal' },
]
export const PHOTO_BY_ID = Object.fromEntries(PHOTOS.map((p) => [p.id, p])) as Record<PhotoId, PhotoDef>
