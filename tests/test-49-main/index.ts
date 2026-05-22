import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test49Main: RegisteredTest = {
  id: "test-49-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test49Main;
