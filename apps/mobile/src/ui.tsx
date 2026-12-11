import React, { useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useData } from './state';

export const colors = {
  dark: '#03182c', panel: '#0d2b43', line: '#29506b', aqua: '#30ebdf',
  mint: '#a2fff5', white: '#f5f9ff', muted: '#adc6d9', amber: '#ffb437', blue: '#086acb',
};
export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 22, color = colors.aqua }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

type ActionProps = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  tone?: 'primary' | 'outline' | 'warning' | 'plain';
  disabled?: boolean;
};

export function Action({ label, icon, onPress, tone = 'primary', disabled }: ActionProps) {
  const textColor = tone === 'outline' || tone === 'plain' ? colors.white : colors.dark;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.action, s[tone], { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}>
      {icon && <Icon name={icon} color={textColor} />}
      <Text style={[s.actionLabel, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function ExternalLink({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="link" onPress={() => {
        setFailed(false);
        Linking.openURL(url).catch(() => setFailed(true));
      }} style={s.link}>
        <Text style={s.linkText}>{label}</Text>
        <Icon name="open-outline" size={16} />
      </Pressable>
      {failed && <Text selectable style={s.small}>Abre este enlace manualmente · {url}</Text>}
    </View>
  );
}

export function Screen({ title, icon, children }: React.PropsWithChildren<{ title: string; icon?: IconName }>) {
  const { place, simulation, toggleSimulation } = useData();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View style={s.row}>
            {icon ? <Icon name={icon} size={30} color={title === 'Alertas' ? colors.amber : colors.aqua} /> :
              <Image source={require('../assets/icon.png')} style={{ width: 44, height: 44 }} />}
            <Text accessibilityRole="header" style={s.title}>{title}</Text>
            {!icon && <Pressable accessibilityRole="button" accessibilityLabel="Abrir alertas" hitSlop={10}
              onPress={() => router.navigate('/alerts')}><Icon name="notifications-outline" color={colors.white} size={26} /></Pressable>}
          </View>
          <Pressable style={s.selector} accessibilityRole="button" accessibilityLabel="Cambiar ubicación"
            onPress={() => router.push('/location')}>
            <Icon name="location" size={18} color={colors.white} />
            <Text style={s.selectorText}>{[place.name, place.province].filter(Boolean).join(', ')}</Text>
            <Icon name="chevron-down" size={18} color={colors.white} />
          </Pressable>
          {simulation && <Pressable accessibilityRole="button" onPress={toggleSimulation} hitSlop={5}
            style={[s.row, { alignSelf: 'flex-start', paddingVertical: 5 }]}>
            <Icon name="close-circle-outline" color={colors.amber} size={20} />
            <Text style={{ color: colors.amber, fontWeight: '700' }}>Simulación de Cuenca · Salir</Text>
          </Pressable>}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.dark },
  content: { alignSelf: 'center', width: '100%', maxWidth: 600, paddingBottom: 24 },
  header: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 14, gap: 10 },
  body: { paddingHorizontal: 18, paddingTop: 14, gap: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 29, fontWeight: '800', letterSpacing: -0.8, color: colors.white },
  heading: { color: colors.white, fontSize: 21, fontWeight: '700', letterSpacing: -0.3 },
  text: { color: colors.white, fontSize: 16, lineHeight: 23 },
  small: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  box: { backgroundColor: colors.panel, borderRadius: 18, padding: 16, gap: 10 },
  selector: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: colors.panel, borderWidth: 1, borderColor: '#54798e', borderRadius: 24, minHeight: 40, paddingHorizontal: 13 },
  selectorText: { flexShrink: 1, color: colors.white, fontSize: 16, fontWeight: '600' },
  action: { borderRadius: 16, minHeight: 49, paddingVertical: 11, paddingHorizontal: 14,
    flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.aqua },
  outline: { borderWidth: 1.5, borderColor: colors.aqua, backgroundColor: '#063349' },
  warning: { backgroundColor: colors.amber },
  plain: { backgroundColor: colors.panel },
  actionLabel: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38 },
  linkText: { color: colors.aqua, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  input: { backgroundColor: colors.panel, borderColor: colors.line, borderRadius: 16, borderWidth: 1,
    color: colors.white, paddingHorizontal: 15, paddingVertical: Platform.OS === 'web' ? 14 : 12, fontSize: 16 },
});
