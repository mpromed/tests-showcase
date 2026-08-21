import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test76Main: RegisteredTest = {
  id: "test-76-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test76Main;
