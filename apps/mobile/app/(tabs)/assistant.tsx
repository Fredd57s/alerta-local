import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule as recognition, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { answerQuestion } from '../../src/assistant';
import { useData } from '../../src/state';
import { Action, colors, Icon, s, Screen } from '../../src/ui';
import { placeKey } from '../../src/weather';

const suggestions = ['¿Lloverá hoy?', '¿Qué hago ante un socavón?', '¿Qué llevo en la mochila?'];

function Wave({ active }: { active: boolean }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) { pulse.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.35, duration: 320, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 320, useNativeDriver: false }),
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
  const { forecast, simulation, status, now } = useData();
  const [question, setQuestion] = useState(simulation ? '¿Lloverá esta tarde?' : '');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const active = useRef(false);
  const input = useRef<TextInput>(null);

  function resolve(text: string) {
    return answerQuestion(text, simulation || status === 'live' ? forecast : null, simulation,
      simulation && forecast ? forecast.fetchedAt : now);
  }
  const answer = resolve(question);

  function readAloud(text: string) {
    setError('');
    Speech.stop();
    Speech.speak(text, {
      language: 'es-EC', onStart: () => setSpeaking(true), onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => { setSpeaking(false); setError('Lectura de voz no disponible.'); },
    });
  }

  function submit(text: string, byVoice = false) {
    if (!text.trim()) return;
    setQuestion(text.trim());
    setDraft('');
    setError('');
    if (byVoice) readAloud(resolve(text).text);
    else Speech.stop();
  }

  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => {
      active.current = false;
      Speech.stop();
      try { recognition.abort(); } catch { /* Optional browser capability. */ }
      setListening(false);
      setSpeaking(false);
    };
  }, []));

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', event => {
    if (active.current && event.isFinal && event.results[0]) submit(event.results[0].transcript, true);
  });
  useSpeechRecognitionEvent('error', event => {
    setListening(false);
    if (active.current && event.error !== 'aborted') setError('No pude escucharte. Intenta de nuevo o escribe tu pregunta.');
  });

  async function toggleMic() {
    setError('');
    try {
      if (listening) { recognition.stop(); return; }
      await Speech.stop();
      if (!recognition.isRecognitionAvailable()) throw new Error('Unavailable');
      const permission = await recognition.requestPermissionsAsync();
      if (!permission.granted) { setError('Micrófono sin permiso. Puedes escribir tu pregunta.'); return; }
      if (active.current) recognition.start({ lang: 'es-EC', interimResults: false, continuous: false });
    } catch {
      setListening(false);
      setError('Voz no disponible en este dispositivo. Escribe tu pregunta.');
    }
  }

  function openResult() {
    if (answer.action === 'alerts') router.navigate('/alerts');
    if (answer.action === 'forecast') router.navigate('/');
    if (answer.action === 'guide') router.navigate({ pathname: '/prevention', params: { hazard: answer.hazard || 'rain' } });
  }

  return <View style={[s.body, { paddingTop: 0 }]}>
    <Image source={require('../../assets/cloud.png')} style={styles.cloud} resizeMode="contain" />
    {question ? <>
      <Text style={[s.text, styles.question]}>{question}</Text>
      <Text accessibilityLiveRegion="polite" style={[s.text, styles.answer]}>{answer.text}</Text>
      <View style={{ alignSelf: 'center' }}>
        <Action label={speaking ? 'Detener' : 'Escuchar'} icon={speaking ? 'stop-circle-outline' : 'volume-high-outline'}
          tone="plain" onPress={() => speaking ? Speech.stop() : readAloud(answer.text)} />
      </View>
      {answer.action && <Action label={{ forecast: 'Ver pronóstico', alerts: 'Ver alertas', guide: 'Ver guía de prevención' }[answer.action]}
        onPress={openResult} icon="arrow-forward" tone="outline" />}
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
    <Text style={[s.text, { textAlign: 'center' }]}>{listening ? 'Escuchando…' : 'Toca para hablar'}</Text>
    {!!error && <Text style={[s.small, { color: colors.amber }]}>{error}</Text>}
    <View style={s.row}>
      <TextInput ref={input} style={[s.input, { flex: 1 }]} value={draft} onChangeText={setDraft} returnKeyType="send"
        onSubmitEditing={() => submit(draft)} placeholder="Escribe tu pregunta" maxLength={240}
        accessibilityLabel="Pregunta" placeholderTextColor={colors.muted} />
      <Pressable accessibilityRole="button" accessibilityLabel="Enviar" onPress={() => submit(draft)} style={styles.send}>
        <Icon name="send" color={colors.dark} size={20} />
      </Pressable>
    </View>
    {suggestions.map(item => <Action key={item} label={item} tone="plain" onPress={() => submit(item)} />)}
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
