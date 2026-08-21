import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test89Main: RegisteredTest = {
  id: "test-89-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test89Main;
