import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test41Main: RegisteredTest = {
  id: "test-41-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test41Main;
