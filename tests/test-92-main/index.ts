import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test92Main: RegisteredTest = {
  id: "test-92-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test92Main;
