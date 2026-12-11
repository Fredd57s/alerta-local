import { WebView } from 'react-native-webview';
import { Text } from 'react-native';
import { s } from './ui';

export function LocationMap({ url }: { url: string }) {
  return <WebView source={{ uri: url }} style={{ height: 230, flex: 0 }} containerStyle={{ height: 230, flex: 0 }}
    applicationNameForUserAgent="ec.alertalocal.app/0.1" originWhitelist={['https://www.openstreetmap.org']}
    renderError={() => <Text style={s.small}>Mapa no disponible.</Text>} />;
}
