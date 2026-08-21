import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test77Main: RegisteredTest = {
  id: "test-77-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test77Main;
