import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test36Main: RegisteredTest = {
  id: "test-36-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test36Main;
