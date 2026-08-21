import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test88Main: RegisteredTest = {
  id: "test-88-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test88Main;
