import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test68Main: RegisteredTest = {
  id: "test-68-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test68Main;
