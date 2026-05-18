import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test43Main: RegisteredTest = {
  id: "test-43-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test43Main;
