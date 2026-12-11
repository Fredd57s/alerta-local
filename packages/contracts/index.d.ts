export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Place extends Coordinates {
  name: string;
  province: string;
  canton: string | null;
}

export interface ForecastHour {
  start: number; // Unix seconds at the beginning of the local forecast interval
  probability: number | null;
  precipitation: number | null;
}

export interface Forecast {
  fetchedAt: number;
  timeZone: string;
  hours: ForecastHour[];
}

export type Hazard = 'rain' | 'flood' | 'sinkhole';

export interface Bulletin {
  id: string;
  canton: string;
  title: string;
  hazard: Hazard;
  source: string;
  url: string;
  startsAt: string;
  endsAt: string;
  checkedAt: string;
}

export interface AlertFeed {
  status: 'unavailable' | 'manual';
  bulletins: Bulletin[];
}

export type AssistantAction = 'forecast' | 'alerts' | 'guide';

export interface AssistantAnswer {
  text: string;
  action?: AssistantAction;
  hazard?: Hazard;
}

export interface AssistantTurn {
  question: string;
  answer: string;
}

export interface AssistantRequest extends Coordinates {
  question: string;
  canton: string | null;
  simulation: boolean;
  history?: AssistantTurn[];
}

export type AssistantResponse =
  | { status: 'ai'; answer: AssistantAnswer }
  | { status: 'unavailable' };
