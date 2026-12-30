import { useCallback, useEffect, useState } from 'react';
import {
  AppLanguage,
  getSpeechLangCode,
  isSpeechSynthesisSupported,
  pickSpeechVoice,
} from '../lib/shareAndSpeech';

export interface SpeechReaderState {
  speakingId: string | null;
  isSupported: boolean;
  toggleSpeak: (id: string, text: string) => void;
  stopSpeech: () => void;
}

/**
 * Shared client-side Web Speech API controller so clicking Listen on one card
 * automatically stops any previously reading story and cleans up on unmount.
 */
export function useSpeechReader(language: AppLanguage): SpeechReaderState {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const isSupported = isSpeechSynthesisSupported();

  const stopSpeech = useCallback(() => {
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  // Stop active playback when language changes or component unmounts.
  useEffect(() => {
    stopSpeech();
    return () => {
      if (isSpeechSynthesisSupported()) {
        window.speechSynthesis.cancel();
      }
    };
  }, [language, stopSpeech]);

  const toggleSpeak = useCallback(
    (id: string, rawText: string) => {
      if (!isSpeechSynthesisSupported()) return;

      if (speakingId === id) {
        stopSpeech();
        return;
      }

      const text = rawText.replace(/\s+/g, ' ').trim();
      if (!text) return;

      window.speechSynthesis.cancel();

      const speechLang = getSpeechLangCode(language);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLang;
      utterance.rate = 0.98;
      utterance.pitch = 1;

      const matchedVoice = pickSpeechVoice(speechLang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = () => {
        setSpeakingId((current) => (current === id ? null : current));
      };
      utterance.onerror = () => {
        setSpeakingId((current) => (current === id ? null : current));
      };

      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
    },
    [language, speakingId, stopSpeech]
  );

  return {
    speakingId,
    isSupported,
    toggleSpeak,
    stopSpeech,
  };
}
