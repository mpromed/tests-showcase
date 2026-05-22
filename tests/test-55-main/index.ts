import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test55Main: RegisteredTest = {
  id: "test-55-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test55Main;
