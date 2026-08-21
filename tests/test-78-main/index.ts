import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test78Main: RegisteredTest = {
  id: "test-78-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test78Main;
