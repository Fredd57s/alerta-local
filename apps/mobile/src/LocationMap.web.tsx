export function LocationMap({ url }: { url: string }) {
  return <iframe title="Mapa de la localidad" src={url} style={{ border: 0, width: '100%', height: 230 }} />;
}
