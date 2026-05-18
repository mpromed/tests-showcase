import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test45Main: RegisteredTest = {
  id: "test-45-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test45Main;
