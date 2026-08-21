import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test80Main: RegisteredTest = {
  id: "test-80-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test80Main;
