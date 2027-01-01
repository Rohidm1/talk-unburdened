import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

type Recording = { stop: (keep: boolean) => void };

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function recorderType(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

/** The device's warmest available voice, used only when Nora's own voice can't be reached. */
function deviceVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const language = navigator.language.slice(0, 2).toLowerCase();
  const local = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
  const pool = local.length ? local : voices;
  const female = /female|woman|samantha|karen|moira|tessa|victoria|zira|aria|jenny|sonia|libby|google (uk english female|us english)|claire|ellen|anna|amelie|paulina|helena|laila/i;
  const natural = /natural|neural|enhanced|premium/i;
  return (
    pool.find((voice) => female.test(voice.name) && natural.test(voice.name)) ??
    pool.find((voice) => female.test(voice.name)) ??
    pool.find((voice) => natural.test(voice.name)) ??
    pool[0] ??
    null
  );
}

/**
 * Microphone capture, speech-to-text and Nora's spoken replies for voice mode.
 * `levelRef` carries the live loudness (0 to 1) of whoever is speaking, so the
 * orb can move with it without re-rendering.
 */
export function useNoraVoice() {
  const levelRef = useRef(0);
  const context = useRef<AudioContext | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const micAnalyser = useRef<AnalyserNode | null>(null);
  const recording = useRef<Recording | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const stopMeter = useRef<(() => void) | null>(null);
  const finishSpeech = useRef<(() => void) | null>(null);
  const spoken = useRef(new Map<string, Blob>());

  /** Must run from a tap: unlocks sound and asks for the microphone once. */
  const prepare = useCallback(async (): Promise<"ready" | "denied" | "unsupported"> => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return "unsupported";
    try {
      const Ctx = window.AudioContext;
      context.current ??= new Ctx();
      await context.current.resume();
      stream.current ??= await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const analyser = context.current.createAnalyser();
      analyser.fftSize = 1024;
      context.current.createMediaStreamSource(stream.current).connect(analyser);
      micAnalyser.current = analyser;
      return "ready";
    } catch {
      return "denied";
    }
  }, []);

  /** Records until the speaker pauses. Resolves with null when nothing was said. */
  const listen = useCallback((): Promise<Blob | null> => {
    const media = stream.current;
    const analyser = micAnalyser.current;
    if (!media || !analyser) return Promise.resolve(null);
    return new Promise((resolve) => {
      const type = recorderType();
      const recorder = type ? new MediaRecorder(media, { mimeType: type }) : new MediaRecorder(media);
      const chunks: Blob[] = [];
      const samples = new Uint8Array(analyser.fftSize);
      const started = performance.now();
      let keep = true;
      let frame = 0;
      let floor = 0.01;
      let voiced = 0;
      let heard = false;
      let quietSince = started;
      let last = started;
      const stop = (keepAudio: boolean) => {
        if (recorder.state === "inactive") return;
        keep = keepAudio;
        cancelAnimationFrame(frame);
        recorder.stop();
      };
      recording.current = { stop };
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        recording.current = null;
        levelRef.current = 0;
        resolve(keep && heard ? new Blob(chunks, { type: recorder.mimeType || "audio/webm" }) : null);
      };
      const tick = () => {
        const now = performance.now();
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
        const rms = Math.sqrt(sum / samples.length);
        levelRef.current = Math.min(1, rms * 6);
        // The first moments set the room's noise floor.
        if (now - started < 350) floor = Math.max(floor, rms);
        const threshold = Math.max(0.02, floor * 2.2);
        if (rms > threshold) {
          voiced += now - last;
          quietSince = now;
          if (voiced > 180) heard = true;
        }
        last = now;
        if (heard && now - quietSince > 1600) return stop(true);
        if (!heard && now - started > 12000) return stop(false);
        if (now - started > 90000) return stop(true);
        frame = requestAnimationFrame(tick);
      };
      recorder.start();
      frame = requestAnimationFrame(tick);
    });
  }, []);

  /** Ends the current recording: keep what was said, or throw it away. */
  const stopListening = useCallback((keep: boolean) => recording.current?.stop(keep), []);

  const transcribe = useCallback(async (audio: Blob): Promise<string> => {
    const response = await fetch("/api/nora-listen", {
      method: "POST",
      headers: { ...(await authHeader()), "Content-Type": audio.type.split(";")[0] || "audio/webm" },
      body: audio,
    });
    if (!response.ok) throw new Error("listen_failed");
    const result = (await response.json()) as { text?: string };
    return (result.text ?? "").trim();
  }, []);

  const stopSpeaking = useCallback(() => {
    stopMeter.current?.();
    stopMeter.current = null;
    player.current?.pause();
    player.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    levelRef.current = 0;
    finishSpeech.current?.();
    finishSpeech.current = null;
  }, []);

  /** Falls back to the device's own voice, with a gentle pace and pitch. */
  const speakOnDevice = useCallback((text: string, bright: boolean) => {
    return new Promise<void>((resolve) => {
      if (!("speechSynthesis" in window)) return resolve();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = deviceVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.rate = bright ? 1 : 0.92;
      utterance.pitch = bright ? 1.15 : 1.02;
      const pulse = window.setInterval(() => {
        levelRef.current = 0.25 + Math.random() * 0.45;
      }, 120);
      const done = () => {
        window.clearInterval(pulse);
        levelRef.current = 0;
        finishSpeech.current = null;
        resolve();
      };
      finishSpeech.current = done;
      utterance.onend = done;
      utterance.onerror = done;
      window.speechSynthesis.speak(utterance);
    });
  }, []);

  /** Plays one of Nora's stored replies aloud. Resolves when she has finished. */
  const speak = useCallback(
    async (messageId: string, text: string, bright: boolean, onStart: () => void): Promise<"nora" | "device"> => {
      stopSpeaking();
      let audio = spoken.current.get(messageId) ?? null;
      if (!audio) {
        try {
          const response = await fetch("/api/nora-voice", {
            method: "POST",
            headers: { ...(await authHeader()), "Content-Type": "application/json" },
            body: JSON.stringify({ messageId }),
          });
          if (response.ok) {
            audio = await response.blob();
            spoken.current.set(messageId, audio);
          }
        } catch {
          audio = null;
        }
      }
      onStart();
      if (!audio) {
        await speakOnDevice(text, bright);
        return "device";
      }
      const url = URL.createObjectURL(audio);
      const element = new Audio(url);
      player.current = element;
      const ctx = context.current;
      if (ctx) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        const source = ctx.createMediaElementSource(element);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        const samples = new Uint8Array(analyser.fftSize);
        let frame = 0;
        const tick = () => {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
          levelRef.current = Math.min(1, Math.sqrt(sum / samples.length) * 5);
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        stopMeter.current = () => {
          cancelAnimationFrame(frame);
          source.disconnect();
          analyser.disconnect();
        };
      }
      await new Promise<void>((resolve) => {
        const done = () => {
          URL.revokeObjectURL(url);
          finishSpeech.current = null;
          resolve();
        };
        finishSpeech.current = done;
        element.onended = done;
        element.onerror = done;
        element.play().catch(done);
      });
      stopMeter.current?.();
      stopMeter.current = null;
      levelRef.current = 0;
      return "nora";
    },
    [speakOnDevice, stopSpeaking],
  );

  /** Turns the microphone off and frees everything. */
  const release = useCallback(() => {
    recording.current?.stop(false);
    stopSpeaking();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    micAnalyser.current = null;
    void context.current?.close().catch(() => undefined);
    context.current = null;
    spoken.current.clear();
  }, [stopSpeaking]);

  useEffect(() => release, [release]);

  return { levelRef, prepare, listen, stopListening, transcribe, speak, stopSpeaking, release };
}
