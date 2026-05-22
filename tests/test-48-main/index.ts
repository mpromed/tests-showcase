import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test48Main: RegisteredTest = {
  id: "test-48-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test48Main;
