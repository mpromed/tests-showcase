import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test46Main: RegisteredTest = {
  id: "test-46-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test46Main;
