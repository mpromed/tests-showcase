import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test84Main: RegisteredTest = {
  id: "test-84-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test84Main;
