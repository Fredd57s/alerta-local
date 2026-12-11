import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { ForecastHour } from '@alerta/contracts';
import { colors } from './ui';
import { hourLabel, localTime } from './weather';

interface Props {
  hours: ForecastHour[];
  zone: string;
  selected: number;
  onSelect: (index: number) => void;
}

export function ForecastChart({ hours, zone, selected, onSelect }: Props) {
  const points = hours.map((hour, index) => ({
    x: (index + 0.5) * (320 / hours.length),
    y: hour.probability === null ? null : 68 - hour.probability * 0.58,
  }));
  return <View>
    <Svg width="100%" height={76} viewBox="0 0 320 76" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.aqua} stopOpacity={0.36} />
          <Stop offset="1" stopColor={colors.aqua} stopOpacity={0.01} />
        </LinearGradient>
      </Defs>
      <Path d="M0 68 H320" stroke={colors.line} />
      {points.slice(1).map((point, index) => {
        const prev = points[index];
        if (point.y === null || prev.y === null) return null;
        const middle = (point.x + prev.x) / 2;
        const curve = 'M' + prev.x + ' ' + prev.y + ' C' + middle + ' ' + prev.y + ' ' + middle + ' ' + point.y + ' ' + point.x + ' ' + point.y;
        return <Path key={index} d={curve + ' V68 H' + prev.x + ' Z'} fill="url(#fill)" />;
      })}
      {points.map(({ x, y }, index) => {
        if (y === null) return null;
        const prev = points[index - 1];
        const middle = prev && (x + prev.x) / 2;
        const active = index === selected;
        return <ViewPoint key={index} x={x} y={y} active={active}
          curve={prev && prev.y !== null ? 'M' + prev.x + ' ' + prev.y + ' C' + middle + ' ' + prev.y + ' ' + middle + ' ' + y + ' ' + x + ' ' + y : ''} />;
      })}
    </Svg>
    <View style={{ flexDirection: 'row' }}>
      {hours.map((hour, index) =>
        <Pressable key={hour.start} style={{ flex: 1, alignItems: 'center', gap: 3 }}
          accessibilityRole="button" accessibilityState={{ selected: selected === index }} onPress={() => onSelect(index)}>
          <Text style={{ color: selected === index ? colors.aqua : colors.white, fontSize: 15, fontWeight: '600' }}>{localTime(hour.start, zone)}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{hourLabel(hour)}</Text>
        </Pressable>)}
    </View>
  </View>;
}

function ViewPoint({ x, y, active, curve }: { x: number; y: number; active: boolean; curve: string }) {
  return <>
    {curve && <Path d={curve} stroke={colors.aqua} strokeWidth={3} fill="none" />}
    <Circle cx={x} cy={y} r={active ? 6 : 4} fill={active ? 'white' : colors.aqua} stroke={colors.aqua} strokeWidth={2} />
  </>;
}
