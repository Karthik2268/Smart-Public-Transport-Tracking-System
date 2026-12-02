export type Bus = {
  id: string;
  number: string;
  routeId: string;
  routeName: string;
  status: 'On Time' | 'Delayed' | 'Early';
  eta: string;
  nextStop: string;
  lat: number;
  lng: number;
  isElectric: boolean;
  duration: string;
  cost: number;
};

export type Route = {
  id: string;
  name: string;
};
