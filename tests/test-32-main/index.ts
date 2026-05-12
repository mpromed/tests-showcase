import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test32Main: RegisteredTest = {
  id: "test-32-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test32Main;

