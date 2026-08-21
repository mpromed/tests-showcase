import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test73Main: RegisteredTest = {
  id: "test-73-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test73Main;
