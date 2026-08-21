import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test69Main: RegisteredTest = {
  id: "test-69-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test69Main;
