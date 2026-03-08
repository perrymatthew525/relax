import { reactive } from "vue";

export type Color = { R: number; G: number; B: number };

export type Entity = {
  oldx?: number;
  oldy?: number;
  newx: number;
  newy: number;
  render: string;
  primaryColor: Color;
  secondaryColor: Color;
  speed: number;
  tickCount: number;
};

export function useEntities() {
  const entities = reactive<Entity[]>([]);

  return { entities };
}
