import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test65Main: RegisteredTest = {
  id: "test-65-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test65Main;
