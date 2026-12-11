import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import type { Hazard } from '@alerta/contracts';
import { Action, colors, ExternalLink, Icon, s, Screen } from '../../src/ui';
import { guides, hazards, supplies, emergencySource } from '../../src/guides';
import { readLocal, saveLocal } from '../../src/storage';
import { useData } from '../../src/state';

export default function Prevention() {
  const { hazard } = useLocalSearchParams<{ hazard?: Hazard }>();
  const selected = hazard && hazards.includes(hazard) ? hazard : 'flood';
  const guide = guides[selected];
  const [packed, setPacked] = useState<string[] | null>(null);
  const [dialError, setDialError] = useState(false);
  const { simulation } = useData();
  useEffect(() => { readLocal<string[]>('bag').then(value => setPacked(value || [])); }, []);

  function toggle(item: string) {
    if (!packed) return;
    const next = packed.includes(item) ? packed.filter(other => other !== item) : [...packed, item];
    setPacked(next);
    void saveLocal('bag', next);
  }

  return <Screen title="Prevención" icon="shield-checkmark-outline">
    <View style={s.body}>
      <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
        {hazards.map(key => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === selected }}
          onPress={() => router.setParams({ hazard: key })}
          style={[s.selector, { paddingHorizontal: 10, backgroundColor: key === selected ? colors.aqua : colors.panel }]}>
          <Text style={{ color: key === selected ? colors.dark : colors.white, fontWeight: '600' }}>{guides[key].title}</Text>
        </Pressable>)}
      </View>
      <View style={s.box}>
        <View style={s.row}><Icon name={guide.icon} size={28} /><Text style={s.heading}>{guide.title}</Text></View>
        {guide.steps.map((step, index) => <View key={step}>
          <Text style={s.linkText}>{['Antes', 'Durante', 'Después'][index]}</Text>
          <Text style={s.text}>{step}</Text>
        </View>)}
        <ExternalLink url={guide.source} label="Consultar recomendaciones oficiales" />
      </View>
      <Text style={s.heading}>Mochila de emergencia</Text>
      <Text style={s.small}>{packed?.length || 0} de {supplies.length} elementos preparados</Text>
      {supplies.map(item => <Pressable key={item} accessibilityRole="checkbox" accessibilityState={{ checked: !!packed?.includes(item) }}
        style={[s.row, { minHeight: 42 }]} onPress={() => toggle(item)}>
        <Icon name={packed?.includes(item) ? 'checkbox' : 'square-outline'} />
        <Text style={[s.text, { flex: 1 }]}>{item}</Text>
      </Pressable>)}
      {!simulation && <Action label="Abrir marcador · 9-1-1" tone="warning" icon="call-outline"
        onPress={() => Linking.openURL('tel:911').catch(() => setDialError(true))} />}
      {dialError && <Text style={s.text}>En una emergencia en Ecuador, marca 9-1-1 en tu teléfono.</Text>}
      <ExternalLink url={emergencySource} label="Cómo reportar una emergencia en Ecuador" />
    </View>
  </Screen>;
}
