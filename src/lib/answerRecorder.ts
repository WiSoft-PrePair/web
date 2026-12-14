// 화상 면접 답변 녹화: 서버가 음성(STT)과 영상(리포트)을 따로 받아서, 같은 순간부터 두 파일을 함께 녹화한다.
// 서버 허용 형식은 audio/webm·audio/mp4, video/webm·video/mp4 (코덱 표기는 서버가 떼고 본다).

const AUDIO_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
const VIDEO_TYPES = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']

const pick = (types: string[]) => types.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''

/** 녹화한 답변 파일. type은 업로드 서명과 같아야 해서 코덱을 뗀 기본 형식이다 (예: audio/webm) */
export type AnswerFile = { blob: Blob; type: string }
export type AnswerFiles = { audio: AnswerFile; video: AnswerFile }
export type AnswerRecording = { stop: () => Promise<AnswerFiles>; cancel: () => void }

function record(stream: MediaStream, mimeType: string, bitsPerSecond: number) {
  const recorder = new MediaRecorder(stream, { mimeType, bitsPerSecond })
  const chunks: Blob[] = []
  recorder.addEventListener('dataavailable', (e) => e.data.size > 0 && chunks.push(e.data))
  recorder.start()
  const stop = () => new Promise<AnswerFile>((resolve, reject) => {
    recorder.addEventListener('stop', () => {
      const type = (recorder.mimeType || mimeType).split(';')[0].trim()
      resolve({ blob: new Blob(chunks, { type }), type })
    }, { once: true })
    recorder.addEventListener('error', () => reject(new Error('녹화를 마치지 못했어요.')), { once: true })
    recorder.stop()
  })
  return { stop, cancel: () => recorder.state !== 'inactive' && recorder.stop() }
}

/** 마이크(필수)와 카메라(없어도 됨)로 답변 녹화를 시작한다. 카메라가 없으면 영상 파일에 소리만 담긴다 */
export function startAnswerRecording(mic: MediaStream, cam: MediaStream | null): AnswerRecording {
  const audioType = pick(AUDIO_TYPES)
  const videoType = pick(VIDEO_TYPES)
  if (!audioType || !videoType) throw new Error('이 브라우저에서는 답변을 녹화할 수 없어요.')
  const audio = record(new MediaStream(mic.getAudioTracks()), audioType, 64_000)
  const video = record(new MediaStream([...(cam?.getVideoTracks() ?? []), ...mic.getAudioTracks()]), videoType, 1_000_000)
  return {
    stop: async () => {
      const [a, v] = await Promise.all([audio.stop(), video.stop()])
      return { audio: a, video: v }
    },
    cancel: () => { audio.cancel(); video.cancel() },
  }
}
