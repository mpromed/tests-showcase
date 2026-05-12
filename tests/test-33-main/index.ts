import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test33Main: RegisteredTest = {
  id: "test-33-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test33Main;

