import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test96Main: RegisteredTest = {
  id: "test-96-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test96Main;
