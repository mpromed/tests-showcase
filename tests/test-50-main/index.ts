import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test50Main: RegisteredTest = {
  id: "test-50-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test50Main;
