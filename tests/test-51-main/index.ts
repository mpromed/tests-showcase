import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test51Main: RegisteredTest = {
  id: "test-51-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test51Main;
