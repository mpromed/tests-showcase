import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test90Main: RegisteredTest = {
  id: "test-90-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test90Main;
