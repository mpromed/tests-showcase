import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test58Main: RegisteredTest = {
  id: "test-58-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test58Main;
