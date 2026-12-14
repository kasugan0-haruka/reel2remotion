import type { Blueprint, Media } from './Reel'
import tracks from './tracks.json'

export type Project = {
  id: string
  name: string
  blueprint: Blueprint
  media: Media
  wave: number[]
  bpm: number
  note?: string
}

const presets: Omit<Blueprint, 'frames' | 'beats'>[] = [
  {
    style: 'forma',
    headline: 'Forma',
    tagline: 'Design in motion.',
    mark: 'fold',
    palette: 'Iris',
    tightness: 78,
    snap: 65,
    scenes: [
      { beat: 0, line: '', move: 'lift' },
      { beat: 8, line: 'From idea to interface.', move: 'lift' },
      { beat: 16, line: 'Every detail, in sync.', move: 'turn' },
      { beat: 24, line: '', move: 'zoom' },
    ],
  },
  {
    style: 'rush',
    headline: 'Rush',
    tagline: 'Built for speed',
    mark: 'bolt',
    palette: 'Ember',
    tightness: 93,
    snap: 91,
    scenes: [
      { beat: 0, line: '', move: 'slide' },
      { beat: 6, line: 'No limits.', move: 'zoom' },
      { beat: 10, line: 'No lag.', move: 'slide' },
      { beat: 16, line: 'Full throttle.', move: 'slide' },
      { beat: 24, line: '', move: 'turn' },
    ],
  },
  {
    style: 'sol',
    headline: 'Solstice',
    tagline: 'Find your own rhythm.',
    mark: 'bloom',
    palette: 'Solar',
    tightness: 43,
    snap: 36,
    scenes: [
      { beat: 0, line: '', move: 'lift' },
      { beat: 8, line: 'Slow down.', move: 'zoom' },
      { beat: 16, line: 'Take it all in.', move: 'lift' },
      { beat: 24, line: '', move: 'lift' },
    ],
  },
]
export const artFiles = { forma: 'silk.webp', rush: 'speed.webp', sol: 'dunes.webp' }
export const demos: Project[] = tracks.map(({ id, wave, frames, bpm }, i) => ({
  id,
  name: presets[i].headline,
  wave,
  bpm,
  media: { art: artFiles[presets[i].style], audio: id + '.wav' },
  blueprint: {
    ...presets[i],
    frames,
    beats: Array.from({ length: 32 }, (_, n) => Math.round((n * 3600) / bpm)),
  },
}))
