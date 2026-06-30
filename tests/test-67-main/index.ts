import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test67Main: RegisteredTest = {
  id: "test-67-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test67Main;
