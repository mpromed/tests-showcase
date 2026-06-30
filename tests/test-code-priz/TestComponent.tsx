"use client";

import { createKod06CommonWordTestComponent } from "../shared/kod06CommonWord";
import { exercises } from "./exercises-data";

export default createKod06CommonWordTestComponent({
  title: "Выберите подходящее слово",
  exercises,
  wordLabelsLayout: "stacked",
  stackedColumnOrder: "answer-first",
  stackedResponsive: true,
  stackedConnectorLines: true,
  shellStyle: "test02",
  stackedCardTheme: "dei",
});
