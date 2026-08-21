import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test71Main: RegisteredTest = {
  id: "test-71-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test71Main;
