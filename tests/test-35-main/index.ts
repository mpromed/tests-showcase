import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test35Main: RegisteredTest = {
  id: "test-35-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test35Main;

