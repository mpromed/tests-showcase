import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test44Main: RegisteredTest = {
  id: "test-44-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test44Main;
