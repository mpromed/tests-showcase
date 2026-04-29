"use client";

import { createKod06CommonWordTestComponent } from "../shared/kod06CommonWord";
import { exercises } from "./exercises-data";

export default createKod06CommonWordTestComponent({
  title: "Распределить слова (действия)",
  subtitle: "Подберите слова-действия к глаголам.",
  exercises,
  wordLabelsLayout: "stacked",
  shellStyle: "test02",
  stackedCardTheme: "dei",
});
