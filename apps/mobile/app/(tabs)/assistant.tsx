import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule as recognition,
  useSpeechRecognitionEvent,
  type ExpoSpeechRecognitionErrorCode,
} from 'expo-speech-recognition';
import type { AssistantTurn } from '@alerta/contracts';
import { askAssistant } from '../../src/api';
import { answerQuestion, type Answer } from '../../src/assistant';
import { useData } from '../../src/state';
import { Action, colors, Icon, s, Screen } from '../../src/ui';
import { placeKey } from '../../src/weather';

const suggestions = [
  '¿Lloverá hoy?',
  '¿Lloverá a las 4 de la tarde?',
  '¿Qué hago ante un socavón?',
  '¿Qué llevo en la mochila?',
];

const speechLocales = ['es-EC', 'es-419', 'es-ES'];
const speechContext = [
  'aguacero', 'garúa', 'llovizna', 'socavón', 'inundación',
  'INAMHI', 'boletines', 'mochila', 'ECU 911', 'Cuenca',
];

function speechErrorMessage(code: ExpoSpeechRecognitionErrorCode) {
  if (code === 'no-speech' || code === 'speech-timeout') {
    return 'No escuché ninguna pregunta. Intenta de nuevo o escríbela.';
  }
  if (code === 'not-allowed' || code === 'service-not-allowed') {
    return 'Micrófono sin permiso o servicio de voz no disponible. Puedes escribir tu pregunta.';
  }
  if (code === 'network') {
    return 'El reconocimiento de voz requiere conexión o idioma descargado. Puedes escribir tu pregunta.';
  }
  if (code === 'audio-capture') {
    return 'No se pudo acceder al micrófono. Intenta de nuevo o escribe tu pregunta.';
  }
  if (code === 'busy') {
    return 'El reconocimiento de voz está ocupado. Intenta en un momento.';
  }
  return 'No pude escucharte. Intenta de nuevo o escribe tu pregunta.';
}

function Wave({ active }: { active: boolean }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) { pulse.setValue(1); return; }
    const native = Platform.OS !== 'web';
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.35, duration: 320, useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 1, duration: 320, useNativeDriver: native }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [active, pulse]);
  return <Animated.View style={[styles.wave, { transform: [{ scaleY: pulse }] }]}>
    {Array.from({ length: 45 }, (_, index) => {
      const height = 3 + Math.sin(index * Math.PI / 44) ** 2 * (9 + 30 * Math.cos(index * 1.37) ** 2);
      return <View key={index} style={{ height, width: 3, backgroundColor: colors.aqua, borderRadius: 2 }} />;
    })}
  </Animated.View>;
}

export default function Assistant() {
  const { place, simulation } = useData();
  return <Screen title="Asistente" icon="chatbubble-ellipses-outline">
    <Conversation key={placeKey(place) + String(simulation)} />
  </Screen>;
}

