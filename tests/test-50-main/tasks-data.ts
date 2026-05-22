import raw from "./tasks.json";

export type AnalogItem = {
  id: number;
  analog: string;
  firstWord: string;
  wordVariants: string[];
  correctWord: string;
};

export type AnalogTask = {
  id: number;
  analogs: AnalogItem[];
};

type RawAnalog = {
  id: number;
  analog: string;
  firstWord: string;
  wordVariants: string[];
  correctWord: string;
};
type RawTask = { id: number; analogs: RawAnalog[] };

export const analogTasks: AnalogTask[] = raw as unknown as RawTask[];

export function formatAnalogPair(analog: string): string {
  return analog.replace(/-/g, " – ");
}
