import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test95Main: RegisteredTest = {
  id: "test-95-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test95Main;
