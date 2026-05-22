import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test47Main: RegisteredTest = {
  id: "test-47-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test47Main;
