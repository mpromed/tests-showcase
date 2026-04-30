"use client";

import type { TestComponentProps } from "../shared/TestInterface";
import { createPhraseToImageTestComponent } from "../shared/phraseToImageTest";
import { tasks } from "./tasks-data";

const TestComponent = createPhraseToImageTestComponent(tasks, {
  playButtonVariant: "test-15-main",
  requireListenBeforeChoose: true,
  fitToViewportNoScroll: true,
});

export default function TestPonimanieRechi(props: TestComponentProps) {
  return <TestComponent {...props} />;
}