function Conversation() {
  const { place, forecast, simulation, status, now } = useData();
  const [question, setQuestion] = useState(simulation ? '¿Lloverá esta tarde?' : '');
  const [answer, setAnswer] = useState<Answer | null>(() =>
    simulation ? answerQuestion('¿Lloverá esta tarde?', forecast, true, forecast ? forecast.fetchedAt : now) : null
  );
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const active = useRef(false);
  const localeIndex = useRef(0);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<AssistantTurn[]>([]);
  const input = useRef<TextInput>(null);

  function resolveLocal(text: string) {
    return answerQuestion(text, simulation || status === 'live' ? forecast : null, simulation,
      simulation && forecast ? forecast.fetchedAt : now);
  }

  function readAloud(text: string) {
    setError('');
    Speech.stop();
    Speech.speak(text, {
      language: speechLocales[localeIndex.current] || 'es-EC',
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => { setSpeaking(false); setError('Lectura de voz no disponible.'); },
    });
  }

  async function submit(text: string, byVoice = false) {
    const clean = text.trim();
    if (!clean) return;
    Keyboard.dismiss();
    Speech.stop();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    setQuestion(clean);
    setAnswer(null);
    setDraft('');
    setTranscript('');
    setError('');
    setLoading(true);

    let result: Answer | null = null;
    try {
      const response = await askAssistant({
        question: clean,
        latitude: Number(place.latitude.toFixed(3)),
        longitude: Number(place.longitude.toFixed(3)),
        canton: place.canton,
        simulation,
        history: historyRef.current,
      }, controller.signal);
      if (response.status === 'ai') result = response.answer;
    } catch {
      // Fall back to deterministic local rules when offline or AI is unavailable.
    }

    if (!active.current || id !== requestId.current) return;
    const finalAnswer = result ?? resolveLocal(clean);
    historyRef.current = [...historyRef.current.slice(-2), { question: clean, answer: finalAnswer.text }];
    setAnswer(finalAnswer);
    setLoading(false);
    if (byVoice) readAloud(finalAnswer.text);
  }

  function startRecognition() {
    recognition.start({
      lang: speechLocales[localeIndex.current],
      interimResults: true,
      continuous: false,
      contextualStrings: speechContext,
    });
  }

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => {
      active.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
      requestId.current += 1;
      Speech.stop();
      try { recognition.abort(); } catch { /* Optional browser capability. */ }
      setLoading(false);
      setListening(false);
      setSpeaking(false);
      setTranscript('');
    };
  }, []));

  useSpeechRecognitionEvent('start', () => {
    setListening(true);
    setTranscript('');
  });
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    setTranscript('');
  });
  useSpeechRecognitionEvent('result', event => {
    if (!active.current) return;
    const spoken = event.results[0]?.transcript?.trim();
    if (!spoken) return;
    if (event.isFinal) void submit(spoken, true);
    else setTranscript(spoken);
  });
  useSpeechRecognitionEvent('nomatch', () => {
    setListening(false);
    setTranscript('');
    if (active.current) setError('No pude entender la pregunta. Intenta de nuevo o escríbela.');
  });
  useSpeechRecognitionEvent('error', event => {
    setListening(false);
    setTranscript('');
    if (!active.current || event.error === 'aborted') return;
    if (event.error === 'language-not-supported' && localeIndex.current < speechLocales.length - 1) {
      localeIndex.current += 1;
      try {
        startRecognition();
        return;
      } catch {
        // Fall through to user-facing message.
      }
    }
    setError(speechErrorMessage(event.error));
  });

  async function toggleMic() {
    setError('');
    try {
      if (listening) { recognition.stop(); return; }
      Keyboard.dismiss();
      await Speech.stop();
      if (!recognition.isRecognitionAvailable()) throw new Error('Unavailable');
      const permission = await recognition.requestPermissionsAsync();
      if (!permission.granted) { setError('Micrófono sin permiso. Puedes escribir tu pregunta.'); return; }
      if (active.current) startRecognition();
    } catch {
      setListening(false);
      setTranscript('');
      setError('Voz no disponible en este dispositivo. Escribe tu pregunta.');
    }
  }

  function openResult() {
    if (!answer) return;
    if (answer.action === 'alerts') router.navigate('/alerts');
    if (answer.action === 'forecast') router.navigate('/');
    if (answer.action === 'guide') router.navigate({ pathname: '/prevention', params: { hazard: answer.hazard || 'rain' } });
  }

  const canSend = !!draft.trim();

  return <View style={[s.body, { paddingTop: 0 }]}>
    <Image source={require('../../assets/cloud.png')} style={styles.cloud} resizeMode="contain" />
    {question ? <>
      <Text style={[s.text, styles.question]}>{question}</Text>
      {loading ? <View style={[s.row, styles.answer]}>
        <ActivityIndicator color={colors.aqua} size="small" accessibilityLabel="Consultando asistente" />
        <Text style={s.small}>Consultando…</Text>
      </View> : answer && <>
        <Text accessibilityLiveRegion="polite" style={[s.text, styles.answer]}>{answer.text}</Text>
        <View style={{ alignSelf: 'center' }}>
          <Action label={speaking ? 'Detener' : 'Escuchar'} icon={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
            tone="plain" onPress={() => speaking ? Speech.stop() : readAloud(answer.text)} />
        </View>
        {answer.action && <Action label={{ forecast: 'Ver pronóstico', alerts: 'Ver alertas', guide: 'Ver guía de prevención' }[answer.action]}
          onPress={openResult} icon="arrow-forward" tone="outline" />}
      </>}
    </> : <Text style={[s.heading, { textAlign: 'center' }]}>¿En qué te puedo ayudar?</Text>}
    <Wave active={listening || speaking} />
    <View style={styles.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel={listening ? 'Detener micrófono' : 'Hablar'}
        style={[styles.mic, listening && { backgroundColor: colors.amber }]} onPress={toggleMic}>
        <Icon name={listening ? 'stop' : 'mic'} color={colors.dark} size={36} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Escribir pregunta" style={styles.keyboard}
        onPress={() => input.current?.focus()}><Icon name="keypad-outline" color={colors.white} /></Pressable>
    </View>
    <Text accessibilityLiveRegion="polite" style={[s.text, { textAlign: 'center' }]}>
      {listening && transcript ? '«' + transcript + '»' : listening ? 'Escuchando…' : 'Toca para hablar'}
    </Text>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.small, { color: colors.amber }]}>{error}</Text>}
    <View style={s.row}>
      <TextInput ref={input} style={[s.input, { flex: 1 }]} value={draft} onChangeText={setDraft} returnKeyType="send"
        onSubmitEditing={() => void submit(draft)} placeholder="Escribe tu pregunta" maxLength={240}
        accessibilityLabel="Pregunta" placeholderTextColor={colors.muted} />
      <Pressable accessibilityRole="button" accessibilityLabel="Enviar" accessibilityState={{ disabled: !canSend }}
        disabled={!canSend} onPress={() => void submit(draft)} style={[styles.send, !canSend && { opacity: 0.45 }]}>
        <Icon name="send" color={colors.dark} size={20} />
      </Pressable>
    </View>
    {suggestions.map(item => <Action key={item} label={item} tone="plain" onPress={() => void submit(item)} />)}
  </View>;
}

const styles = StyleSheet.create({
  cloud: { width: 160, height: 105, alignSelf: 'center' },
  question: { borderRadius: 19, borderBottomRightRadius: 3, backgroundColor: colors.blue, padding: 13,
    alignSelf: 'flex-end', maxWidth: '94%', fontWeight: '600' },
  answer: { alignSelf: 'flex-start', fontWeight: '600', padding: 14, backgroundColor: colors.panel,
    borderWidth: 1, borderColor: '#51869d', borderRadius: 18, borderBottomLeftRadius: 3 },
  wave: { flexDirection: 'row', alignSelf: 'center', width: '86%', justifyContent: 'space-around', alignItems: 'center', height: 43 },
  controls: { alignItems: 'center', justifyContent: 'center' },
  mic: { padding: 20, borderRadius: 50, backgroundColor: colors.aqua },
  keyboard: { position: 'absolute', right: 18, backgroundColor: colors.panel, padding: 13, borderRadius: 30 },
  send: { backgroundColor: colors.aqua, padding: 14, borderRadius: 18 },
});
