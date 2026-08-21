import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test87Main: RegisteredTest = {
  id: "test-87-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test87Main;
