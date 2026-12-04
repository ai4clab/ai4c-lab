// Research domains shown on the home page. The matchers are used both to
// compute the per-domain paper/citation counts on the home page and to filter
// the publications list (/publications?topic=<id>), so both always agree.
// Matching is done against the publication title; tune the patterns here.

export type ResearchTopicId = 'sensing' | 'arvr' | 'exoskeleton' | 'bim'

export type ResearchTopic = {
  id: ResearchTopicId
  title: string
  matchers: RegExp[]
}

export const RESEARCH_TOPICS: ResearchTopic[] = [
  {
    id: 'sensing',
    title: 'Sensing Technologies',
    matchers: [
      /computer vision/i, /\bvision\b/i, /sens(or|ors|ing)\b/i, /wearable/i, /\bIMUs?\b/,
      /camera/i, /accelerometer/i, /activity recognition/i, /monitoring/i, /motion capture/i,
      /physiological/i, /\b(EEG|EMG|ECG)\b/, /eye[- ]?track/i,
    ],
  },
  {
    id: 'arvr',
    title: 'AR/VR Technologies',
    matchers: [
      /virtual reality/i, /augmented reality/i, /mixed reality/i, /extended reality/i,
      /\b(VR|AR|MR|XR)\b/, /immersive/i, /metaverse/i, /head[- ]mounted/i,
    ],
  },
  {
    id: 'exoskeleton',
    title: 'Exoskeleton Systems',
    matchers: [/exoskeleton/i, /exosuit/i, /wearable robot/i, /assistive device/i],
  },
  {
    id: 'bim',
    title: 'Generative AI with BIM',
    matchers: [
      /\bBIM\b/, /building information model/i, /generative/i, /large language model/i,
      /\bLLMs?\b/, /\bGPT/, /diffusion model/i, /conceptual design/i, /tokeni[sz]/i,
    ],
  },
]

export function getResearchTopic(id: string | null | undefined): ResearchTopic | undefined {
  return RESEARCH_TOPICS.find(t => t.id === id)
}

export function matchesTopic(title: string, topic: ResearchTopic): boolean {
  return topic.matchers.some(re => re.test(title))
}
